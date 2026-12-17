import {
	closestCenter,
	DndContext,
	type DragEndEvent,
	KeyboardSensor,
	PointerSensor,
	useSensor,
	useSensors
} from '@dnd-kit/core'
import {
	restrictToParentElement,
	restrictToVerticalAxis
} from '@dnd-kit/modifiers'
import {
	arrayMove,
	SortableContext,
	sortableKeyboardCoordinates,
	useSortable,
	verticalListSortingStrategy
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useTranslation } from '@repo/i18n'
import {
	ArrowLeftToLine,
	ArrowRightToLine,
	Columns3,
	GripVertical,
	Lock,
	Pin,
	PinOff
} from 'lucide-react'
import { useState } from 'react'
import { cn } from '#lib/utils'
import { Button } from '#ui/button'
import { Checkbox } from '#ui/checkbox'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger
} from '#ui/dropdown-menu'
import { Input } from '#ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '#ui/popover'
import { ScrollArea } from '#ui/scroll-area'
import { Separator } from '#ui/separator'
import {
	type DataTableColumn,
	type DataTableColumnStateConfig,
	getColumnLabel,
	makeInitialColumnState
} from './types'

type PinSide = 'left' | 'right' | 'none'

const NO_LAYOUT_ANIMATION = () => false

export function DataTableColumnSettings<TData>(props: {
	columns: DataTableColumn<TData>[]
	columnsState: DataTableColumnStateConfig
	className?: string
	/** Controls the popover. Omit both to keep the default uncontrolled behavior. */
	open?: boolean
	onOpenChange?: (open: boolean) => void
}) {
	const { t } = useTranslation()
	const [search, setSearch] = useState('')

	const manageableColumns = props.columns.filter(
		(column) => column.manageable !== false
	)
	const excludedIds = props.columns
		.filter((column) => column.manageable === false)
		.map((column) => column.id)
	const columnsById = new Map(
		manageableColumns.map((column) => [column.id, column])
	)
	const leftPinnedIds = new Set(props.columnsState.value.pinning.left ?? [])
	const rightPinnedIds = new Set(props.columnsState.value.pinning.right ?? [])
	const leftColumns = (props.columnsState.value.pinning.left ?? []).flatMap(
		(id) => columnsById.get(id) ?? []
	)
	const rightColumns = (props.columnsState.value.pinning.right ?? []).flatMap(
		(id) => columnsById.get(id) ?? []
	)
	const orderIndex = new Map(
		props.columnsState.value.order.map((id, index) => [id, index])
	)
	const centerColumns = manageableColumns
		.filter(
			(column) =>
				!(leftPinnedIds.has(column.id) || rightPinnedIds.has(column.id))
		)
		.sort((a, b) => {
			const aOrder = orderIndex.get(a.id)
			const bOrder = orderIndex.get(b.id)
			if (aOrder !== undefined && bOrder !== undefined) {
				return aOrder - bOrder
			}
			if (aOrder !== undefined) {
				return -1
			}
			if (bOrder !== undefined) {
				return 1
			}
			return manageableColumns.indexOf(a) - manageableColumns.indexOf(b)
		})

	const searchNeedle = search.trim().toLowerCase()
	const isReorderDisabled = searchNeedle !== ''
	const matchesSearch = (column: DataTableColumn<TData>) =>
		searchNeedle === '' ||
		getColumnLabel(column).toLowerCase().includes(searchNeedle)
	const leftVisible = leftColumns.filter(matchesSearch)
	const centerVisible = centerColumns.filter(matchesSearch)
	const rightVisible = rightColumns.filter(matchesSearch)
	const hasResults =
		leftVisible.length + centerVisible.length + rightVisible.length > 0
	const showLeftDivider =
		leftVisible.length > 0 &&
		(centerVisible.length > 0 || rightVisible.length > 0)
	const showRightDivider =
		rightVisible.length > 0 &&
		(leftVisible.length > 0 || centerVisible.length > 0)

	const sensors = useSensors(
		useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
		useSensor(KeyboardSensor, {
			coordinateGetter: sortableKeyboardCoordinates
		})
	)

	const isColumnVisible = (id: string) =>
		props.columnsState.value.visibility[id] !== false

	const handleDragEnd = (event: DragEndEvent) => {
		const { active, over } = event
		if (isReorderDisabled || !over || active.id === over.id) {
			return
		}
		const centerIds = centerColumns.map((column) => column.id)
		const oldIndex = centerIds.indexOf(String(active.id))
		const newIndex = centerIds.indexOf(String(over.id))
		if (oldIndex === -1 || newIndex === -1) {
			return
		}
		const movedCenter = arrayMove(centerIds, oldIndex, newIndex)
		props.columnsState.onChange((prev) => ({
			...prev,
			order: [
				...leftColumns.map((column) => column.id),
				...movedCenter,
				...rightColumns.map((column) => column.id),
				...excludedIds
			]
		}))
	}

	const setColumnVisible = (id: string, visible: boolean) => {
		props.columnsState.onChange((prev) => ({
			...prev,
			visibility: { ...prev.visibility, [id]: visible }
		}))
	}

	const setColumnPin = (id: string, pin: PinSide) => {
		props.columnsState.onChange((prev) => {
			const left = (prev.pinning.left ?? []).filter((x) => x !== id)
			const right = (prev.pinning.right ?? []).filter((x) => x !== id)
			if (pin === 'left') {
				left.push(id)
			}
			if (pin === 'right') {
				right.push(id)
			}
			return { ...prev, pinning: { left, right } }
		})
	}

	const showAllColumns = () => {
		props.columnsState.onChange((prev) => ({ ...prev, visibility: {} }))
	}

	const resetColumns = () => {
		setSearch('')
		props.columnsState.onChange(() => makeInitialColumnState(props.columns))
	}

	return (
		<Popover onOpenChange={props.onOpenChange} open={props.open}>
			<PopoverTrigger
				render={
					<Button
						className={props.className}
						size='sm'
						variant='outline'
					>
						<Columns3 data-icon='inline-start' />
						{t('shared:data_table.column_settings.trigger')}
					</Button>
				}
			/>
			<PopoverContent align='end' className='w-80 gap-0 p-0'>
				<div className='p-2'>
					<Input
						onChange={(e) => setSearch(e.target.value)}
						placeholder={t(
							'shared:data_table.column_settings.search_placeholder'
						)}
						value={search}
					/>
				</div>
				<Separator />
				<ScrollArea className='h-72'>
					{hasResults ? (
						<div className='flex flex-col p-1'>
							{leftVisible.length > 0 && (
								<ul className='flex flex-col'>
									{leftVisible.map((column) => (
										<StaticColumnRow
											column={column}
											isVisible={isColumnVisible(
												column.id
											)}
											key={column.id}
											onPinChange={(next) =>
												setColumnPin(column.id, next)
											}
											onVisibilityChange={(visible) =>
												setColumnVisible(
													column.id,
													visible
												)
											}
											pin='left'
										/>
									))}
								</ul>
							)}
							{showLeftDivider && (
								<div
									aria-hidden='true'
									className='my-1 h-px bg-border'
								/>
							)}
							{centerVisible.length > 0 && (
								<DndContext
									collisionDetection={closestCenter}
									modifiers={[
										restrictToVerticalAxis,
										restrictToParentElement
									]}
									onDragEnd={handleDragEnd}
									sensors={sensors}
								>
									<SortableContext
										items={centerVisible.map(
											(column) => column.id
										)}
										strategy={verticalListSortingStrategy}
									>
										<ul className='flex flex-col'>
											{centerVisible.map((column) => (
												<SortableColumnRow
													column={column}
													disableDrag={
														isReorderDisabled
													}
													isVisible={isColumnVisible(
														column.id
													)}
													key={column.id}
													onPinChange={(next) =>
														setColumnPin(
															column.id,
															next
														)
													}
													onVisibilityChange={(
														visible
													) =>
														setColumnVisible(
															column.id,
															visible
														)
													}
												/>
											))}
										</ul>
									</SortableContext>
								</DndContext>
							)}
							{showRightDivider && (
								<div
									aria-hidden='true'
									className='my-1 h-px bg-border'
								/>
							)}
							{rightVisible.length > 0 && (
								<ul className='flex flex-col'>
									{rightVisible.map((column) => (
										<StaticColumnRow
											column={column}
											isVisible={isColumnVisible(
												column.id
											)}
											key={column.id}
											onPinChange={(next) =>
												setColumnPin(column.id, next)
											}
											onVisibilityChange={(visible) =>
												setColumnVisible(
													column.id,
													visible
												)
											}
											pin='right'
										/>
									))}
								</ul>
							)}
						</div>
					) : (
						<p className='py-6 text-center text-muted-foreground text-sm'>
							{t('shared:data_table.column_settings.no_results')}
						</p>
					)}
				</ScrollArea>
				<Separator />
				<div className='flex items-center justify-between p-2'>
					<Button onClick={showAllColumns} size='sm' variant='ghost'>
						{t('shared:data_table.column_settings.show_all')}
					</Button>
					<Button onClick={resetColumns} size='sm' variant='ghost'>
						{t('shared:data_table.column_settings.reset')}
					</Button>
				</div>
			</PopoverContent>
		</Popover>
	)
}

function toPinSide(value: string) {
	if (value === 'left') {
		return 'left' as const
	}
	if (value === 'right') {
		return 'right' as const
	}
	return 'none' as const
}

function ColumnRowControls<TData>(props: {
	column: DataTableColumn<TData>
	isVisible: boolean
	pin: PinSide
	onPinChange: (pin: PinSide) => void
	onVisibilityChange: (visible: boolean) => void
}) {
	const { t } = useTranslation()
	const [pinMenuOpen, setPinMenuOpen] = useState(false)
	const label = getColumnLabel(props.column)
	const isPinned = props.pin !== 'none'

	return (
		<>
			<Checkbox
				aria-label={t(
					'shared:data_table.column_settings.toggle_visibility',
					{ column: label }
				)}
				checked={props.isVisible}
				disabled={props.column.hideable === false}
				onCheckedChange={(checked) =>
					props.onVisibilityChange(checked === true)
				}
			/>
			<span className='min-w-0 flex-1 truncate text-sm'>{label}</span>
			<DropdownMenu onOpenChange={setPinMenuOpen} open={pinMenuOpen}>
				<DropdownMenuTrigger
					render={
						<Button
							aria-label={t(
								'shared:data_table.column_settings.pin_column',
								{ column: label }
							)}
							className={cn(
								isPinned
									? 'text-primary'
									: 'text-muted-foreground'
							)}
							size='icon-xs'
							type='button'
							variant='ghost'
						>
							{isPinned ? <Pin /> : <PinOff />}
						</Button>
					}
				/>
				<DropdownMenuContent align='end'>
					<DropdownMenuRadioGroup
						onValueChange={(value) => {
							props.onPinChange(toPinSide(value))
							setPinMenuOpen(false)
						}}
						value={props.pin}
					>
						<DropdownMenuRadioItem value='left'>
							<ArrowLeftToLine />
							{t('shared:data_table.column_settings.pin_left')}
						</DropdownMenuRadioItem>
						<DropdownMenuRadioItem value='right'>
							<ArrowRightToLine />
							{t('shared:data_table.column_settings.pin_right')}
						</DropdownMenuRadioItem>
						<DropdownMenuRadioItem value='none'>
							<PinOff />
							{t('shared:data_table.column_settings.unpin')}
						</DropdownMenuRadioItem>
					</DropdownMenuRadioGroup>
				</DropdownMenuContent>
			</DropdownMenu>
		</>
	)
}

function StaticColumnRow<TData>(props: {
	column: DataTableColumn<TData>
	isVisible: boolean
	pin: PinSide
	onPinChange: (pin: PinSide) => void
	onVisibilityChange: (visible: boolean) => void
}) {
	return (
		<li
			className={cn(
				'flex items-center gap-2 rounded-md p-1 hover:bg-accent',
				!props.isVisible && 'text-muted-foreground'
			)}
		>
			<span
				aria-hidden='true'
				className='shrink-0 text-muted-foreground [&_svg]:size-4'
			>
				<Lock />
			</span>
			<ColumnRowControls
				column={props.column}
				isVisible={props.isVisible}
				onPinChange={props.onPinChange}
				onVisibilityChange={props.onVisibilityChange}
				pin={props.pin}
			/>
		</li>
	)
}

function SortableColumnRow<TData>(props: {
	column: DataTableColumn<TData>
	disableDrag: boolean
	isVisible: boolean
	onPinChange: (pin: PinSide) => void
	onVisibilityChange: (visible: boolean) => void
}) {
	const { t } = useTranslation()
	const {
		attributes,
		isDragging,
		listeners,
		setNodeRef,
		transform,
		transition
	} = useSortable({
		animateLayoutChanges: NO_LAYOUT_ANIMATION,
		disabled: props.disableDrag,
		id: props.column.id
	})
	const style = {
		transform: CSS.Translate.toString(transform),
		transition
	}

	return (
		<li
			className={cn(
				'flex items-center gap-2 rounded-md p-1 hover:bg-accent',
				!props.isVisible && 'text-muted-foreground',
				isDragging && 'z-10 bg-accent opacity-80 shadow-sm'
			)}
			ref={setNodeRef}
			style={style}
		>
			<button
				aria-label={t('shared:data_table.column_settings.drag_handle')}
				className={cn(
					'touch-none text-muted-foreground [&_svg]:size-4',
					props.disableDrag
						? 'cursor-not-allowed opacity-40'
						: 'cursor-grab hover:text-foreground'
				)}
				type='button'
				{...attributes}
				{...listeners}
			>
				<GripVertical />
			</button>
			<ColumnRowControls
				column={props.column}
				isVisible={props.isVisible}
				onPinChange={props.onPinChange}
				onVisibilityChange={props.onVisibilityChange}
				pin='none'
			/>
		</li>
	)
}
