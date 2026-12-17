import { zodResolver } from '@hookform/resolvers/zod'
import { assetsCreateAssets } from '@repo/sdk/gen'
import {
	AccordionContent,
	AccordionItem,
	AccordionTrigger
} from '@repo/ui/accordion'
import {
	Attachment,
	AttachmentAction,
	AttachmentActions,
	AttachmentContent,
	AttachmentDescription,
	AttachmentMedia,
	AttachmentTitle
} from '@repo/ui/attachment'
import { Button } from '@repo/ui/button'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@repo/ui/card'
import {
	AsyncCombobox,
	AsyncMultiSelect,
	AsyncSelect
} from '@repo/ui/components/async-pickers'
import { ButtonLink } from '@repo/ui/components/button-link'
import {
	ColorPicker,
	ColorPickerArea,
	ColorPickerClear,
	ColorPickerContent,
	ColorPickerEyeDropper,
	ColorPickerFormatInput,
	ColorPickerPalette,
	ColorPickerTrigger
} from '@repo/ui/components/color-picker'
import { DateInput, withDateInputRange } from '@repo/ui/components/date-input'
import {
	DateRangePicker,
	MultipleDatePicker,
	SingleDatePicker
} from '@repo/ui/components/date-picker'
import { DropZone } from '@repo/ui/components/drop-zone'
import { AvailableFiltersSection } from '@repo/ui/components/filters-sidebar/available-filters-section'
import { FiltersForm } from '@repo/ui/components/filters-sidebar/filters-form'
import { FiltersSidebar } from '@repo/ui/components/filters-sidebar/filters-sidebar'
import { InfiniteVirtualList } from '@repo/ui/components/infinite-virtual-list'
import {
	InlineFilterAsyncMultiSelect,
	InlineFilterAsyncSelect
} from '@repo/ui/components/inline-filters/inline-filter-async-options'
import {
	InlineFilterDateInput,
	InlineFilterDateRange
} from '@repo/ui/components/inline-filters/inline-filter-date'
import { InlineFilterSelect } from '@repo/ui/components/inline-filters/inline-filter-options'
import { InlineFilters } from '@repo/ui/components/inline-filters/inline-filters'
import { InlineFiltersReset } from '@repo/ui/components/inline-filters/inline-filters-reset'
import { InputCurrency } from '@repo/ui/components/input-currency'
import { InputPassword } from '@repo/ui/components/input-password'
import {
	InputPhone,
	isInvalidPhoneInputValue,
	type PhoneInputValue
} from '@repo/ui/components/input-phone'
import { ListInputSearch } from '@repo/ui/components/list-input-search'
import { RichTextEditor } from '@repo/ui/components/rich-text-editor/rich-text-editor'
import type { RichTextValue } from '@repo/ui/components/rich-text-editor/value'
import { VirtualList } from '@repo/ui/components/virtual-list'
import { Field, FieldError, FieldLabel } from '@repo/ui/field'
import { useUpload } from '@repo/ui/hooks/use-upload'
import { Input } from '@repo/ui/input'
import { Progress } from '@repo/ui/progress'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@repo/ui/select'
import { formatBytes } from '@repo/ui/utils'
import { useInfiniteQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { FileIcon, RotateCcw, X } from 'lucide-react'
import { useState } from 'react'
import type { DateRange } from 'react-day-picker'
import { Controller, useForm, useFormContext } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { useTranslation } from '@/lib/i18n'
import { NotificationToggle } from '@/modules/web-push/components/notification-toggle'
import { useWebPushSubscription } from '@/modules/web-push/hooks/use-web-push-subscription'
import {
	exampleInfiniteVirtualListQueryOptions,
	exampleOptionsQueryOptions,
	type FakeOption
} from '@/routes/(private)/-query/query-options'

export const Route = createFileRoute('/(private)/examples/')({
	component: Home
})

function Home() {
	const { t } = useTranslation()

	return (
		<main className='flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4 md:p-6'>
			<header className='flex flex-col gap-2'>
				<h1 className='font-semibold text-2xl tracking-tight'>
					{t('client:examples.title')}
				</h1>
				<p className='text-muted-foreground text-sm'>
					{t('client:examples.description')}
				</p>
			</header>

			<div className='grid grid-cols-1 gap-6 xl:grid-cols-2'>
				<ButtonLinkSection />
				<InputPasswordSection />
				<InputPhoneSection />
				<InputCurrencySection />
				<DateInputSection />
				<DatePickersSection />
				<ColorPickerSection />
				<ListInputSearchSection />
				<InlineFiltersSection />
				<FiltersSidebarSection />
				<AsyncPickersSection />
				<VirtualListSection />
				<InfiniteVirtualListSection />
				<DropZoneSection />
				<RichTextEditorSection />
				<WebPushSection />
			</div>
		</main>
	)
}

function SectionShell(props: {
	title: string
	description: string
	children: React.ReactNode
	wide?: boolean
}) {
	return (
		<Card className={props.wide ? 'xl:col-span-2' : undefined}>
			<CardHeader>
				<CardTitle>{props.title}</CardTitle>
				<CardDescription>{props.description}</CardDescription>
			</CardHeader>
			<CardContent>{props.children}</CardContent>
		</Card>
	)
}

function ButtonLinkSection() {
	const { t } = useTranslation()
	return (
		<SectionShell
			description={t('client:examples.button_link.description')}
			title={t('client:examples.button_link.title')}
		>
			<div className='flex flex-wrap gap-2'>
				<ButtonLink to='/'>Default</ButtonLink>
				<ButtonLink to='/' variant='secondary'>
					Secondary
				</ButtonLink>
				<ButtonLink to='/' variant='outline'>
					Outline
				</ButtonLink>
				<ButtonLink to='/' variant='ghost'>
					Ghost
				</ButtonLink>
				<ButtonLink to='/' variant='destructive'>
					Destructive
				</ButtonLink>
				<ButtonLink disabled to='/'>
					Disabled
				</ButtonLink>
			</div>
		</SectionShell>
	)
}

function InputPasswordSection() {
	const { t } = useTranslation()
	const [value, setValue] = useState('')
	return (
		<SectionShell
			description={t('client:examples.input_password.description')}
			title={t('client:examples.input_password.title')}
		>
			<InputPassword
				onChange={(e) => setValue(e.currentTarget.value)}
				placeholder='********'
				value={value}
			/>
		</SectionShell>
	)
}

function InputPhoneSection() {
	const { t } = useTranslation()
	const [value, setValue] = useState<PhoneInputValue>(null)
	const displayValue = isInvalidPhoneInputValue(value)
		? t('client:examples.invalid_value', { value: value.value })
		: (value ?? '—')
	return (
		<SectionShell
			description={t('client:examples.input_phone.description')}
			title={t('client:examples.input_phone.title')}
		>
			<div className='flex flex-col gap-2'>
				<InputPhone
					name='phone-demo'
					onChange={setValue}
					value={value}
				/>
				<p className='text-muted-foreground text-xs'>
					{t('client:examples.selected_value', {
						value: displayValue
					})}
				</p>
			</div>
		</SectionShell>
	)
}

function InputCurrencySection() {
	const { t } = useTranslation()
	const [value, setValue] = useState({
		amount: '',
		currency: 'EUR',
		minorDigits: 2
	})
	return (
		<SectionShell
			description={t('client:examples.input_currency.description')}
			title={t('client:examples.input_currency.title')}
		>
			<div className='flex flex-col gap-2'>
				<InputCurrency
					name='currency-demo'
					onChange={setValue}
					value={value}
				/>
				<p className='text-muted-foreground text-xs'>
					{t('client:examples.selected_value', {
						value: value.amount
							? `${value.amount} (${value.currency})`
							: '—'
					})}
				</p>
			</div>
		</SectionShell>
	)
}

function DateInputSection() {
	const { t } = useTranslation()
	const minDate = new Date(2026, 0, 1)
	const maxDate = new Date(2026, 11, 31)
	const form = useForm({
		resolver: zodResolver(
			z.object({
				date: withDateInputRange(minDate, maxDate)
			})
		),
		mode: 'onChange'
	})
	const date = form.watch('date')
	const displayValue = date instanceof Date ? date.toLocaleDateString() : '—'
	return (
		<SectionShell
			description={t('client:examples.date_input.description')}
			title={t('client:examples.date_input.title')}
		>
			<Controller
				control={form.control}
				name='date'
				render={({ field, fieldState }) => (
					<Field data-invalid={fieldState.invalid}>
						<DateInput
							aria-invalid={fieldState.invalid}
							disabledDates={[
								{ before: minDate },
								{ after: maxDate }
							]}
							name={field.name}
							onBlur={field.onBlur}
							onChange={field.onChange}
							value={field.value}
						/>
						<FieldError errors={[fieldState.error]} />
					</Field>
				)}
			/>
			<p className='text-muted-foreground text-xs'>
				{t('client:examples.selected_value', {
					value: displayValue
				})}
			</p>
		</SectionShell>
	)
}

function DatePickersSection() {
	const { t } = useTranslation()
	const [single, setSingle] = useState<Date | undefined>()
	const [range, setRange] = useState<DateRange | undefined>()
	const [multi, setMulti] = useState<Date[] | undefined>()

	return (
		<SectionShell
			description={t('client:examples.date_picker.description')}
			title={t('client:examples.date_picker.title')}
			wide
		>
			<div className='flex flex-wrap gap-3'>
				<SingleDatePicker
					setValue={setSingle}
					trigger={
						<Button variant='outline'>
							{single
								? single.toLocaleDateString()
								: 'Single date'}
						</Button>
					}
					value={single}
				/>
				<DateRangePicker
					presets={[
						'last_7_days',
						'this_week',
						'this_month',
						'last_month'
					]}
					setValue={setRange}
					trigger={
						<Button variant='outline'>
							{range?.from && range?.to
								? `${range.from.toLocaleDateString()} → ${range.to.toLocaleDateString()}`
								: 'Date range'}
						</Button>
					}
					value={range}
				/>
				<MultipleDatePicker
					setValue={setMulti}
					trigger={
						<Button variant='outline'>
							{multi?.length
								? `${multi.length} selected`
								: 'Multiple dates'}
						</Button>
					}
					value={multi}
				/>
			</div>
		</SectionShell>
	)
}

const COLOR_PALETTE = [
	'#ef4444',
	'#f97316',
	'#eab308',
	'#22c55e',
	'#0ea5e9',
	'#6366f1',
	'#a855f7',
	'#ec4899'
]

function ColorPickerSection() {
	const { t } = useTranslation()
	const [color, setColor] = useState<string | null>('oklch(0.7 0.2 250)')
	return (
		<SectionShell
			description={t('client:examples.color_picker.description')}
			title={t('client:examples.color_picker.title')}
		>
			<ColorPicker onValueChange={setColor} value={color}>
				<ColorPickerTrigger />
				<ColorPickerContent className='flex flex-col gap-3'>
					<ColorPickerArea />
					<div className='flex items-end gap-2'>
						<ColorPickerFormatInput className='flex-1' />
						<ColorPickerEyeDropper />
						<ColorPickerClear />
					</div>
					<ColorPickerPalette colors={COLOR_PALETTE} />
				</ColorPickerContent>
			</ColorPicker>
		</SectionShell>
	)
}

function ListInputSearchSection() {
	const { t } = useTranslation()
	return (
		<SectionShell
			description={t('client:examples.list_input_search.description')}
			title={t('client:examples.list_input_search.title')}
		>
			<ListInputSearch placeholder='Search…' />
		</SectionShell>
	)
}

type InlineStatus = 'active' | 'paused'

function InlineFiltersSection() {
	const { t } = useTranslation()
	const [status, setStatus] = useState<InlineStatus | undefined>()
	const [date, setDate] = useState<Date | undefined>()
	const [range, setRange] = useState<DateRange | undefined>()
	const [search, setSearch] = useState('')
	const [owner, setOwner] = useState<FakeOption | null>(null)
	const [reviewers, setReviewers] = useState<FakeOption[]>([])
	const query = useInfiniteQuery(exampleOptionsQueryOptions(search))
	const source = {
		query,
		getKey: (item: FakeOption) => item.id,
		getLabel: (item: FakeOption) => item.label,
		onSearchChange: setSearch,
		placeholder: t('client:examples.inline_filters.search_placeholder')
	}

	const hasFilters =
		status !== undefined ||
		date !== undefined ||
		range?.from !== undefined ||
		range?.to !== undefined ||
		owner !== null ||
		reviewers.length > 0

	return (
		<SectionShell
			description={t('client:examples.inline_filters.description')}
			title={t('client:examples.inline_filters.title')}
			wide
		>
			<InlineFilters>
				<InlineFilterSelect
					label={t('client:examples.filters.status')}
					onValueChange={setStatus}
					options={[
						{
							label: t('common:active'),
							value: 'active'
						},
						{
							label: t(
								'client:examples.filters.status_options.paused'
							),
							value: 'paused'
						}
					]}
					value={status}
				/>
				<InlineFilterDateInput
					label={t('client:examples.inline_filters.due_date')}
					onValueChange={setDate}
					value={date}
				/>
				<InlineFilterDateRange
					label={t('client:examples.inline_filters.created')}
					onValueChange={setRange}
					value={range}
				/>
				<InlineFilterAsyncSelect
					label={t('client:examples.filters.owner')}
					onValueChange={setOwner}
					source={source}
					value={owner}
				/>
				<InlineFilterAsyncMultiSelect
					label={t('client:examples.inline_filters.reviewers')}
					onValueChange={setReviewers}
					source={source}
					value={reviewers}
				/>
				{hasFilters ? (
					<InlineFiltersReset
						onReset={() => {
							setStatus(undefined)
							setDate(undefined)
							setRange(undefined)
							setOwner(null)
							setReviewers([])
						}}
					/>
				) : null}
			</InlineFilters>
		</SectionShell>
	)
}

const SHOWCASE_FILTER_STATUS_VALUES = ['active', 'paused'] as const
const SHOWCASE_FILTER_SCHEMA = z.object({
	status: z.enum(SHOWCASE_FILTER_STATUS_VALUES).nullable(),
	owner: z.string().trim()
})
type ShowcaseFilterValues = z.infer<typeof SHOWCASE_FILTER_SCHEMA>

const SHOWCASE_FILTER_DEFAULTS: ShowcaseFilterValues = {
	status: null,
	owner: ''
}
const SHOWCASE_FILTER_FIELDS: Array<keyof ShowcaseFilterValues & string> = [
	'status',
	'owner'
]

function activeFilterCount(filters: ShowcaseFilterValues) {
	return Number(filters.status !== null) + Number(filters.owner.length > 0)
}

function FiltersSidebarSection() {
	const { t } = useTranslation()
	const [filters, setFilters] = useState<ShowcaseFilterValues>(
		SHOWCASE_FILTER_DEFAULTS
	)
	const filterToBadge = {
		status: (value: ShowcaseFilterValues['status']) =>
			value
				? {
						key: 'status',
						label:
							value === 'active'
								? t('common:active')
								: t(
										'client:examples.filters.status_options.paused'
									)
					}
				: null,
		owner: (value: ShowcaseFilterValues['owner']) =>
			value
				? {
						key: 'owner',
						label: t('client:examples.filters.owner_badge', {
							value
						})
					}
				: null
	}

	return (
		<SectionShell
			description={t('client:examples.filters_sidebar.description')}
			title={t('client:examples.filters_sidebar.title')}
		>
			<FiltersSidebar count={activeFilterCount(filters)}>
				{({ onClose }) => (
					<FiltersForm
						availableFilters={<ShowcaseFilterFields />}
						defaultValues={SHOWCASE_FILTER_DEFAULTS}
						filterFields={SHOWCASE_FILTER_FIELDS}
						filterToBadge={filterToBadge}
						formValuesFromSearchParams={filters}
						onClose={onClose}
						onReset={() => setFilters(SHOWCASE_FILTER_DEFAULTS)}
						onSubmit={setFilters}
						schema={SHOWCASE_FILTER_SCHEMA}
					/>
				)}
			</FiltersSidebar>
		</SectionShell>
	)
}

function ShowcaseFilterFields() {
	const { t } = useTranslation()
	const form = useFormContext<ShowcaseFilterValues>()

	return (
		<AvailableFiltersSection defaultValues={SHOWCASE_FILTER_FIELDS}>
			<AccordionItem value='status'>
				<AccordionTrigger>
					{t('client:examples.filters.status')}
				</AccordionTrigger>
				<AccordionContent>
					<Controller
						control={form.control}
						name='status'
						render={({ field }) => (
							<Field>
								<FieldLabel htmlFor='showcase-filter-status'>
									{t('client:examples.filters.status')}
								</FieldLabel>
								<Select
									onValueChange={(value) => {
										field.onChange(
											value === 'active' ||
												value === 'paused'
												? value
												: null
										)
									}}
									value={field.value ?? 'all'}
								>
									<SelectTrigger id='showcase-filter-status'>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value='all'>
											{t('client:examples.filters.all')}
										</SelectItem>
										<SelectItem value='active'>
											{t('common:active')}
										</SelectItem>
										<SelectItem value='paused'>
											{t(
												'client:examples.filters.status_options.paused'
											)}
										</SelectItem>
									</SelectContent>
								</Select>
							</Field>
						)}
					/>
				</AccordionContent>
			</AccordionItem>
			<AccordionItem value='owner'>
				<AccordionTrigger>
					{t('client:examples.filters.owner')}
				</AccordionTrigger>
				<AccordionContent>
					<Controller
						control={form.control}
						name='owner'
						render={({ field }) => (
							<Field>
								<FieldLabel htmlFor='showcase-filter-owner'>
									{t('client:examples.filters.owner')}
								</FieldLabel>
								<Input
									{...field}
									id='showcase-filter-owner'
									placeholder={t(
										'client:examples.filters.owner_placeholder'
									)}
								/>
							</Field>
						)}
					/>
				</AccordionContent>
			</AccordionItem>
		</AvailableFiltersSection>
	)
}

function AsyncPickersSection() {
	const { t } = useTranslation()
	const [search, setSearch] = useState('')
	const [single, setSingle] = useState<FakeOption | null>(null)
	const [combo, setCombo] = useState<FakeOption | null>(null)
	const [multi, setMulti] = useState<FakeOption[]>([])
	const query = useInfiniteQuery(exampleOptionsQueryOptions(search))

	return (
		<SectionShell
			description={t('client:examples.async_pickers.description')}
			title={t('client:examples.async_pickers.title')}
			wide
		>
			<div className='grid grid-cols-1 gap-3 md:grid-cols-3'>
				<AsyncSelect
					onValueChange={setSingle}
					source={{
						query,
						getKey: (item) => item.id,
						getLabel: (item) => item.label,
						itemDisabled: (item) =>
							Number(item.id.split('-')[1]) % 5 === 0,
						onSearchChange: setSearch,
						placeholder: 'AsyncSelect'
					}}
					value={single}
				/>
				<AsyncCombobox
					onValueChange={setCombo}
					source={{
						query,
						getKey: (item) => item.id,
						getLabel: (item) => item.label,
						onSearchChange: setSearch,
						placeholder: 'AsyncCombobox'
					}}
					value={combo}
				/>
				<AsyncMultiSelect
					maxSelected={3}
					onValueChange={setMulti}
					source={{
						query,
						getKey: (item) => item.id,
						getLabel: (item) => item.label,
						onSearchChange: setSearch,
						placeholder: 'AsyncMultiSelect (max 3)'
					}}
					value={multi}
				/>
			</div>
		</SectionShell>
	)
}

const VIRTUAL_ITEMS = Array.from({ length: 500 }, (_, i) => ({
	id: `row-${i}`,
	index: i
}))

function VirtualListSection() {
	const { t } = useTranslation()
	return (
		<SectionShell
			description={t('client:examples.virtual_list.description')}
			title={t('client:examples.virtual_list.title')}
		>
			<div className='h-64 rounded-md border'>
				<VirtualList
					estimateSize={() => 44}
					getItemKey={(item) => item.id}
					items={VIRTUAL_ITEMS}
				>
					{(item) => (
						<div className='flex h-11 items-center border-b px-4 text-sm'>
							{t('client:examples.virtual_list.item_label', {
								index: item.index + 1
							})}
						</div>
					)}
				</VirtualList>
			</div>
		</SectionShell>
	)
}

function InfiniteVirtualListSection() {
	const { t } = useTranslation()
	const query = useInfiniteQuery(exampleInfiniteVirtualListQueryOptions())

	return (
		<SectionShell
			description={t('client:examples.infinite_virtual_list.description')}
			title={t('client:examples.infinite_virtual_list.title')}
		>
			<div className='h-64 rounded-md border'>
				<InfiniteVirtualList
					estimateSize={() => 44}
					getItemKey={(item) => item.id}
					items={query.data?.pages.flat() ?? []}
					query={query}
				>
					{(item) => (
						<div className='flex h-11 items-center border-b px-4 text-sm'>
							{item.label}
						</div>
					)}
				</InfiniteVirtualList>
			</div>
		</SectionShell>
	)
}

function DropZoneSection() {
	const { t } = useTranslation()
	const { files, upload, remove, retry } = useUpload({
		presign: async (file) => {
			const { data } = await assetsCreateAssets({
				body: {
					data: {
						scope: 'user_photo',
						fileName: file.name,
						mimeType: file.type,
						sizeInBytes: file.size
					}
				}
			})
			return { upload: data.upload, backendId: data.id }
		},
		onComplete: ({ successful, failed }) => {
			if (successful.length > 0) {
				toast.success(
					t('client:examples.drop_zone.upload_complete', {
						count: successful.length
					})
				)
			}
			if (failed.length > 0) {
				toast.error(
					t('client:examples.drop_zone.upload_failed', {
						count: failed.length
					})
				)
			}
		}
	})

	return (
		<SectionShell
			description={t('client:examples.drop_zone.description')}
			title={t('client:examples.drop_zone.title')}
			wide
		>
			<div className='flex flex-col gap-3'>
				<DropZone
					dropzoneOptions={{
						accept: {
							'image/*': []
						},
						maxSize: 10 * 1024 * 1024,
						onDrop: (accepted: File[]) => {
							for (const file of accepted) {
								upload(file)
							}
						}
					}}
				/>
				<div className='flex flex-col gap-2'>
					{Object.entries(files).map(([id, state]) => (
						<Attachment
							className='w-full'
							key={id}
							size='sm'
							state={state.status}
						>
							<AttachmentMedia>
								<FileIcon />
							</AttachmentMedia>
							<AttachmentContent>
								<AttachmentTitle>{state.name}</AttachmentTitle>
								{state.status === 'uploading' ? (
									<Progress
										aria-label={t(
											'client:examples.drop_zone.upload_progress',
											{ name: state.name }
										)}
										value={state.progress}
									/>
								) : (
									<AttachmentDescription>
										{state.status === 'error'
											? state.error.message
											: t(
													'client:examples.drop_zone.completed'
												)}
										{` · ${formatBytes(state.size)}`}
									</AttachmentDescription>
								)}
							</AttachmentContent>
							<AttachmentActions>
								{state.status === 'error' && (
									<AttachmentAction
										aria-label={t(
											'client:examples.drop_zone.retry_upload'
										)}
										onClick={() => retry(id)}
									>
										<RotateCcw />
									</AttachmentAction>
								)}
								<AttachmentAction
									aria-label={t(
										state.status === 'uploading'
											? 'client:examples.drop_zone.cancel_upload'
											: 'client:examples.drop_zone.remove'
									)}
									onClick={() => remove(id)}
								>
									<X />
								</AttachmentAction>
							</AttachmentActions>
						</Attachment>
					))}
				</div>
			</div>
		</SectionShell>
	)
}

const RICH_TEXT_SAMPLE: RichTextValue = {
	content:
		'Type / to open the slash menu or @ to mention someone. Supports bold, italic, and underline marks.',
	entities: [
		{ type: 'code', offset: 5, length: 1 },
		{ type: 'code', offset: 33, length: 1 },
		{ type: 'bold', offset: 63, length: 4 },
		{ type: 'italic', offset: 69, length: 6 },
		{ type: 'underline', offset: 81, length: 9 }
	]
}

function WebPushSection() {
	const { t } = useTranslation()
	const { status } = useWebPushSubscription()
	const [isSending, setIsSending] = useState(false)

	const handleSendTest = async () => {
		setIsSending(true)
		try {
			const registration = await navigator.serviceWorker.ready
			await registration.showNotification(
				t('client:examples.web_push.send_test_title'),
				{
					body: t('client:examples.web_push.send_test_message'),
					data: { url: '/' }
				}
			)
			toast.success(t('client:examples.web_push.send_test_success'))
		} catch {
			toast.error(t('client:examples.web_push.send_test_error'))
		} finally {
			setIsSending(false)
		}
	}

	return (
		<SectionShell
			description={t('client:examples.web_push.description')}
			title={t('client:examples.web_push.title')}
		>
			<div className='flex flex-col gap-3'>
				<NotificationToggle />
				<Button
					disabled={status !== 'subscribed' || isSending}
					onClick={handleSendTest}
					variant='outline'
				>
					{t('client:examples.web_push.send_test')}
				</Button>
				{status !== 'subscribed' && (
					<p className='text-muted-foreground text-xs'>
						{t('client:examples.web_push.send_test_disabled_hint')}
					</p>
				)}
			</div>
		</SectionShell>
	)
}

function RichTextEditorSection() {
	const { t } = useTranslation()
	return (
		<SectionShell
			description={t('client:examples.rich_text_editor.description')}
			title={t('client:examples.rich_text_editor.title')}
			wide
		>
			<RichTextEditor
				mentionables={[
					{ id: '1', name: 'Alice' },
					{ id: '2', name: 'Bob' },
					{ id: '3', name: 'Charlie' }
				]}
				placeholder='Write something…'
				value={RICH_TEXT_SAMPLE}
			/>
		</SectionShell>
	)
}
