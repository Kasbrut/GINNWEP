import { useTranslation } from '@repo/i18n'
import { ChevronDown, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '#ui/button'
import { ButtonGroup } from '#ui/button-group'
import { Command, CommandGroup, CommandItem, CommandList } from '#ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '#ui/popover'

/**
 * Complete single-value inline filter with chip trigger and option list.
 */
export function InlineFilterSelect<Value extends string>(props: {
	label: React.ReactNode
	value?: Value
	options: Array<{
		label: string
		value: Value
	}>
	onValueChange: (value?: Value) => void
}) {
	const translation = useTranslation()
	const [open, setOpen] = useState(false)
	const selectedLabel = props.options.find(
		(option) => option.value === props.value
	)?.label

	const handleClear = (event: React.MouseEvent<HTMLButtonElement>) => {
		event.preventDefault()
		event.stopPropagation()
		props.onValueChange(undefined)
	}

	return (
		<Popover onOpenChange={setOpen} open={open}>
			<ButtonGroup className='min-w-0 shrink-0'>
				<PopoverTrigger
					render={
						<Button
							className='min-w-0'
							type='button'
							variant='outline'
						/>
					}
				>
					<span className='min-w-0 truncate'>
						{selectedLabel ? (
							<>
								<span>{props.label}</span>
								<span aria-hidden='true'>: </span>
								<span>{selectedLabel}</span>
							</>
						) : (
							props.label
						)}
					</span>
					<ChevronDown data-icon='inline-end' />
				</PopoverTrigger>
				{selectedLabel && (
					<Button
						aria-label={translation.t(
							'shared:inline_filters.clear'
						)}
						onClick={handleClear}
						size='icon'
						type='button'
						variant='outline'
					>
						<X />
					</Button>
				)}
			</ButtonGroup>
			<PopoverContent align='start' className='w-52 p-0'>
				<Command defaultValue={props.value ?? ''}>
					<CommandList>
						<CommandGroup className='p-0'>
							{props.options.map((option) => (
								<CommandItem
									data-checked={props.value === option.value}
									key={option.value}
									onSelect={() => {
										props.onValueChange(option.value)
										setOpen(false)
									}}
									value={option.value}
								>
									{option.label}
								</CommandItem>
							))}
						</CommandGroup>
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	)
}

/**
 * Complete multi-value inline filter with chip trigger and toggle list.
 * The popover stays open while toggling so several values can be picked at once.
 */
export function InlineFilterMultiSelect<Value extends string>(props: {
	label: React.ReactNode
	value: Value[]
	options: Array<{
		label: string
		value: Value
	}>
	onValueChange: (value: Value[]) => void
}) {
	const translation = useTranslation()
	const [open, setOpen] = useState(false)
	const count = props.value.length

	const toggle = (value: Value) =>
		props.onValueChange(
			props.value.includes(value)
				? props.value.filter((current) => current !== value)
				: [...props.value, value]
		)

	const handleClear = (event: React.MouseEvent<HTMLButtonElement>) => {
		event.preventDefault()
		event.stopPropagation()
		props.onValueChange([])
	}

	return (
		<Popover onOpenChange={setOpen} open={open}>
			<ButtonGroup className='min-w-0 shrink-0'>
				<PopoverTrigger
					render={
						<Button
							className='min-w-0'
							type='button'
							variant='outline'
						/>
					}
				>
					<span className='min-w-0 truncate'>
						{count > 0 ? (
							<>
								<span>{props.label}</span>
								<span aria-hidden='true'>: </span>
								<span>
									{translation.t(
										'shared:async_pickers.selected_count',
										{ count }
									)}
								</span>
							</>
						) : (
							props.label
						)}
					</span>
					<ChevronDown data-icon='inline-end' />
				</PopoverTrigger>
				{count > 0 && (
					<Button
						aria-label={translation.t(
							'shared:inline_filters.clear'
						)}
						onClick={handleClear}
						size='icon'
						type='button'
						variant='outline'
					>
						<X />
					</Button>
				)}
			</ButtonGroup>
			<PopoverContent align='start' className='w-52 p-0'>
				<Command>
					<CommandList>
						<CommandGroup className='p-0'>
							{props.options.map((option) => (
								<CommandItem
									data-checked={props.value.includes(
										option.value
									)}
									key={option.value}
									onSelect={() => toggle(option.value)}
									value={option.value}
								>
									{option.label}
								</CommandItem>
							))}
						</CommandGroup>
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	)
}
