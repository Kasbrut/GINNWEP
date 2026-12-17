import type { BillingQuotePreview } from '@repo/sdk/gen'
import { Alert, AlertTitle } from '@repo/ui/alert'
import { Badge } from '@repo/ui/badge'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput
} from '@repo/ui/input-group'
import { Skeleton } from '@repo/ui/skeleton'
import { useState } from 'react'
import { type TKey, useTranslation } from '@/lib/i18n'
import {
	SummaryRow,
	SummaryRows
} from '@/modules/billing/components/summary-rows'
import { formatGross, formatNet } from '@/modules/billing/lib/money'

// VIES outcome → label. `not_applicable` never renders (guarded below), so the
// record covers only the two shown states; `satisfies` validates the keys.
const VIES_LABEL = {
	validated: 'billing:checkout.vies.validated',
	not_validated: 'billing:checkout.vies.not_validated'
} as const satisfies Record<
	Exclude<BillingQuotePreview['vatValidation']['status'], 'not_applicable'>,
	TKey
>

// Why a business VAT number failed VIES — actionable per cause (fix the
// number / retry later / deployment has validation off).
const VIES_REASON_LABEL = {
	invalid: 'billing:checkout.vies_reasons.invalid',
	unavailable: 'billing:checkout.vies_reasons.unavailable',
	unconfigured: 'billing:checkout.vies_reasons.unconfigured'
} as const satisfies Record<
	NonNullable<BillingQuotePreview['vatValidation']['reason']>,
	TKey
>

/**
 * The right-hand summary column (reference checkout-block style): heading,
 * quote lines, coupon entry, totals. Presentational over the live preview —
 * quote/coupon state stays with the page.
 */
export function OrderSummary(props: {
	preview: BillingQuotePreview | null
	quoteFailed: boolean
	couponError?: string
	onApplyCoupon: (code: string) => void
}) {
	const { t } = useTranslation()

	return (
		<div className='flex flex-col'>
			<h2 className='font-semibold text-2xl tracking-tight'>
				{t('billing:checkout.order_summary')}
			</h2>

			{props.quoteFailed && (
				<Alert className='mt-6' variant='destructive'>
					<AlertTitle>{t('billing:checkout.quote_error')}</AlertTitle>
				</Alert>
			)}

			{!props.quoteFailed && props.preview === null && (
				<Skeleton className='mt-6 h-40 w-full' />
			)}

			{!props.quoteFailed && props.preview && (
				<>
					<div className='flex flex-col'>
						{props.preview.lines.map((line) => (
							<div
								className='flex items-center justify-between gap-6 border-border border-b py-6'
								key={line.priceCode}
							>
								<div className='flex flex-col gap-1'>
									<p className='font-medium text-sm'>
										{line.description}
									</p>
									<p className='text-muted-foreground text-xs'>
										{t('billing:checkout.qty', {
											count: line.quantity
										})}
									</p>
								</div>
								<p className='font-medium text-sm tabular-nums'>
									{formatNet(
										line.subtotalMinor,
										props.preview?.currency ?? ''
									)}
								</p>
							</div>
						))}
					</div>

					<div className='flex flex-col gap-4 pt-4'>
						<CouponEntry
							error={props.couponError}
							onApply={props.onApplyCoupon}
						/>
						<SummaryRows>
							<SummaryRow
								label={t('billing:checkout.subtotal')}
								value={formatNet(
									props.preview.totals.subtotalMinor,
									props.preview.currency
								)}
							/>
							{props.preview.discount && (
								<SummaryRow
									label={t('billing:checkout.discount')}
									value={`−${formatNet(props.preview.totals.discountMinor, props.preview.currency)}`}
								/>
							)}
							{/* VAT applies only when the BE says so: reverse charge
							    and not_applicable quotes carry no VAT line — the
							    VIES badge below explains the reverse charge. */}
							{(props.preview.tax.behavior === 'exclusive' ||
								props.preview.tax.behavior === 'inclusive') && (
								<SummaryRow
									label={t('billing:checkout.vat_rate', {
										rate:
											props.preview.tax.percentageBp / 100
									})}
									value={formatGross(
										props.preview.totals.taxMinor,
										props.preview.currency
									)}
								/>
							)}
							<SummaryRow
								emphasis
								label={t('billing:checkout.total')}
								value={formatGross(
									props.preview.totals.totalMinor,
									props.preview.currency
								)}
							/>
						</SummaryRows>
						{props.preview.vatValidation.status !==
							'not_applicable' && (
							<div className='flex flex-col gap-1.5'>
								<Badge
									variant={
										props.preview.vatValidation.status ===
										'validated'
											? 'default'
											: 'secondary'
									}
								>
									{t(
										VIES_LABEL[
											props.preview.vatValidation.status
										]
									)}
								</Badge>
								{props.preview.vatValidation.reason && (
									<p className='text-muted-foreground text-xs'>
										{t(
											VIES_REASON_LABEL[
												props.preview.vatValidation
													.reason
											]
										)}
									</p>
								)}
							</div>
						)}
					</div>
				</>
			)}
		</div>
	)
}

// Coupon entry in the reference block's inline shape: input with the Apply
// action inside the group. Owns only the draft code; the applied coupon and
// its rejection live with the page's quote state.
function CouponEntry(props: {
	error?: string
	onApply: (code: string) => void
}) {
	const { t } = useTranslation()
	const [code, setCode] = useState('')

	return (
		<div className='flex flex-col gap-2'>
			<InputGroup>
				<InputGroupInput
					aria-invalid={Boolean(props.error)}
					aria-label={t('billing:checkout.coupon')}
					onChange={(event) => setCode(event.target.value)}
					placeholder={t('billing:checkout.coupon')}
					value={code}
				/>
				<InputGroupAddon align='inline-end'>
					<InputGroupButton
						onClick={() => props.onApply(code.trim())}
						size='xs'
						variant='ghost'
					>
						{t('billing:checkout.apply')}
					</InputGroupButton>
				</InputGroupAddon>
			</InputGroup>
			{props.error && (
				<p className='text-destructive text-sm'>{props.error}</p>
			)}
		</div>
	)
}

// The pay CTA label mirrors the quote state so the buyer always knows what a
// click charges.
export function payButtonLabel(args: {
	t: ReturnType<typeof useTranslation>['t']
	quoteFailed: boolean
	totalMinor: number | undefined
	currency: string | undefined
	paySaved: boolean
}) {
	if (args.quoteFailed) {
		return args.t('billing:checkout.pay_unavailable')
	}
	if (args.totalMinor !== undefined && args.currency) {
		return args.t(
			args.paySaved
				? 'billing:checkout.pay_saved'
				: 'billing:checkout.pay',
			{ total: formatGross(args.totalMinor, args.currency) }
		)
	}
	return args.t('billing:checkout.pay_loading')
}
