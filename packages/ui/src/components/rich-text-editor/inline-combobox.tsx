import { Combobox as ComboboxPrimitive } from '@base-ui/react/combobox'
import { filterWords } from '@platejs/combobox'
import {
	useComboboxInput,
	useHTMLInputCursorState
} from '@platejs/combobox/react'
import {
	createContext,
	type Dispatch,
	type ReactNode,
	type SetStateAction,
	startTransition,
	useContext,
	useEffect,
	useId,
	useRef,
	useState
} from 'react'
import {
	Combobox,
	ComboboxContent,
	ComboboxList,
	ComboboxItem as ShadcnComboboxItem
} from '#ui/combobox'

const ComboboxItemContext = createContext<{
	input: ReturnType<typeof useComboboxInput>
	inputRef: React.RefObject<HTMLInputElement | null>
	search: string
	setSearch: (value: string) => void
	setVisibleItemsById: Dispatch<SetStateAction<Record<string, boolean>>>
	trigger?: string
	visibleItems: number
} | null>(null)

function useInlineComboboxContext() {
	const ctx = useContext(ComboboxItemContext)

	if (!ctx) {
		throw new Error(
			'Inline combobox components must be used within InlineCombobox'
		)
	}

	return ctx
}

export function InlineCombobox(props: {
	children: ReactNode
	trigger?: string
	setValue?: (value: string) => void
}) {
	const inputRef = useRef<HTMLInputElement>(null)
	const cursorState = useHTMLInputCursorState(inputRef)
	const [search, setSearchState] = useState('')
	const [visibleItemsById, setVisibleItemsById] = useState<
		Record<string, boolean>
	>({})

	const input = useComboboxInput({
		cancelInputOnBlur: false,
		cursorState,
		ref: inputRef
	})

	const setSearch = (value: string) => {
		setSearchState(value)
		startTransition(() => props.setValue?.(value))
	}

	const visibleItems = Object.values(visibleItemsById).filter(Boolean).length

	return (
		<span contentEditable={false}>
			<Combobox
				autoComplete='none'
				autoHighlight
				inputValue={search}
				onInputValueChange={(next) => setSearch(next)}
				open
			>
				<ComboboxItemContext.Provider
					value={{
						input,
						inputRef,
						search,
						setSearch,
						setVisibleItemsById,
						trigger: props.trigger,
						visibleItems
					}}
				>
					{props.children}
				</ComboboxItemContext.Provider>
			</Combobox>
		</span>
	)
}

export function InlineComboboxInput() {
	const ctx = useInlineComboboxContext()

	return (
		<>
			{ctx.trigger}
			<ComboboxPrimitive.Input
				{...ctx.input.props}
				className='inline-block min-w-[1ch] border-0 bg-transparent p-0 text-inherit outline-none'
				ref={ctx.inputRef}
				style={{ width: `${Math.max(ctx.search.length, 1)}ch` }}
			/>
		</>
	)
}

export function InlineComboboxContent(props: { children: ReactNode }) {
	const ctx = useInlineComboboxContext()

	return (
		<ComboboxContent
			anchor={ctx.inputRef}
			className='w-72 min-w-72'
			finalFocus={false}
			initialFocus={false}
		>
			<ComboboxList>{props.children}</ComboboxList>
		</ComboboxContent>
	)
}

export function InlineComboboxItem(props: {
	value: string
	children: ReactNode
	onClick: () => void
	keywords?: string[]
}) {
	const ctx = useInlineComboboxContext()
	const id = useId()

	const matches = [props.value, ...(props.keywords ?? [])].some((keyword) =>
		filterWords(keyword, ctx.search)
	)

	useEffect(() => {
		ctx.setVisibleItemsById((current) => {
			if (current[id] === matches) {
				return current
			}

			return { ...current, [id]: matches }
		})

		return () => {
			ctx.setVisibleItemsById((current) => {
				if (!(id in current)) {
					return current
				}

				const next = { ...current }
				delete next[id]
				return next
			})
		}
	}, [ctx.setVisibleItemsById, id, matches])

	if (!matches) {
		return null
	}

	return (
		<ShadcnComboboxItem
			onClick={() => {
				ctx.input.removeInput(true)
				props.onClick()
			}}
			value={props.value}
		>
			{props.children}
		</ShadcnComboboxItem>
	)
}

export function InlineComboboxEmpty(props: { children: ReactNode }) {
	const ctx = useInlineComboboxContext()

	if (ctx.visibleItems > 0) {
		return null
	}

	return (
		<div className='w-full justify-center py-2 text-center text-muted-foreground text-sm'>
			{props.children}
		</div>
	)
}
