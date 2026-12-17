import { zodResolver } from '@hookform/resolvers/zod'
import type { ReactNode } from 'react'
import {
	type DefaultValues,
	FormProvider,
	type Resolver,
	useForm
} from 'react-hook-form'
import type { z } from 'zod'
import { ScrollArea } from '#ui/scroll-area'
import type { FilterToBadgeMap } from './applied-filters-section'
import { FiltersFormBody } from './filters-form-body'
import { FiltersFormFooter } from './filters-form-footer'
import { FiltersFormHeader } from './filters-form-header'

type InferSchema<T extends z.ZodObject<z.ZodRawShape>> = z.infer<T>

interface FiltersFormProps<TSchema extends z.ZodObject<z.ZodRawShape>> {
	schema: TSchema
	defaultValues: InferSchema<TSchema>
	formValuesFromSearchParams: InferSchema<TSchema>
	onSubmit: (data: InferSchema<TSchema>) => void
	onReset: () => void
	onClose: () => void
	filterFields: Array<keyof InferSchema<TSchema> & string>
	filterToBadge: FilterToBadgeMap<InferSchema<TSchema>>
	availableFilters: ReactNode
}

function FiltersForm<TSchema extends z.ZodObject<z.ZodRawShape>>({
	schema,
	defaultValues,
	formValuesFromSearchParams,
	onSubmit,
	onReset,
	onClose,
	filterFields,
	filterToBadge,
	availableFilters
}: FiltersFormProps<TSchema>) {
	type FormValues = InferSchema<TSchema>

	const form = useForm<FormValues>({
		// Generic Zod schemas require a cast — zodResolver's input/output
		// generics can't be reconciled with a single TSchema parameter here.
		resolver: zodResolver(schema) as unknown as Resolver<FormValues>,
		defaultValues: defaultValues as DefaultValues<FormValues>,
		values: formValuesFromSearchParams,
		mode: 'onChange'
	})

	const handleSubmit = form.handleSubmit((data) => {
		onSubmit(data)
		form.reset(data)
		onClose()
	})

	const handleReset = () => {
		form.reset(defaultValues, { keepDirty: false })
		onReset()
		onClose()
	}

	return (
		<FormProvider {...form}>
			<form
				className='flex h-full min-h-0 flex-col'
				onSubmit={handleSubmit}
			>
				<FiltersFormHeader />
				<ScrollArea className='min-h-0 flex-1'>
					<FiltersFormBody
						availableFilters={availableFilters}
						defaultValues={defaultValues}
						filterToBadge={filterToBadge}
					/>
				</ScrollArea>
				<FiltersFormFooter
					filterFields={filterFields}
					onReset={handleReset}
				/>
			</form>
		</FormProvider>
	)
}

export { FiltersForm }
export type { FiltersFormProps }
