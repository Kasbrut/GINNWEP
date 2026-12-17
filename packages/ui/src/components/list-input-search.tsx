import { useTranslation } from '@repo/i18n'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { debounce } from '#lib/utils'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput
} from '#ui/input-group'

function buildSearchPatch(
	prev: Record<string, unknown>,
	next: string | undefined,
	resetKeys: readonly string[] | undefined
): Record<string, unknown> {
	const patch: Record<string, unknown> = {
		...prev,
		search: next || undefined
	}
	for (const key of resetKeys ?? []) {
		patch[key] = undefined
	}
	return patch
}

/**
 * Debounced, clearable search input for list pages.
 * Reads/writes the `search` URL param itself. While typing, local state drives
 * the input; the URL is updated after a short delay. External URL
 * changes are reflected back into the input via derived-state sync (no effects).
 *
 * Pass `resetKeys` to strip companion URL params (e.g. pagination cursors)
 * whenever the search value changes, so the list always re-queries from the
 * start.
 */
export function ListInputSearch(props: {
	placeholder?: string
	resetKeys?: readonly string[]
}) {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const searchParams = useSearch({ strict: false })
	const externalSearch =
		'search' in searchParams && typeof searchParams.search === 'string'
			? searchParams.search
			: ''

	const [value, setValue] = useState(externalSearch)
	const [lastExternal, setLastExternal] = useState(externalSearch)

	if (externalSearch !== lastExternal) {
		setLastExternal(externalSearch)
		setValue(externalSearch)
	}

	const { resetKeys } = props
	const debouncedPush = useMemo(
		() =>
			debounce(
				(next: string) =>
					navigate({
						to: '.',
						search: (prev: Record<string, unknown>) =>
							buildSearchPatch(prev, next, resetKeys),
						replace: true
					}),
				750
			),
		[navigate, resetKeys]
	)

	const handleChange = (next: string) => {
		setValue(next)
		debouncedPush(next)
	}

	const handleClear = () => {
		setValue('')
		setLastExternal('')
		navigate({
			to: '.',
			search: (prev: Record<string, unknown>) =>
				buildSearchPatch(prev, undefined, resetKeys),
			replace: true
		})
	}

	return (
		<InputGroup className='max-w-xs'>
			<InputGroupAddon>
				<Search />
			</InputGroupAddon>
			<InputGroupInput
				onChange={(e) => handleChange(e.target.value)}
				placeholder={props.placeholder}
				value={value}
			/>
			{value && (
				<InputGroupAddon align='inline-end'>
					<InputGroupButton
						aria-label={t('shared:list_input_search.clear')}
						onClick={handleClear}
						size='icon-xs'
					>
						<X />
					</InputGroupButton>
				</InputGroupAddon>
			)}
		</InputGroup>
	)
}
