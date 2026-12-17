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
import { Controller } from 'react-hook-form'
import { useTranslation } from '@/lib/i18n'
import { billingConfig } from '@/modules/billing/lib/config'
import type { FiscalValues } from '@/modules/billing/lib/fiscal-schema'

/** The fiscal-profile fields (type, country, VAT, identity, address) — the owning card provides form + submit. */
export function FiscalFormFields(props: { control: Control<FiscalValues> }) {
	const { t } = useTranslation()
	const { control } = props

	return (
		<div className='flex flex-col gap-4'>
			<Controller
				control={control}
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
									id='fiscal-ct-individual'
									value='individual'
								/>
								<Label htmlFor='fiscal-ct-individual'>
									{t('billing:checkout.individual')}
								</Label>
							</div>
							<div className='flex items-center gap-2'>
								<RadioGroupItem
									id='fiscal-ct-business'
									value='business'
								/>
								<Label htmlFor='fiscal-ct-business'>
									{t('billing:checkout.business')}
								</Label>
							</div>
						</RadioGroup>
					</Field>
				)}
			/>

			<div className='grid gap-4 sm:grid-cols-2'>
				<Controller
					control={control}
					name='country'
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor='fiscal-country'>
								{t('billing:checkout.country')}
							</FieldLabel>
							<Select
								onValueChange={field.onChange}
								value={field.value ?? ''}
							>
								<SelectTrigger id='fiscal-country'>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{billingConfig.supportedCountries.map(
										(supportedCountry) => (
											<SelectItem
												key={supportedCountry}
												value={supportedCountry}
											>
												{supportedCountry}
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

				<Controller
					control={control}
					name='vatId'
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor='fiscal-vat-id'>
								{t('billing:checkout.vat_id')}
							</FieldLabel>
							<Input
								{...field}
								aria-invalid={fieldState.invalid}
								id='fiscal-vat-id'
								value={field.value ?? ''}
							/>
							{fieldState.error && (
								<FieldError errors={[fieldState.error]} />
							)}
						</Field>
					)}
				/>
			</div>

			<div className='grid gap-4 sm:grid-cols-2'>
				<Controller
					control={control}
					name='legalName'
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor='fiscal-legal-name'>
								{t('billing:fiscal.legal_name')}
							</FieldLabel>
							<Input
								{...field}
								aria-invalid={fieldState.invalid}
								id='fiscal-legal-name'
								value={field.value ?? ''}
							/>
							{fieldState.error && (
								<FieldError errors={[fieldState.error]} />
							)}
						</Field>
					)}
				/>

				<Controller
					control={control}
					name='email'
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor='fiscal-email'>
								{t('billing:fiscal.billing_email')}
							</FieldLabel>
							<Input
								{...field}
								aria-invalid={fieldState.invalid}
								id='fiscal-email'
								type='email'
								value={field.value ?? ''}
							/>
							{fieldState.error && (
								<FieldError errors={[fieldState.error]} />
							)}
						</Field>
					)}
				/>
			</div>

			<h3 className='pt-2 font-medium'>{t('billing:fiscal.address')}</h3>

			<Controller
				control={control}
				name='billingAddressLine1'
				render={({ field, fieldState }) => (
					<Field data-invalid={fieldState.invalid}>
						<FieldLabel htmlFor='fiscal-addr-line1'>
							{t('billing:fiscal.address_line1')}
						</FieldLabel>
						<Input
							{...field}
							aria-invalid={fieldState.invalid}
							id='fiscal-addr-line1'
							value={field.value ?? ''}
						/>
						{fieldState.error && (
							<FieldError errors={[fieldState.error]} />
						)}
					</Field>
				)}
			/>

			<Controller
				control={control}
				name='billingAddressLine2'
				render={({ field, fieldState }) => (
					<Field data-invalid={fieldState.invalid}>
						<FieldLabel htmlFor='fiscal-addr-line2'>
							{t('billing:fiscal.address_line2')}
						</FieldLabel>
						<Input
							{...field}
							aria-invalid={fieldState.invalid}
							id='fiscal-addr-line2'
							value={field.value ?? ''}
						/>
						{fieldState.error && (
							<FieldError errors={[fieldState.error]} />
						)}
					</Field>
				)}
			/>

			<div className='grid gap-4 sm:grid-cols-2'>
				<Controller
					control={control}
					name='billingAddressCity'
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor='fiscal-addr-city'>
								{t('billing:fiscal.address_city')}
							</FieldLabel>
							<Input
								{...field}
								aria-invalid={fieldState.invalid}
								id='fiscal-addr-city'
								value={field.value ?? ''}
							/>
							{fieldState.error && (
								<FieldError errors={[fieldState.error]} />
							)}
						</Field>
					)}
				/>

				<Controller
					control={control}
					name='billingAddressPostalCode'
					render={({ field, fieldState }) => (
						<Field data-invalid={fieldState.invalid}>
							<FieldLabel htmlFor='fiscal-addr-postal'>
								{t('billing:fiscal.address_postal_code')}
							</FieldLabel>
							<Input
								{...field}
								aria-invalid={fieldState.invalid}
								id='fiscal-addr-postal'
								value={field.value ?? ''}
							/>
							{fieldState.error && (
								<FieldError errors={[fieldState.error]} />
							)}
						</Field>
					)}
				/>
			</div>

			<Controller
				control={control}
				name='billingAddressRegion'
				render={({ field, fieldState }) => (
					<Field data-invalid={fieldState.invalid}>
						<FieldLabel htmlFor='fiscal-addr-region'>
							{t('billing:fiscal.address_region')}
						</FieldLabel>
						<Input
							{...field}
							aria-invalid={fieldState.invalid}
							id='fiscal-addr-region'
							value={field.value ?? ''}
						/>
						{fieldState.error && (
							<FieldError errors={[fieldState.error]} />
						)}
					</Field>
				)}
			/>
		</div>
	)
}
