import { DateRangePicker } from '@repo/ui/components/date-picker'
import { useDebouncedCallback } from '@repo/ui/hooks/use-debounced-callback'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput
} from '@repo/ui/input-group'
import { Calendar, Search, X } from 'lucide-react'
import { useState } from 'react'
import type { DateRange } from 'react-day-picker'
import { type TKey, useTranslation } from '@/lib/i18n'
import { CHAT_SEARCH_MAX_QUERY_LENGTH } from '@/modules/chat/lib/message-rules'

export function ChatDateSearchField(props: {
	autoFocus?: boolean
	dateRange: DateRange | undefined
	onClear: () => void
	onDateRangeChange: (dateRange: DateRange | undefined) => void
	onQueryChange: (query: string) => void
	scope: 'people' | 'thread'
	value: string
}) {
	const translation = useTranslation()
	const labels = DATE_SEARCH_LABEL_KEYS[props.scope]
	const [draft, setDraft] = useState<{
		baseUrlValue: string
		value: string
	} | null>(null)

	/** Drop a settled or superseded draft during render; the URL value is the source of truth once it catches up. */
	if (
		draft !== null &&
		(draft.value === props.value || draft.baseUrlValue !== props.value)
	) {
		setDraft(null)
	}

	const value =
		draft?.baseUrlValue === props.value ? draft.value : props.value
	const debouncedChange = useDebouncedCallback(props.onQueryChange, 750)
	/**
	 * The date filter narrows a text search, so it needs a non-empty query — but
	 * an already-applied range must stay editable (and clearable) even after the
	 * query is cleared, otherwise the range gets stuck and only the full-reset X
	 * can remove it.
	 */
	const canOpenDatePicker =
		value.trim().length > 0 || Boolean(props.dateRange?.from)

	function change(next: string) {
		setDraft({ baseUrlValue: props.value, value: next })

		if (next === '') {
			debouncedChange.cancel()
			props.onQueryChange('')
			return
		}

		debouncedChange.run(next)
	}

	function clear() {
		setDraft({ baseUrlValue: props.value, value: '' })
		debouncedChange.cancel()
		props.onClear()
	}

	return (
		<InputGroup>
			<InputGroupAddon>
				<Search />
			</InputGroupAddon>
			<InputGroupInput
				aria-label={translation.t(labels.search)}
				autoFocus={props.autoFocus}
				className='select-text'
				maxLength={CHAT_SEARCH_MAX_QUERY_LENGTH}
				onChange={(event) => change(event.target.value)}
				onKeyDown={(event) => event.key === 'Escape' && clear()}
				placeholder={translation.t(labels.placeholder)}
				value={value}
			/>
			<InputGroupAddon align='inline-end'>
				<DateRangePicker
					presets={['last_7_days', 'this_month', 'last_month']}
					setValue={props.onDateRangeChange}
					trigger={
						<InputGroupButton
							aria-label={translation.t(labels.dateFilter)}
							disabled={!canOpenDatePicker}
							variant={
								props.dateRange?.from ? 'secondary' : 'ghost'
							}
						>
							<Calendar />
						</InputGroupButton>
					}
					value={props.dateRange}
				/>
				{(value.length > 0 || Boolean(props.dateRange?.from)) && (
					<InputGroupButton
						aria-label={translation.t(labels.clear)}
						onClick={clear}
					>
						<X />
					</InputGroupButton>
				)}
			</InputGroupAddon>
		</InputGroup>
	)
}

const DATE_SEARCH_LABEL_KEYS = {
	people: {
		clear: 'chat:people.search_clear',
		dateFilter: 'chat:people.search_date_filter',
		placeholder: 'chat:people.search_placeholder',
		search: 'chat:people.search_label'
	},
	thread: {
		clear: 'chat:thread.search_close',
		dateFilter: 'chat:thread.search_date_filter',
		placeholder: 'chat:thread.search_placeholder',
		search: 'chat:thread.search_label'
	}
} as const satisfies Record<'people' | 'thread', Record<string, TKey>>
