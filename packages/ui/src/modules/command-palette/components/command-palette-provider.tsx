import {
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useState
} from 'react'

export interface CommandPaletteContextValue {
	open: boolean
	setOpen: (open: boolean) => void
	toggle: () => void
}

const CommandPaletteContext = createContext<CommandPaletteContextValue | null>(
	null
)

export function useCommandPalette() {
	const context = useContext(CommandPaletteContext)

	if (!context) {
		throw new Error(
			'useCommandPalette must be used within a CommandPaletteProvider'
		)
	}

	return context
}

/**
 * App-agnostic command-palette shell: owns the open state, the ⌘K / Ctrl+K
 * shortcut, and shares them via context. It does NOT mount any dialog — each app
 * renders its own palette dialog (with its own data source and destinations) as
 * a child, reading state through `useCommandPalette`. Listener lives in an
 * effect so it stays client-only.
 */
export function CommandPaletteProvider({ children }: { children: ReactNode }) {
	const [open, setOpen] = useState(false)

	useEffect(() => {
		function handleKeyDown(event: KeyboardEvent) {
			if (
				event.key.toLowerCase() === 'k' &&
				(event.metaKey || event.ctrlKey)
			) {
				event.preventDefault()
				setOpen((previous) => !previous)
			}
		}

		document.addEventListener('keydown', handleKeyDown)

		return () => document.removeEventListener('keydown', handleKeyDown)
	}, [])

	return (
		<CommandPaletteContext.Provider
			value={{
				open,
				setOpen,
				toggle: () => setOpen((previous) => !previous)
			}}
		>
			{children}
		</CommandPaletteContext.Provider>
	)
}
