import { Field, FieldError, FieldLabel } from '@repo/ui/field'
import { Input } from '@repo/ui/input'
import { Label } from '@repo/ui/label'
import { RadioGroup, RadioGroupItem } from '@repo/ui/radio-group'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@repo/ui/select'
import type { Control } from 'react-hook-form'
import { Controller, useWatch } from 'react-hook-form'
import { useTranslation } from '@/lib/i18n'
import type { CheckoutFiscalValues } from '@/modules/billing/lib/checkout-schema'
import { billingConfig } from '@/modules/billing/lib/config'

export function FiscalFields(props: {
	control: Control<CheckoutFiscalValues>
}) {
	const { t } = useTranslation()
	const customerType = useWatch({
		control: props.control,
		name: 'customerType'
	})

	return (
		<div className='flex flex-col gap-4'>
			<Controller
				control={props.control}
				name='customerType'
				render={({ field }) => (
					<Field>
						<FieldLabel>
							{t('billing:checkout.customer_type')}
						</FieldLabel>
						<RadioGroup
							onValueChange={field.onChange}
							value={field.value}
						>
							<div className='flex items-center gap-2'>
								<RadioGroupItem
									id='ct-individual'
									value='individual'
								/>
								<Label htmlFor='ct-individual'>
									{t('billing:checkout.individual')}
								</Label>
							</div>
							<div className='flex items-center gap-2'>
								<RadioGroupItem
									id='ct-business'
									value='business'
								/>
								<Label htmlFor='ct-business'>
									{t('billing:checkout.business')}
								</Label>
							</div>
						</RadioGroup>
					</Field>
				)}
			/>
			<Controller
				control={props.control}
				name='country'
				render={({ field, fieldState }) => (
					<Field data-invalid={fieldState.invalid}>
						<FieldLabel htmlFor={field.name}>
							{t('billing:checkout.country')}
						</FieldLabel>
						<Select
							onValueChange={field.onChange}
							value={field.value}
						>
							<SelectTrigger id={field.name}>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{billingConfig.supportedCountries.map(
									(country) => (
										<SelectItem
											key={country}
											value={country}
										>
											{country}
										</SelectItem>
									)
								)}
							</SelectContent>
						</Select>
						{fieldState.error && (
							<FieldError errors={[fieldState.error]} />
						)}
					</Field>
				)}
			/>
			{customerType === 'business' && (
				<Controller
					control={props.control}
					name='vatId'
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor={field.name}>
								{t('billing:checkout.vat_id')}
							</FieldLabel>
							<Input
								{...field}
								aria-invalid={fieldState.invalid}
								id={field.name}
								value={field.value ?? ''}
							/>
							{fieldState.error && (
								<FieldError errors={[fieldState.error]} />
							)}
						</Field>
					)}
				/>
			)}
		</div>
	)
}
