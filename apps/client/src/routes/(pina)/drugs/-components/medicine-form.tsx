import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@repo/ui/button'
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSet
} from '@repo/ui/field'
import { Input } from '@repo/ui/input'
import { RadioGroup, RadioGroupItem } from '@repo/ui/radio-group'
import { Plus, Trash2, X } from 'lucide-react'
import {
	type FieldPath,
	FormProvider,
	useController,
	useFieldArray,
	useForm,
	useFormContext,
	useWatch
} from 'react-hook-form'
import { type TKey, useTranslation } from '@/lib/i18n'
import type { Medicine } from '@/routes/(pina)/-stores/medicine-store'
import { MEDICINE_LOOKS } from '@/routes/(pina)/drugs/-lib/medicine-looks'
import {
	type MedicineConfig,
	MedicineSchema
} from '@/routes/(pina)/drugs/-lib/medicine-schema'

export function MedicineForm({
	medicine,
	onRemove,
	onSave
}: {
	medicine?: Medicine
	onRemove?: () => void
	onSave: (config: MedicineConfig) => void
}) {
	const { t } = useTranslation()
	const { unit } = MEDICINE_LOOKS[medicine?.look ?? 'generic']
	const form = useForm<MedicineConfig>({
		resolver: zodResolver(MedicineSchema),
		defaultValues: medicine ?? NEW_MEDICINE
	})

	return (
		<FormProvider {...form}>
			<form
				className='flex min-h-0 flex-1 flex-col gap-4'
				noValidate
				onSubmit={form.handleSubmit(onSave)}
			>
				<FieldGroup className='-mx-1 min-h-0 flex-1 gap-5 overflow-y-auto px-1 pb-1'>
					<FormInput label={t('pina:drugs.form.name')} name='name' />
					<div className='grid grid-cols-2 items-start gap-4'>
						<FormInput
							label={t(unit.doseLabelKey)}
							name='dose'
							type='number'
						/>
						<FormInput
							label={t(unit.stockLabelKey)}
							name='stock'
							type='number'
						/>
						<FieldDescription className='col-span-2 -mt-2 text-poster-ink'>
							{t('pina:drugs.form.stock_hint')}
						</FieldDescription>
					</div>
					<FrequencyFields />
					<DurationFields />
				</FieldGroup>
				<div className='flex flex-col gap-1'>
					<Button
						className='h-13 rounded-full bg-poster-hull text-lg text-poster-foam hover:bg-poster-hull-shade'
						type='submit'
					>
						{t('pina:drugs.form.save')}
					</Button>
					{onRemove && (
						<Button
							className='h-11 text-base text-poster-hull-shade'
							onClick={onRemove}
							variant='link'
						>
							<Trash2 aria-hidden='true' />
							{t('pina:drugs.form.remove')}
						</Button>
					)}
				</div>
			</form>
		</FormProvider>
	)
}

function FrequencyFields() {
	const { t } = useTranslation()
	const { setValue } = useFormContext<MedicineConfig>()
	const type = useWatch<MedicineConfig, 'frequency.type'>({
		name: 'frequency.type'
	})

	return (
		<FieldSet className='gap-3'>
			<FieldLegend>{t('pina:drugs.form.frequency')}</FieldLegend>
			<RadioGroup
				onValueChange={(next: MedicineConfig['frequency']['type']) =>
					setValue('frequency', NEW_FREQUENCY[next])
				}
				value={type}
			>
				{FREQUENCY_OPTIONS.map((option) => (
					<RadioOption key={option.value} {...option} />
				))}
			</RadioGroup>
			{type === 'fixed' && <TimesField />}
			{type === 'interval' && (
				<div className='grid grid-cols-2 items-start gap-4'>
					<FormInput
						label={t('pina:drugs.form.hours')}
						name='frequency.hours'
						type='number'
					/>
					<FormInput
						label={t('pina:drugs.form.first_time')}
						name='frequency.firstTime'
						type='time'
					/>
				</div>
			)}
			{type === 'as_needed' && (
				<FormInput
					label={t('pina:drugs.form.max_per_day')}
					name='frequency.maxPerDay'
					type='number'
				/>
			)}
		</FieldSet>
	)
}

function TimesField() {
	const { t } = useTranslation()
	const { append, fields, remove } = useFieldArray<
		MedicineConfig,
		'frequency.times'
	>({ name: 'frequency.times' })

	return (
		<div className='flex flex-col items-start gap-3'>
			{fields.map((field, index) => (
				<div className='flex w-full items-end gap-2' key={field.id}>
					<FormInput
						label={t('pina:drugs.form.time', { number: index + 1 })}
						name={`frequency.times.${index}.time`}
						type='time'
					/>
					{fields.length > 1 && (
						<Button
							aria-label={t('pina:drugs.form.remove_time', {
								number: index + 1
							})}
							className='size-12'
							onClick={() => remove(index)}
							size='icon'
							variant='ghost'
						>
							<X aria-hidden='true' className='size-5' />
						</Button>
					)}
				</div>
			))}
			<Button
				className='h-11 px-4 text-base'
				onClick={() => append({ time: '' })}
				variant='outline'
			>
				<Plus aria-hidden='true' />
				{t('pina:drugs.form.add_time')}
			</Button>
		</div>
	)
}

function DurationFields() {
	const { t } = useTranslation()
	const { setValue } = useFormContext<MedicineConfig>()
	const type = useWatch<MedicineConfig, 'duration.type'>({
		name: 'duration.type'
	})

	return (
		<FieldSet className='gap-3'>
			<FieldLegend>{t('pina:drugs.form.duration')}</FieldLegend>
			<RadioGroup
				onValueChange={(next: MedicineConfig['duration']['type']) =>
					setValue('duration', NEW_DURATION[next])
				}
				value={type}
			>
				{DURATION_OPTIONS.map((option) => (
					<RadioOption key={option.value} {...option} />
				))}
			</RadioGroup>
			<div className='grid grid-cols-2 items-start gap-4'>
				<FormInput
					label={t('pina:drugs.form.starts_on')}
					name='startsOn'
					type='date'
				/>
				{type === 'days' && (
					<FormInput
						label={t('pina:drugs.form.days')}
						name='duration.days'
						type='number'
					/>
				)}
			</div>
		</FieldSet>
	)
}

function RadioOption({ labelKey, value }: { labelKey: TKey; value: string }) {
	const { t } = useTranslation()

	return (
		<FieldLabel className='flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-2xl border-2 border-poster-ink/30 px-4 text-base has-data-checked:border-poster-ink has-data-checked:bg-poster-sky'>
			<RadioGroupItem value={value} />
			{t(labelKey)}
		</FieldLabel>
	)
}

function FormInput({
	label,
	name,
	type = 'text'
}: {
	label: string
	name: FieldPath<MedicineConfig>
	type?: 'date' | 'number' | 'text' | 'time'
}) {
	const { field, fieldState } = useController<MedicineConfig>({ name })
	const errorId = `${name}-error`

	return (
		<Field data-invalid={fieldState.invalid}>
			<FieldLabel className='text-base' htmlFor={name}>
				{label}
			</FieldLabel>
			<Input
				aria-describedby={fieldState.invalid ? errorId : undefined}
				aria-invalid={fieldState.invalid}
				autoComplete='off'
				className='h-12 rounded-xl border-2 bg-white text-base md:text-base'
				id={name}
				inputMode={type === 'number' ? 'numeric' : undefined}
				name={name}
				onBlur={field.onBlur}
				onChange={(event) =>
					field.onChange(
						type === 'number'
							? event.target.valueAsNumber
							: event.target.value
					)
				}
				ref={field.ref}
				type={type}
				value={
					typeof field.value === 'string' ||
					(typeof field.value === 'number' &&
						!Number.isNaN(field.value))
						? field.value
						: ''
				}
			/>
			{fieldState.invalid && (
				<FieldError errors={[fieldState.error]} id={errorId} />
			)}
		</Field>
	)
}

const NEW_FREQUENCY = {
	fixed: { type: 'fixed', times: [{ time: '08:00' }] },
	interval: { type: 'interval', hours: 8, firstTime: '08:00' },
	as_needed: { type: 'as_needed', maxPerDay: 1 }
} as const satisfies Record<
	MedicineConfig['frequency']['type'],
	MedicineConfig['frequency']
>

const NEW_DURATION = {
	ongoing: { type: 'ongoing' },
	days: { type: 'days', days: 7 }
} as const satisfies Record<
	MedicineConfig['duration']['type'],
	MedicineConfig['duration']
>

const NEW_MEDICINE = {
	name: '',
	dose: 1,
	frequency: NEW_FREQUENCY.fixed,
	startsOn: '2026-12-17',
	duration: NEW_DURATION.ongoing,
	stock: 10
} satisfies MedicineConfig

const FREQUENCY_OPTIONS = [
	{ value: 'fixed', labelKey: 'pina:drugs.form.fixed' },
	{ value: 'interval', labelKey: 'pina:drugs.form.interval' },
	{ value: 'as_needed', labelKey: 'pina:drugs.form.as_needed' }
] as const

const DURATION_OPTIONS = [
	{ value: 'ongoing', labelKey: 'pina:drugs.form.ongoing' },
	{ value: 'days', labelKey: 'pina:drugs.form.for_days' }
] as const
