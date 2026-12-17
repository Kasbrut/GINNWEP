import { zodResolver } from '@hookform/resolvers/zod'
import type {
	BillingFiscalProfile,
	BillingFiscalProfileImpact,
	BillingSubscription,
	BillingUpdateFiscalProfileData
} from '@repo/sdk/gen'
import {
	billingExportBillingData,
	billingUpdateFiscalProfile
} from '@repo/sdk/gen'
import { Alert, AlertDescription, AlertTitle } from '@repo/ui/alert'
import { Button } from '@repo/ui/button'
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle
} from '@repo/ui/card'
import { useDebouncedValue } from '@repo/ui/hooks/use-debounced-value'
import { formatError, getErrorCode } from '@repo/ui/utils'
import {
	useMutation,
	useQuery,
	useQueryClient,
	useSuspenseQuery
} from '@tanstack/react-query'
import { InfoIcon } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import {
	type FiscalValues,
	fiscalSchema
} from '@/modules/billing/lib/fiscal-schema'
import { formatGross } from '@/modules/billing/lib/money'
import {
	fiscalProfileQueryOptions,
	previewFiscalProfileQueryOptions,
	subscriptionsQueryOptions
} from '@/modules/billing/query/query-options'
import { makeQueryKeys } from '@/query/query-keys'
import { FiscalFormFields } from './fiscal-form-fields'

const TAX_BEHAVIOR_KEYS = {
	inclusive: 'billing:fiscal.tax_behavior.inclusive',
	exclusive: 'billing:fiscal.tax_behavior.exclusive',
	reverse_charge: 'billing:fiscal.tax_behavior.reverse_charge',
	not_applicable: 'billing:fiscal.tax_behavior.not_applicable'
} as const satisfies Record<string, string>

/**
 * The "Billing details" section of the billing settings page: fiscal form with
 * debounced proration preview, save, and the GDPR data export.
 */
export function BillingDetailsCard() {
	const { t } = useTranslation()
	const profileQuery = useSuspenseQuery(fiscalProfileQueryOptions())
	const subscriptionsQuery = useSuspenseQuery(subscriptionsQueryOptions())
	const queryClient = useQueryClient()

	const update = useMutation({
		mutationFn: (body: BillingUpdateFiscalProfileData['body']) =>
			billingUpdateFiscalProfile({ body }).then((r) => r.data),
		onSuccess: () =>
			queryClient.invalidateQueries({
				queryKey: makeQueryKeys.billing.fiscalProfile()
			}),
		onError: (error) => toast.error(formatError(error))
	})

	// GDPR export: fetch the buyer's billing data and download it as JSON.
	const exportData = useMutation({
		mutationFn: () =>
			billingExportBillingData({ body: {} }).then((r) => r.data),
		onSuccess: (data) => {
			if (typeof window === 'undefined') {
				return
			}
			const blob = new Blob([JSON.stringify(data, null, 2)], {
				type: 'application/json'
			})
			const url = URL.createObjectURL(blob)
			const anchor = document.createElement('a')
			anchor.href = url
			anchor.download = 'billing-export.json'
			document.body.appendChild(anchor)
			anchor.click()
			document.body.removeChild(anchor)
			URL.revokeObjectURL(url)
		},
		onError: (error) => toast.error(formatError(error))
	})

	const profile = profileQuery.data

	const form = useForm<FiscalValues>({
		resolver: zodResolver(fiscalSchema),
		values: buildFormValues(profile)
	})

	const customerType = useWatch({
		control: form.control,
		name: 'customerType'
	})
	const country = useWatch({ control: form.control, name: 'country' })
	const vatId = useWatch({ control: form.control, name: 'vatId' })

	const debouncedCustomerType = useDebouncedValue(customerType)
	const debouncedCountry = useDebouncedValue(country)
	const debouncedVatId = useDebouncedValue(vatId)

	const previewInput = buildPreviewInput(
		debouncedCustomerType,
		debouncedCountry,
		debouncedVatId,
		profile
	)
	const previewQuery = useQuery(
		previewFiscalProfileQueryOptions(previewInput)
	)

	const previewErrorCode = previewQuery.error
		? getErrorCode(previewQuery.error)
		: null
	const previewSubscriptions = previewQuery.data?.subscriptions
		? joinImpacts(previewQuery.data.subscriptions, subscriptionsQuery.data)
		: []
	const preview = previewQuery.data ?? null

	const onSubmit = form.handleSubmit((values) => {
		update.mutate(buildUpdateBody(values))
	})

	return (
		<Card>
			<CardHeader>
				<CardTitle>{t('billing:fiscal.title')}</CardTitle>
				<CardDescription>
					{t('billing:settings.billing_details_description')}
				</CardDescription>
				<CardAction>
					<Button
						disabled={exportData.isPending}
						onClick={() => exportData.mutate()}
						variant='outline'
					>
						{exportData.isPending
							? t('billing:fiscal.downloading')
							: t('billing:fiscal.download_data')}
					</Button>
				</CardAction>
			</CardHeader>
			<form className='flex flex-col gap-6' onSubmit={onSubmit}>
				<CardContent className='flex flex-col gap-4'>
					<FiscalFormFields control={form.control} />
					{previewErrorCode === 'billing_country_not_supported' && (
						<Alert variant='destructive'>
							<AlertTitle>
								{t(
									'shared:http_errors.billing_country_not_supported'
								)}
							</AlertTitle>
						</Alert>
					)}
					{preview && previewSubscriptions.length > 0 && (
						<FiscalImpactPreview
							isPreviewing={previewQuery.isFetching}
							subscriptions={previewSubscriptions}
							taxBehavior={preview.tax.behavior}
						/>
					)}
				</CardContent>
				<CardFooter className='justify-end border-border border-t pt-6'>
					<Button disabled={update.isPending} type='submit'>
						{update.isPending
							? t('billing:fiscal.saving')
							: t('billing:fiscal.save')}
					</Button>
				</CardFooter>
			</form>
		</Card>
	)
}

function FiscalImpactPreview(props: {
	subscriptions: ReturnType<typeof joinImpacts>
	taxBehavior: keyof typeof TAX_BEHAVIOR_KEYS
	isPreviewing: boolean
}) {
	const { t } = useTranslation()
	return (
		<div className='flex flex-col gap-3'>
			<div>
				<h3 className='font-medium'>
					{props.isPreviewing
						? t('billing:fiscal.previewing')
						: t('billing:fiscal.preview')}
				</h3>
				<p className='text-muted-foreground text-sm'>
					{t('billing:fiscal.impact_subtitle', {
						tax: t(TAX_BEHAVIOR_KEYS[props.taxBehavior])
					})}
				</p>
			</div>
			<Alert>
				<InfoIcon className='size-4' />
				<AlertDescription>
					<ul className='flex flex-col gap-1'>
						{props.subscriptions.map((item) => (
							<li
								className='flex items-center justify-between'
								key={item.subscriptionId}
							>
								<span>
									{item.articleCode ??
										t(
											'billing:fiscal.unknown_subscription'
										)}
								</span>
								<span className='font-medium tabular-nums'>
									{item.currency
										? formatGross(
												item.newRecurringTotalMinor,
												item.currency
											)
										: item.newRecurringTotalMinor}
								</span>
							</li>
						))}
					</ul>
				</AlertDescription>
			</Alert>
		</div>
	)
}

function buildFormValues(profile: BillingFiscalProfile | null): FiscalValues {
	return {
		customerType: profile?.customerType ?? 'individual',
		country: profile?.country ?? null,
		vatId: profile?.vatId ?? null,
		legalName: profile?.legalName ?? null,
		email: profile?.email ?? null,
		billingAddressLine1: profile?.billingAddressLine1 ?? null,
		billingAddressLine2: profile?.billingAddressLine2 ?? null,
		billingAddressCity: profile?.billingAddressCity ?? null,
		billingAddressPostalCode: profile?.billingAddressPostalCode ?? null,
		billingAddressRegion: profile?.billingAddressRegion ?? null
	}
}

interface SavedProfile {
	customerType: string
	country: string | null | undefined
	vatId: string | null | undefined
}

// Fire the live preview only when the proposed fiscal values actually differ
// from the saved profile — otherwise there is no proration to show.
function buildPreviewInput(
	customerType: 'individual' | 'business',
	country: string | null,
	vatId: string | null | undefined,
	saved: SavedProfile | null
) {
	if (!country) {
		return null
	}
	const unchanged =
		saved !== null &&
		customerType === saved.customerType &&
		(country ?? null) === (saved.country ?? null) &&
		(vatId ?? null) === (saved.vatId ?? null)
	if (unchanged) {
		return null
	}
	return {
		customerType,
		country,
		...(vatId ? { vatId } : {})
	}
}

function buildUpdateBody(
	values: FiscalValues
): BillingUpdateFiscalProfileData['body'] {
	return {
		customerType: values.customerType,
		country: values.country ?? undefined,
		vatId: values.vatId ?? null,
		legalName: values.legalName ?? null,
		email: values.email ?? null,
		billingAddressLine1: values.billingAddressLine1 ?? null,
		billingAddressLine2: values.billingAddressLine2 ?? null,
		billingAddressCity: values.billingAddressCity ?? null,
		billingAddressPostalCode: values.billingAddressPostalCode ?? null,
		billingAddressRegion: values.billingAddressRegion ?? null
	}
}

// Join each proration impact with its subscription so the screen can label it
// with the article code + currency (the impact payload carries neither).
function joinImpacts(
	impacts: BillingFiscalProfileImpact[],
	subscriptions: BillingSubscription[]
) {
	return impacts.map((impact) => {
		const sub = subscriptions.find((s) => s.id === impact.subscriptionId)
		return {
			subscriptionId: impact.subscriptionId,
			newRecurringTotalMinor: impact.newRecurringTotalMinor,
			currency: sub?.currency ?? null,
			articleCode: sub?.articleCode ?? null
		}
	})
}
