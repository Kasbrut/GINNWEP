import { useState } from 'react'
import { useDebouncedCallback } from '#hooks/use-debounced-callback'

interface UseDebouncedInputProps {
	value: string
	onDebouncedChange: (value: string) => void
	delay?: number
}

/**
 * Controlled search-input state: the input reacts to every keystroke while the
 * committed value is written on a debounce. `value` is the source of truth and
 * lives outside — a URL search param, a piece of `useState`, anything — so a
 * reset from there flows back in and the input follows it. `onDebouncedChange`
 * receives the committed value; an empty value commits immediately (no reason to
 * hold stale results or a pending `?q=` behind the debounce).
 *
 * For URL-backed search wire `value`/`onDebouncedChange` to `useSearch`/
 * `navigate`; for local search back them with a `useState` pair.
 */
export function useDebouncedInput({
	value,
	onDebouncedChange,
	delay = 300
}: UseDebouncedInputProps) {
	const [draft, setDraft] = useState<{ base: string; value: string } | null>(
		null
	)
	const { cancel, run } = useDebouncedCallback(onDebouncedChange, delay)

	// Drop the draft once the committed value catches up to it (settled) or moves
	// under it (superseded — a reset from the URL or a programmatic clear), so the
	// input snaps back to the source of truth instead of showing a stale keystroke.
	if (draft !== null && (draft.value === value || draft.base !== value)) {
		setDraft(null)
	}

	const displayValue = draft?.base === value ? draft.value : value

	function change(next: string) {
		setDraft({ base: value, value: next })

		if (next === '') {
			cancel()
			onDebouncedChange('')
			return
		}

		run(next)
	}

	function clear() {
		setDraft({ base: value, value: '' })
		cancel()
		onDebouncedChange('')
	}

	return { clear, onChange: change, value: displayValue }
}
