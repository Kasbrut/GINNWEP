import { type ReactNode, useEffect, useState } from 'react'
import { Command, CommandDialog, CommandInput } from '#ui/command'
import { useCommandPalette } from './command-palette-provider'

export interface CommandPaletteRenderState {
	/** Raw input value, updates on every keystroke (drives the input + idle check). */
	query: string
	/** Trailing-debounced input, for the query key. */
	debouncedQuery: string
	close: () => void
}

/**
 * App-agnostic palette chrome: the `CommandDialog`, the `cmdk` root
 * (`shouldFilter={false}` and left uncontrolled so its scroll-into-view stays
 * glitch-free), the search input, and the query state (raw + debounced). The
 * stateful body mounts inside `DialogContent`, so the query resets for free on
 * each open. `children` receives the state and renders everything below the
 * input — the result list and any footer — from one scope, so a footer can read
 * both cmdk's selection (via `useCommandState`) and the app's results.
 */
export function CommandPaletteShell(props: {
	title?: string
	description?: string
	placeholder?: string
	maxLength?: number
	debounceMs?: number
	children: (state: CommandPaletteRenderState) => ReactNode
}) {
	const { open, setOpen } = useCommandPalette()

	return (
		<CommandDialog
			className='flex flex-col gap-0'
			description={props.description}
			onOpenChange={setOpen}
			open={open}
			title={props.title}
		>
			<CommandPaletteShellContent
				close={() => setOpen(false)}
				debounceMs={props.debounceMs}
				maxLength={props.maxLength}
				placeholder={props.placeholder}
			>
				{props.children}
			</CommandPaletteShellContent>
		</CommandDialog>
	)
}

function CommandPaletteShellContent(props: {
	placeholder?: string
	maxLength?: number
	debounceMs?: number
	close: () => void
	children: (state: CommandPaletteRenderState) => ReactNode
}) {
	const [query, setQuery] = useState('')
	const [debouncedQuery, setDebouncedQuery] = useState('')

	useEffect(() => {
		const timeout = setTimeout(
			() => setDebouncedQuery(query),
			props.debounceMs ?? 250
		)
		return () => clearTimeout(timeout)
	}, [query, props.debounceMs])

	return (
		<Command className='p-0' shouldFilter={false}>
			<CommandInput
				maxLength={props.maxLength}
				onValueChange={setQuery}
				placeholder={props.placeholder}
				value={query}
			/>
			{props.children({ close: props.close, debouncedQuery, query })}
		</Command>
	)
}
