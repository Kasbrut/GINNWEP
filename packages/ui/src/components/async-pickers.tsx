import { useTranslation } from '@repo/i18n'
import type {
	InfiniteData,
	UseInfiniteQueryResult
} from '@tanstack/react-query'
import { XIcon } from 'lucide-react'
import {
	createContext,
	type Ref,
	useContext,
	useEffect,
	useRef,
	useState
} from 'react'
import { InfiniteVirtualList } from '#components/infinite-virtual-list'
import { cn } from '#lib/utils'
import { Badge } from '#ui/badge'
import { Button } from '#ui/button'
import {
	Combobox,
	ComboboxChip,
	ComboboxChips,
	ComboboxChipsInput,
	ComboboxClear,
	ComboboxContent,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
	ComboboxTrigger,
	ComboboxValue,
	useComboboxAnchor
} from '#ui/combobox'
import { InputGroup, InputGroupAddon } from '#ui/input-group'
import { Skeleton } from '#ui/skeleton'

export interface AsyncPickerSource<T> {
	query: UseInfiniteQueryResult<InfiniteData<T[]>>
	getKey: (item: T) => string
	getLabel: (item: T) => string
	onSearchChange: (search: string) => void
	onOpenChange?: (open: boolean) => void
	placeholder?: string
	empty?: React.ReactNode
	renderOption?: (item: T) => React.ReactNode
	itemDisabled?: (item: T) => boolean
}

interface AsyncPickerControlProps {
	id?: string
	name?: string
	disabled?: boolean
	required?: boolean
	'aria-invalid'?: boolean
	'aria-describedby'?: string
}

interface AsyncPickerSingleRootProps<T> extends AsyncPickerControlProps {
	source: AsyncPickerSource<T>
	value: T | null
	onValueChange: (value: T | null) => void
	children: React.ReactNode
	searchInputValue?: boolean
}

interface AsyncPickerMultiRootProps<T> extends AsyncPickerControlProps {
	source: AsyncPickerSource<T>
	value: T[]
	onValueChange: (value: T[]) => void
	children: React.ReactNode
	searchInputValue?: boolean
	maxSelected?: number
}

type AsyncPickerRootProps<T> =
	| (AsyncPickerSingleRootProps<T> & { multiple?: false })
	| (AsyncPickerMultiRootProps<T> & { multiple: true })

const AsyncPickerContext = createContext<{
	results: React.ReactNode
} | null>(null)

export function AsyncPickerRoot<T>(props: AsyncPickerRootProps<T>) {
	const [search, setSearch] = useState('')
	const lastEmittedSearch = useRef('')
	const [pinnedItems, setPinnedItems] = useState<T[]>([])
	const fetchedItems = props.source.query.data?.pages.flat() ?? []
	let selectedItems: T[]

	if (props.multiple) {
		selectedItems = search === '' ? pinnedItems : []
	} else {
		selectedItems = [props.value].filter((item): item is T => item !== null)
	}

	const selectedKeys = new Set(selectedItems.map(props.source.getKey))
	const items = [
		...selectedItems,
		...fetchedItems.filter(
			(item) => !selectedKeys.has(props.source.getKey(item))
		)
	]

	const valueKeys = new Set(
		(props.multiple ? props.value : []).map(props.source.getKey)
	)
	const maxReached = Boolean(
		props.multiple &&
			props.maxSelected !== undefined &&
			props.value.length >= props.maxSelected
	)

	const isItemDisabled = (item: T) => {
		if (props.source.itemDisabled?.(item)) {
			return true
		}
		return maxReached && !valueKeys.has(props.source.getKey(item))
	}

	useEffect(() => {
		if (search === lastEmittedSearch.current) {
			return
		}

		const timeout = setTimeout(() => {
			props.source.onSearchChange(search)
			lastEmittedSearch.current = search
		}, 250)

		return () => clearTimeout(timeout)
	}, [props.source.onSearchChange, search])

	const resetSearch = () => {
		setSearch('')

		if (lastEmittedSearch.current !== '') {
			props.source.onSearchChange('')
		}

		lastEmittedSearch.current = ''
	}

	const handleValueChange = (value: T | T[] | null) => {
		if (props.multiple) {
			props.onValueChange(Array.isArray(value) ? value : [])
			return
		}

		props.onValueChange(Array.isArray(value) ? null : value)
	}

	return (
		<AsyncPickerContext.Provider
			value={{
				results: (
					<AsyncPickerResults
						empty={props.source.empty}
						getKey={props.source.getKey}
						getLabel={props.source.getLabel}
						isItemDisabled={isItemDisabled}
						items={items}
						query={props.source.query}
						renderOption={props.source.renderOption}
					/>
				)
			}}
		>
			<Combobox
				disabled={props.disabled}
				filter={null}
				id={props.id}
				inputValue={props.searchInputValue ? search : undefined}
				isItemEqualToValue={(a, b) =>
					props.source.getKey(a) === props.source.getKey(b)
				}
				items={items}
				itemToStringLabel={props.source.getLabel}
				itemToStringValue={props.source.getKey}
				multiple={props.multiple}
				name={props.name}
				onInputValueChange={setSearch}
				onOpenChange={(open) => {
					props.source.onOpenChange?.(open)
					if (props.multiple) {
						setPinnedItems(open ? props.value : [])
					}
					if (!open) {
						resetSearch()
					}
				}}
				onValueChange={handleValueChange}
				required={props.required}
				value={props.value}
				virtualized
			>
				{props.children}
			</Combobox>
		</AsyncPickerContext.Provider>
	)
}

export function AsyncPickerList() {
	const context = useContext(AsyncPickerContext)

	if (!context) {
		throw new Error('AsyncPicker components must be used within Root')
	}

	return context.results
}

export function AsyncSelect<T>(
	props: AsyncPickerControlProps & {
		source: AsyncPickerSource<T>
		value: T | null
		onValueChange: (value: T | null) => void
		ref?: Ref<HTMLButtonElement>
	}
) {
	const anchor = useComboboxAnchor()

	return (
		<AsyncPickerRoot
			disabled={props.disabled}
			id={props.id}
			name={props.name}
			onValueChange={props.onValueChange}
			required={props.required}
			searchInputValue
			source={props.source}
			value={props.value}
		>
			<InputGroup ref={anchor}>
				<ComboboxTrigger
					aria-describedby={props['aria-describedby']}
					aria-invalid={props['aria-invalid']}
					className={cn(
						'min-w-0 flex-1 justify-between',
						props.value !== null && '[&>svg]:hidden'
					)}
					disabled={props.disabled}
					ref={props.ref}
					render={<Button variant='ghost' />}
					tabIndex={-1}
				>
					<ComboboxValue>
						{(value: T | null) => {
							if (value) {
								return props.source.getLabel(value)
							}

							return (
								<span className='text-muted-foreground'>
									{props.source.placeholder}
								</span>
							)
						}}
					</ComboboxValue>
				</ComboboxTrigger>
				{props.value !== null && (
					<InputGroupAddon align='inline-end'>
						<ComboboxClear />
					</InputGroupAddon>
				)}
			</InputGroup>
			<ComboboxContent
				anchor={anchor}
				className='min-w-(--anchor-width)'
				finalFocus={false}
			>
				<ComboboxInput
					placeholder={props.source.placeholder}
					showTrigger={false}
				/>
				<AsyncPickerList />
			</ComboboxContent>
		</AsyncPickerRoot>
	)
}

export function AsyncCombobox<T>(
	props: AsyncPickerControlProps & {
		source: AsyncPickerSource<T>
		value: T | null
		onValueChange: (value: T | null) => void
		ref?: Ref<HTMLInputElement>
	}
) {
	const anchor = useComboboxAnchor()

	return (
		<AsyncPickerRoot
			disabled={props.disabled}
			id={props.id}
			name={props.name}
			onValueChange={props.onValueChange}
			required={props.required}
			source={props.source}
			value={props.value}
		>
			<div ref={anchor}>
				<ComboboxInput
					aria-describedby={props['aria-describedby']}
					aria-invalid={props['aria-invalid']}
					className='w-full'
					disabled={props.disabled}
					placeholder={props.source.placeholder}
					ref={props.ref}
					showClear
				/>
			</div>
			<ComboboxContent anchor={anchor}>
				<AsyncPickerList />
			</ComboboxContent>
		</AsyncPickerRoot>
	)
}

export function AsyncMultiSelect<T>(
	props: AsyncPickerControlProps & {
		source: AsyncPickerSource<T>
		value: T[]
		onValueChange: (value: T[]) => void
		maxSelected?: number
		ref?: Ref<HTMLInputElement>
	}
) {
	const anchor = useComboboxAnchor()
	const translation = useTranslation()

	return (
		<AsyncPickerRoot<T>
			disabled={props.disabled}
			id={props.id}
			maxSelected={props.maxSelected}
			multiple
			name={props.name}
			onValueChange={props.onValueChange}
			required={props.required}
			searchInputValue
			source={props.source}
			value={props.value}
		>
			<ComboboxTrigger
				aria-describedby={props['aria-describedby']}
				aria-invalid={props['aria-invalid']}
				className={cn(
					'cursor-default flex-nowrap overflow-hidden',
					props.value.length > 0 && '[&>svg]:hidden'
				)}
				disabled={props.disabled}
				render={<ComboboxChips ref={anchor} />}
			>
				<div className='flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden'>
					{props.value.map((value) => (
						<ComboboxChip
							className='max-w-40 shrink-0'
							key={props.source.getKey(value)}
							showRemove={false}
						>
							<span className='min-w-0 truncate'>
								{props.source.getLabel(value)}
							</span>
							<Button
								className='opacity-50 hover:opacity-100'
								disabled={props.disabled}
								onClick={() => {
									props.onValueChange(
										props.value.filter(
											(item) =>
												props.source.getKey(item) !==
												props.source.getKey(value)
										)
									)
								}}
								onMouseDown={(event) => event.stopPropagation()}
								size='icon-xs'
								variant='ghost'
							>
								<XIcon />
							</Button>
						</ComboboxChip>
					))}
					<ComboboxChipsInput
						className='min-w-8 flex-1 cursor-default'
						disabled={props.disabled}
						placeholder={
							props.value.length === 0
								? props.source.placeholder
								: undefined
						}
						ref={props.ref}
					/>
				</div>
				{props.value.length > 0 && (
					<Badge variant='outline'>
						{translation.t('shared:async_pickers.selected_count', {
							count: props.value.length
						})}
					</Badge>
				)}
				{props.value.length > 0 && (
					<ComboboxClear
						onMouseDown={(event) => event.stopPropagation()}
					/>
				)}
			</ComboboxTrigger>
			<ComboboxContent
				anchor={anchor}
				className='min-w-(--anchor-width)'
				finalFocus={false}
			>
				<ComboboxInput
					placeholder={props.source.placeholder}
					showTrigger={false}
				/>
				<AsyncPickerList />
			</ComboboxContent>
		</AsyncPickerRoot>
	)
}

function PickerSkeletons() {
	return (
		<div className='flex flex-col gap-1'>
			<Skeleton className='h-9' />
			<Skeleton className='h-9' />
			<Skeleton className='h-9' />
		</div>
	)
}

function AsyncPickerResults<T>(props: {
	query: UseInfiniteQueryResult<InfiniteData<T[]>>
	items: T[]
	getKey: (item: T) => string
	getLabel: (item: T) => string
	empty?: React.ReactNode
	renderOption?: (item: T) => React.ReactNode
	isItemDisabled: (item: T) => boolean
}) {
	const translation = useTranslation()

	return (
		<ComboboxList className='box-content block max-h-none overflow-hidden'>
			<InfiniteVirtualList
				className='h-[min(var(--virtual-list-size),--spacing(72))]'
				empty={
					<div className='flex h-9 items-center justify-center text-muted-foreground text-sm'>
						{props.empty ??
							translation.t('shared:async_pickers.empty')}
					</div>
				}
				error={
					<div className='flex h-9 items-center justify-center text-destructive text-sm'>
						{translation.t('shared:async_pickers.error')}
					</div>
				}
				estimateSize={() => 36}
				getItemKey={(item) => props.getKey(item)}
				items={props.items}
				query={props.query}
				skeleton={<PickerSkeletons />}
			>
				{(item, index) => (
					<ComboboxItem
						disabled={props.isItemDisabled(item)}
						index={index}
						value={item}
					>
						{props.renderOption?.(item) ?? props.getLabel(item)}
					</ComboboxItem>
				)}
			</InfiniteVirtualList>
		</ComboboxList>
	)
}
