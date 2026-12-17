import type { ReactNode } from 'react'
import { createContext, useContext, useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { MAX_SELECTED_MESSAGES } from '@/modules/chat/lib/message-rules'

export function ThreadSelectionProvider(props: { children: ReactNode }) {
	const translation = useTranslation()
	const [selected, setSelected] = useState(() => new Set<string>())

	function prune(selectable: Set<string>) {
		setSelected((current) => {
			if (current.size === 0) {
				return current
			}
			const next = new Set<string>()
			let changed = false

			for (const messageId of current) {
				if (selectable.has(messageId)) {
					next.add(messageId)
				} else {
					changed = true
				}
			}

			return changed ? next : current
		})
	}

	function toggle(messageId: string) {
		setSelected((current) => {
			const next = new Set(current)

			if (next.has(messageId)) {
				next.delete(messageId)
				return next
			}

			if (next.size >= MAX_SELECTED_MESSAGES) {
				toast.error(
					translation.t('chat:thread.selection_limit', {
						count: MAX_SELECTED_MESSAGES
					})
				)
				return current
			}

			next.add(messageId)
			return next
		})
	}

	return (
		<ThreadSelectionContext.Provider
			value={{
				active: selected.size > 0,
				clear: () => {
					setSelected(new Set())
				},
				prune,
				selected,
				start: (messageId) => {
					setSelected(new Set([messageId]))
				},
				toggle
			}}
		>
			{props.children}
		</ThreadSelectionContext.Provider>
	)
}

export function useThreadSelectionContext() {
	const context = useContext(ThreadSelectionContext)
	if (context === null) {
		throw new Error(
			'useThreadSelectionContext must be used within a ThreadSelectionProvider'
		)
	}
	return context
}

const ThreadSelectionContext = createContext<{
	active: boolean
	clear: () => void
	prune: (selectable: Set<string>) => void
	selected: Set<string>
	start: (messageId: string) => void
	toggle: (messageId: string) => void
} | null>(null)
