import { useTranslation } from '@repo/i18n'
import { X } from 'lucide-react'
import type { AsyncPickerSource } from '#components/async-pickers'
import { AsyncPickerList, AsyncPickerRoot } from '#components/async-pickers'
import { Button } from '#ui/button'
import { ButtonGroup } from '#ui/button-group'
import {
	ComboboxContent,
	ComboboxInput,
	ComboboxTrigger,
	useComboboxAnchor
} from '#ui/combobox'

function InlineAsyncFilterTrigger(props: {
	applied: boolean
	label: React.ReactNode
	value?: React.ReactNode
	onClear: () => void
}) {
	const translation = useTranslation()

	const handleClear = (event: React.MouseEvent<HTMLButtonElement>) => {
		event.preventDefault()
		event.stopPropagation()
		props.onClear()
	}

	return (
		<ButtonGroup className='min-w-0 shrink-0'>
			<ComboboxTrigger
				className='min-w-0'
				render={<Button type='button' variant='outline' />}
			>
				<span className='min-w-0 truncate'>
					{props.applied ? (
						<>
							<span>{props.label}</span>
							<span aria-hidden='true'>: </span>
							<span>{props.value}</span>
						</>
					) : (
						props.label
					)}
				</span>
			</ComboboxTrigger>
			{props.applied && (
				<Button
					aria-label={translation.t('shared:inline_filters.clear')}
					onClick={handleClear}
					size='icon'
					type='button'
					variant='outline'
				>
					<X />
				</Button>
			)}
		</ButtonGroup>
	)
}

/**
 * Async single-value filter powered by the shared async picker primitives.
 * The combobox owns its popup so focus, highlighting, and positioning stay
 * aligned with the form pickers.
 */
export function InlineFilterAsyncSelect<T>(props: {
	label: React.ReactNode
	source: AsyncPickerSource<T>
	value: T | null
	onValueChange: (value: T | null) => void
}) {
	const anchor = useComboboxAnchor()

	return (
		<AsyncPickerRoot
			onValueChange={props.onValueChange}
			searchInputValue
			source={props.source}
			value={props.value}
		>
			<div ref={anchor}>
				<InlineAsyncFilterTrigger
					applied={props.value !== null}
					label={props.label}
					onClear={() => props.onValueChange(null)}
					value={
						props.value
							? props.source.getLabel(props.value)
							: undefined
					}
				/>
			</div>
			<ComboboxContent anchor={anchor} className='w-72'>
				<ComboboxInput
					placeholder={props.source.placeholder}
					showTrigger={false}
				/>
				<AsyncPickerList />
			</ComboboxContent>
		</AsyncPickerRoot>
	)
}

/**
 * Async multi-value filter powered by the shared async picker primitives.
 */
export function InlineFilterAsyncMultiSelect<T>(props: {
	label: React.ReactNode
	source: AsyncPickerSource<T>
	value: T[]
	onValueChange: (value: T[]) => void
}) {
	const translation = useTranslation()
	const anchor = useComboboxAnchor()

	return (
		<AsyncPickerRoot<T>
			multiple
			onValueChange={props.onValueChange}
			searchInputValue
			source={props.source}
			value={props.value}
		>
			<div ref={anchor}>
				<InlineAsyncFilterTrigger
					applied={props.value.length > 0}
					label={props.label}
					onClear={() => props.onValueChange([])}
					value={
						props.value.length
							? translation.t(
									'shared:async_pickers.selected_count',
									{
										count: props.value.length
									}
								)
							: undefined
					}
				/>
			</div>
			<ComboboxContent anchor={anchor} className='w-80'>
				<ComboboxInput
					placeholder={props.source.placeholder}
					showTrigger={false}
				/>
				<AsyncPickerList />
			</ComboboxContent>
		</AsyncPickerRoot>
	)
}
