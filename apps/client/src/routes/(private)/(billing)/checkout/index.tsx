import { zodResolver } from '@hookform/resolvers/zod'
import type {
	BillingCreateOneOffCheckoutData,
	BillingCreateOneOffCheckoutResponse,
	BillingPaymentMethod
} from '@repo/sdk/gen'
import { Alert, AlertDescription, AlertTitle } from '@repo/ui/alert'
import { Button } from '@repo/ui/button'
import { ButtonLink } from '@repo/ui/components/button-link'
import { useDebouncedValue } from '@repo/ui/hooks/use-debounced-value'
import { Separator } from '@repo/ui/separator'
import { getErrorCode } from '@repo/ui/utils'
import {
	type QueryClient,
	useQuery,
	useQueryClient,
	useSuspenseQuery
} from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { type TKey, useTranslation } from '@/lib/i18n'
import { FiscalFields } from '@/modules/billing/components/fiscal-fields'
import { useCheckoutFlow } from '@/modules/billing/hooks/use-checkout-flow'
import {
	type CheckoutFiscalValues,
	checkoutFiscalSchema
} from '@/modules/billing/lib/checkout-schema'
import { billingConfig } from '@/modules/billing/lib/config'
import {
	fiscalProfileQueryOptions,
	paymentMethodsQueryOptions,
	previewQuoteQueryOptions
} from '@/modules/billing/query/query-options'
import { makeQueryKeys } from '@/query/query-keys'
import { meQueryOptions } from '@/query/query-options'
import { OrderSummary, payButtonLabel } from './-components/order-summary'
import { PaymentMethodCards } from './-components/payment-method-cards'

export const Route = createFileRoute('/(private)/(billing)/checkout/')({
	validateSearch: z.object({
		price: z.string().min(1),
		qty: z.number().catch(1)
	}),
	// `me` is already warmed by the (private) shell loader; this warms only the
	// checkout-specific reads on top.
	loader: ({ context }) =>
		Promise.all([
			context.queryClient.ensureQueryData(fiscalProfileQueryOptions()),
			context.queryClient.ensureQueryData(paymentMethodsQueryOptions())
		]),
	component: CheckoutPage
})

type CheckoutInput = BillingCreateOneOffCheckoutData['body']['data']
type CheckoutResult = BillingCreateOneOffCheckoutResponse['data']

// Page owns its own flow: the form, the debounced live preview, the
// email-verified pre-gate, the payment-method choice, and the race-safe submit —
// it pays the EXACT debounced basket the preview was computed from, so
// `expectedTotalMinor` always matches (the client sends CHOICES + the expected
// total, never a raw amount). Payment goes to the hosted page by default, or —
// when the buyer picks a saved card — charges it on-session (no redirect) and
// branches on the payment outcome. The loader warms the me/fiscal/methods
// queries; the reactive quote previews stay `useQuery` (no loader can guarantee
// a debounced basket). The reusable flow stays in `useCheckoutFlow`
// (idempotent create + hosted redirect).
function CheckoutPage() {
	const { price, qty } = Route.useSearch()
	const { t } = useTranslation()
	const navigate = useNavigate()
	const queryClient = useQueryClient()

	const meQuery = useSuspenseQuery(meQueryOptions())
	const fiscalProfileQuery = useSuspenseQuery(fiscalProfileQueryOptions())
	const methodsQuery = useSuspenseQuery(paymentMethodsQueryOptions())

	const form = useForm<CheckoutFiscalValues>({
		resolver: zodResolver(checkoutFiscalSchema),
		values: {
			customerType: fiscalProfileQuery.data?.customerType ?? 'individual',
			country:
				fiscalProfileQuery.data?.country ??
				billingConfig.supportedCountries[0] ??
				'IT',
			vatId: fiscalProfileQuery.data?.vatId ?? ''
		}
	})

	const customerType = useWatch({
		control: form.control,
		name: 'customerType'
	})
	const country = useWatch({ control: form.control, name: 'country' })
	const vatId = useWatch({ control: form.control, name: 'vatId' })
	const [couponCode, setCouponCode] = useState<string | undefined>(undefined)

	const debouncedCustomerType = useDebouncedValue(customerType)
	const debouncedCountry = useDebouncedValue(country)
	const debouncedVatId = useDebouncedValue(vatId)
	const debouncedCoupon = useDebouncedValue(couponCode)

	// Two quotes, no state juggling: the base quote (no coupon) keeps the totals
	// on screen no matter what the coupon does; the coupon quote runs only while
	// a coupon is applied and its rejection surfaces as a field error derived in
	// render. A valid coupon quote wins over the base one.
	const baseInput = buildPreviewInput({
		price,
		qty,
		customerType: debouncedCustomerType,
		country: debouncedCountry,
		vatId: debouncedVatId,
		coupon: undefined
	})
	const couponInput = debouncedCoupon
		? buildPreviewInput({
				price,
				qty,
				customerType: debouncedCustomerType,
				country: debouncedCountry,
				vatId: debouncedVatId,
				coupon: debouncedCoupon
			})
		: null
	const baseQuery = useQuery(previewQuoteQueryOptions(baseInput))
	const couponQuery = useQuery(previewQuoteQueryOptions(couponInput))

	const couponError = couponErrorKey(getErrorCode(couponQuery.error))
	const isCouponError = couponError !== null

	// The quote the buyer will actually pay: the coupon quote when it resolved,
	// otherwise the undiscounted base quote.
	const preview = couponQuery.data ?? baseQuery.data ?? null
	const couponApplied = couponQuery.data ? debouncedCoupon : undefined
	const previewFetching = baseQuery.isFetching || couponQuery.isFetching

	// Saved-card picker: `undefined` = no explicit choice yet (the default card
	// wins), `null` = the buyer explicitly picked the hosted page.
	const [chosenMethodId, setChosenMethodId] = useState<
		string | null | undefined
	>(undefined)
	const [savedCardOutcome, setSavedCardOutcome] = useState<
		'requires_action' | 'declined' | null
	>(null)

	// The no-redirect outcome (saved-card on-session charge / coupon-to-zero)
	// runs inside the hook's own onSuccess, so it survives an unmount mid-charge.
	const checkout = useCheckoutFlow({
		onNoRedirect: (result) =>
			handleCheckoutResult({
				result,
				queryClient,
				navigate,
				onStayOutcome: setSavedCardOutcome
			})
	})

	const eligibleMethods = methodsQuery.data.filter(isChargeableOnSession)
	// A recurring basket can still charge a saved card on-session — the BE
	// establishes the MIT renewal mandate during that charge, so the subscription
	// is active immediately with no redirect. The ONE exception is a
	// free-first-period recurring cart (total due today = 0): the mandate must be
	// signed on the hosted setup page and the BE rejects `saved_method` there
	// (billing_checkout_recurring_cart_unsupported). Only that case forces hosted.
	const isRecurring =
		preview?.lines.some((line) => line.priceType === 'recurring') ?? false
	const requiresHostedSetup = isRecurring && preview?.totals.totalMinor === 0
	const selectedMethod = resolveSelectedMethod({
		methods: eligibleMethods,
		chosenMethodId,
		requiresHostedSetup
	})
	const showPicker =
		preview !== null && !requiresHostedSetup && eligibleMethods.length > 0

	const emailVerified = meQuery.data.emailStatus === 'verified'
	const inSync =
		customerType === debouncedCustomerType &&
		country === debouncedCountry &&
		vatId === debouncedVatId &&
		couponCode === debouncedCoupon

	// One submit path for both payments: with a `paymentMethodId` the saved card
	// is charged on-session and the outcome branches here; without it the flow
	// hook redirects to the hosted page (or the order settled to zero directly).
	const submitCheckout = (paymentMethodId: string | null) => {
		if (!preview || baseInput === null) {
			return
		}
		setSavedCardOutcome(null)
		const input = buildCheckoutInput({
			baseInput,
			expectedTotalMinor: preview.totals.totalMinor,
			couponCode: couponApplied,
			paymentMethodId
		})
		checkout.mutate(input)
	}

	const onSubmit = form.handleSubmit(() =>
		submitCheckout(selectedMethod?.id ?? null)
	)

	const quoteFailed =
		baseQuery.isError || (couponQuery.isError && !isCouponError)
	const canPay =
		emailVerified &&
		preview !== null &&
		!quoteFailed &&
		!previewFetching &&
		!checkout.isPending &&
		inSync

	return (
		<main className='min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6'>
			<div className='mx-auto flex w-full max-w-6xl flex-col gap-6'>
				{!emailVerified && (
					<Alert>
						<AlertTitle>
							{t('billing:checkout.email_unverified')}
						</AlertTitle>
						<AlertDescription>
							<ButtonLink size='sm' to='/' variant='outline'>
								{t('billing:checkout.verify_email')}
							</ButtonLink>
						</AlertDescription>
					</Alert>
				)}
				<form
					className='grid items-start gap-8 lg:grid-cols-2 lg:gap-16'
					onSubmit={onSubmit}
				>
					<div className='flex flex-col gap-7 rounded-xl border border-border bg-card p-6 shadow-xs'>
						<section className='flex flex-col gap-4'>
							<div className='flex flex-col gap-1'>
								<h2 className='font-medium text-base'>
									{t('billing:checkout.billing_details')}
								</h2>
								<p className='text-muted-foreground text-sm'>
									{t(
										'billing:checkout.billing_details_description'
									)}
								</p>
							</div>
							<FiscalFields control={form.control} />
						</section>
						<Separator />
						<section className='flex flex-col gap-4'>
							<div className='flex flex-col gap-1'>
								<h2 className='font-medium text-base'>
									{t('billing:checkout.payment_method')}
								</h2>
								<p className='text-muted-foreground text-sm'>
									{t('billing:checkout.payment_description')}
								</p>
							</div>
							{showPicker ? (
								<>
									<PaymentMethodCards
										methods={eligibleMethods}
										onChange={(id) => {
											setChosenMethodId(id)
											setSavedCardOutcome(null)
										}}
										value={selectedMethod?.id ?? null}
									/>
									<Link
										className='self-start text-muted-foreground text-sm underline underline-offset-4'
										to='/billing'
									>
										{t('billing:checkout.manage_cards')}
									</Link>
								</>
							) : (
								<p className='text-muted-foreground text-sm'>
									{t('billing:checkout.hosted_note')}
								</p>
							)}
						</section>
						{savedCardOutcome === 'requires_action' && (
							<Alert>
								<AlertTitle>
									{t('billing:checkout.requires_action')}
								</AlertTitle>
								<AlertDescription>
									<Button
										disabled={checkout.isPending}
										onClick={() => {
											submitCheckout(null)
										}}
										size='sm'
										type='button'
										variant='outline'
									>
										{t('billing:checkout.authenticate')}
									</Button>
								</AlertDescription>
							</Alert>
						)}
						{savedCardOutcome === 'declined' && (
							<Alert variant='destructive'>
								<AlertTitle>
									{t('billing:checkout.card_declined')}
								</AlertTitle>
							</Alert>
						)}
						<Button
							className='w-full'
							disabled={!canPay}
							type='submit'
						>
							{payButtonLabel({
								t,
								quoteFailed,
								totalMinor: preview?.totals.totalMinor,
								currency: preview?.currency,
								paySaved: selectedMethod !== null
							})}
						</Button>
					</div>
					<OrderSummary
						couponError={couponError ? t(couponError) : undefined}
						onApplyCoupon={(code) => {
							setCouponCode(code || undefined)
						}}
						preview={preview}
						quoteFailed={quoteFailed}
					/>
				</form>
			</div>
		</main>
	)
}

// A card the buyer may charge on-session: usable AND wallet-eligible
// (`allowRedisplay: 'limited'` is MIT-only, kept for renewals; legacy rows
// without the flag count as eligible per the BE contract).
function isChargeableOnSession(method: BillingPaymentMethod) {
	return method.status === 'active' && method.allowRedisplay !== 'limited'
}

// Picker selection: an explicit choice wins; before any choice the default card
// is preselected; a free-first-period (€0) recurring basket forces hosted setup.
function resolveSelectedMethod(args: {
	methods: BillingPaymentMethod[]
	chosenMethodId: string | null | undefined
	requiresHostedSetup: boolean
}) {
	if (args.requiresHostedSetup) {
		return null
	}
	const pickedId =
		args.chosenMethodId === undefined
			? (args.methods.find((method) => method.isDefault)?.id ?? null)
			: args.chosenMethodId
	return args.methods.find((method) => method.id === pickedId) ?? null
}

// The buyer's basket + fiscal choices — amounts are never sent, only choices
// and the expected total the preview showed. `savePaymentMethod` lets Stripe
// offer the "save card" checkbox on the hosted page; a `paymentMethodId` turns
// the checkout into an on-session saved-card charge instead.
function buildCheckoutInput(args: {
	baseInput: NonNullable<ReturnType<typeof buildPreviewInput>>
	expectedTotalMinor: number
	couponCode: string | undefined
	paymentMethodId: string | null
}): CheckoutInput {
	return {
		lines: [
			{
				priceCode: args.baseInput.priceCode,
				quantity: args.baseInput.quantity
			}
		],
		taxContext: args.baseInput.taxContext,
		expectedTotalMinor: args.expectedTotalMinor,
		savePaymentMethod: true,
		// Only a coupon the preview actually accepted — a rejected one stays
		// a field error and the buyer pays the undiscounted quote.
		...(args.couponCode ? { couponCode: args.couponCode } : {}),
		...(args.paymentMethodId
			? {
					payment: {
						kind: 'saved_method',
						paymentMethodId: args.paymentMethodId
					}
				}
			: {})
	}
}

// Owns the on-session (no-redirect) outcome — `useCheckoutFlow` already handled
// the hosted redirect, so this only runs when `session.url` is null. A
// settled/in-flight order hands off to the return page (which reads `paid` or
// polls `pending`). requires_action/declined did NOT charge — stay on the
// checkout; the flow hook already retired the idempotency key on response, so the
// retry is a fresh attempt, not a replay of the failed outcome.
function handleCheckoutResult(args: {
	result: CheckoutResult
	queryClient: QueryClient
	navigate: ReturnType<typeof useNavigate>
	onStayOutcome: (outcome: 'requires_action' | 'declined') => void
}) {
	const outcome = resolveNoRedirectOutcome(args.result)
	if (outcome === 'settled') {
		args.queryClient.invalidateQueries({
			queryKey: makeQueryKeys.billing.all()
		})
		args.navigate({
			to: '/billing/return',
			search: {
				order: args.result.order.orderRef,
				order_id: args.result.order.id
			}
		})
		return
	}
	args.onStayOutcome(outcome)
}

// Outcome of a checkout that did NOT redirect: `settled` covers a direct
// success and an in-flight charge (both owned by the return page, which reads
// `paid` or polls `pending`); the other two keep the buyer on the checkout.
function resolveNoRedirectOutcome(result: CheckoutResult) {
	const paymentStatus = result.payment.status
	if (
		result.order.status === 'paid' ||
		paymentStatus === 'succeeded' ||
		paymentStatus === 'pending' ||
		paymentStatus === 'requires_method'
	) {
		return 'settled' as const
	}
	return paymentStatus === 'requires_action'
		? ('requires_action' as const)
		: ('declined' as const)
}

// Rejected-coupon code → field-error label; null when the error is not
// coupon-related (those render as the quote error instead).
function couponErrorKey(code: string | undefined): TKey | null {
	if (!code?.startsWith('billing_coupon')) {
		return null
	}
	return code === 'billing_coupon_code_not_found'
		? 'shared:http_errors.billing_coupon_code_not_found'
		: 'shared:http_errors.billing_coupon_not_redeemable'
}

// The live preview fires only once a country is chosen; the client sends the
// debounced CHOICES (price/qty/taxContext/coupon), never an amount.
function buildPreviewInput(args: {
	price: string
	qty: number
	customerType: 'individual' | 'business'
	country: string
	vatId: string | undefined
	coupon: string | undefined
}) {
	if (!args.country) {
		return null
	}
	return {
		priceCode: args.price,
		quantity: args.qty,
		taxContext: {
			customerType: args.customerType,
			country: args.country,
			...(args.vatId ? { vatId: args.vatId } : {})
		},
		...(args.coupon ? { couponCode: args.coupon } : {})
	}
}
