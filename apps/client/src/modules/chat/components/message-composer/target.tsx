import type { ChatMessage } from '@repo/sdk/gen'
import { createContext, type ReactNode, useContext, useState } from 'react'

export type MessageComposerTarget = {
	message: ChatMessage
	mode: 'edit' | 'reply'
} | null

interface MessageComposerTargetContextValue {
	clear: () => void
	edit: (message: ChatMessage) => void
	prune: (targets: { editIds: Set<string>; replyIds: Set<string> }) => void
	reply: (message: ChatMessage) => void
	target: MessageComposerTarget
}

const MessageComposerTargetContext =
	createContext<MessageComposerTargetContextValue | null>(null)

export function MessageComposerTargetProvider(props: { children: ReactNode }) {
	const [target, setTarget] = useState<MessageComposerTarget>(null)

	function prune(targets: { editIds: Set<string>; replyIds: Set<string> }) {
		setTarget((current) => {
			if (!current) {
				return current
			}

			const validIds =
				current.mode === 'edit' ? targets.editIds : targets.replyIds
			return validIds.has(current.message.id) ? current : null
		})
	}

	return (
		<MessageComposerTargetContext.Provider
			value={{
				clear: () => setTarget(null),
				edit: (message) => setTarget({ message, mode: 'edit' }),
				prune,
				reply: (message) => setTarget({ message, mode: 'reply' }),
				target
			}}
		>
			{props.children}
		</MessageComposerTargetContext.Provider>
	)
}

export function useMessageComposerTarget() {
	const context = useContext(MessageComposerTargetContext)

	if (!context) {
		throw new Error(
			'useMessageComposerTarget must be used inside MessageComposerTargetProvider'
		)
	}

	return context
}
