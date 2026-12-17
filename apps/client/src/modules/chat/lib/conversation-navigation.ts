import { raise } from '@repo/ui/utils'
import { useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { selectedConversationQueryOptions } from '@/modules/chat/query/query-options'

export function useSelectedConversation() {
	const conversationId =
		useSearch({ from: '/(private)/chat' }).conversationId ??
		raise('Chat conversation id is not selected')

	return {
		conversation: useSuspenseQuery(
			selectedConversationQueryOptions(conversationId)
		).data,
		conversationId
	}
}

/** Navigates to a conversation, clearing the global conversation search, any message anchor, and in-thread search state; pass a messageId to land anchored on it. */
export function useOpenConversation() {
	const navigate = useNavigate()

	return (
		conversationId: string,
		options?: { messageId?: string; replace?: boolean }
	) => {
		navigate({
			replace: options?.replace,
			to: '/chat',
			search: (previous) => ({
				...previous,
				conversationId,
				conversationSearchFrom: undefined,
				conversationSearchQuery: undefined,
				conversationSearchTo: undefined,
				messageId: options?.messageId,
				messageSearchFrom: undefined,
				messageSearchQuery: undefined,
				messageSearchTo: undefined
			})
		})
	}
}

/** Closes the open conversation; validateSearch drops messageId/messageSearch* whenever conversationId is absent. */
export function useCloseConversation() {
	const navigate = useNavigate()

	return () => {
		navigate({
			replace: true,
			to: '/chat',
			search: (previous) => ({ ...previous, conversationId: undefined })
		})
	}
}

/** Anchors the thread on a message, exiting both the global conversation search and in-thread message search so the reader lands on the message in its live context. */
export function useJumpToMessage() {
	const navigate = useNavigate()

	return (messageId: string) => {
		navigate({
			to: '/chat',
			search: (previous) => ({
				...previous,
				conversationSearchFrom: undefined,
				conversationSearchQuery: undefined,
				conversationSearchTo: undefined,
				messageId,
				messageSearchFrom: undefined,
				messageSearchQuery: undefined,
				messageSearchTo: undefined
			})
		})
	}
}

/**
 * Leaves a jump-to-message window: clears the anchor from the URL, which lets
 * `useThreadAnchor` reseed the thread query from the newest page. A redundant
 * navigation when no anchor is set, so callers on the live edge can invoke it
 * unconditionally after a send.
 */
export function useReturnToLiveEdge() {
	const navigate = useNavigate()

	return () => {
		navigate({
			replace: true,
			to: '/chat',
			search: (previous) => ({ ...previous, messageId: undefined })
		})
	}
}
