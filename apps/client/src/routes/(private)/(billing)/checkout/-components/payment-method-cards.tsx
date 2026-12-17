import type { BillingPaymentMethod } from '@repo/sdk/gen'
import { Badge } from '@repo/ui/badge'
import { Label } from '@repo/ui/label'
import { RadioGroup, RadioGroupItem } from '@repo/ui/radio-group'
import { useTranslation } from '@/lib/i18n'
import { CardBrandIcon } from '@/modules/billing/components/card-brand-icon'
import { paymentMethodLabel } from '@/modules/billing/components/payment-method-card'

// The hosted option carries a non-ULID sentinel so the radio value stays a
// plain string; `null` selection means "new card on the Stripe page".
const HOSTED_OPTION = 'hosted'

/**
 * Saved-card picker as boxed radio cards (reference checkout-block style):
 * whole card is the label, radio control at the end, selected card tinted.
 */
export function PaymentMethodCards(props: {
	methods: BillingPaymentMethod[]
	value: string | null
	onChange: (id: string | null) => void
}) {
	const { t } = useTranslation()

	return (
		<RadioGroup
			className='flex flex-col gap-3'
			onValueChange={(value) => {
				props.onChange(value === HOSTED_OPTION ? null : value)
			}}
			value={props.value ?? HOSTED_OPTION}
		>
			{props.methods.map((method) => (
				<Label
					className='flex items-center gap-3 rounded-lg border border-border p-4 font-normal has-data-checked:border-primary has-data-checked:bg-primary/5'
					htmlFor={`checkout-pm-${method.id}`}
					key={method.id}
				>
					<CardBrandIcon brand={method.brand} />
					<span className='font-medium text-sm'>
						{paymentMethodLabel(method)}
					</span>
					{method.isDefault && (
						<Badge variant='default'>
							{t('billing:payment_methods.default_badge')}
						</Badge>
					)}
					{method.expMonth && method.expYear && (
						<span className='text-muted-foreground text-sm'>
							{t('billing:payment_methods.exp', {
								month: method.expMonth,
								year: method.expYear
							})}
						</span>
					)}
					<RadioGroupItem
						className='ml-auto'
						id={`checkout-pm-${method.id}`}
						value={method.id}
					/>
				</Label>
			))}
			<Label
				className='flex items-center gap-3 rounded-lg border border-border p-4 font-normal has-data-checked:border-primary has-data-checked:bg-primary/5'
				htmlFor='checkout-pm-hosted'
			>
				<span className='font-medium text-sm'>
					{t('billing:checkout.new_card')}
				</span>
				<RadioGroupItem
					className='ml-auto'
					id='checkout-pm-hosted'
					value={HOSTED_OPTION}
				/>
			</Label>
		</RadioGroup>
	)
}
