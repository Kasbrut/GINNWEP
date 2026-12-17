import {
	type ChatConversation,
	type ChatGetUnreadCountResponse,
	type ChatListConversationsResponse,
	type ChatMessage,
	chatMarkAsRead
} from '@repo/sdk/gen'
import { useDocumentVisible } from '@repo/ui/hooks/use-document-visible'
import {
	type InfiniteData,
	type QueryClient,
	useMutation,
	useQueryClient
} from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useMe } from '@/hooks/use-me'
import { isIncomingMessage } from '@/modules/chat/lib/message-rules'
import { makeQueryKeys } from '@/query/query-keys'

export function useUnreadBoundary(
	messages: ChatMessage[],
	lastMarkedAsReadId: string | null,
	hasNextPage: boolean,
	initialUnreadCount: number,
	isLive: boolean
) {
	const currentUserId = useMe().id
	const initialUnreadCountRef = useRef(initialUnreadCount)
	const unreadBoundaryRef = useRef<string | null | undefined>(undefined)

	/**
	 * The boundary counts back from the newest message, so it can only be
	 * resolved against the live edge; a window anchored on an older jump target
	 * would freeze a wrong divider (the ref resolves once and sticks).
	 */
	if (
		unreadBoundaryRef.current === undefined &&
		messages.length > 0 &&
		isLive
	) {
		const resolved = resolveUnreadBoundaryId(
			messages,
			initialUnreadCountRef.current,
			currentUserId,
			hasNextPage
		)

		if (resolved !== undefined) {
			unreadBoundaryRef.current = resolved
		}
	}

	return {
		unreadBelowCount: countUnreadBelow(
			messages,
			lastMarkedAsReadId,
			unreadBoundaryRef.current,
			currentUserId
		),
		unreadBoundaryId: unreadBoundaryRef.current ?? null
	}
}

export function useMarkThreadRead(
	conversationId: string,
	input: {
		isNewestVisible: boolean
		isSuccess: boolean
		messages: ChatMessage[]
	}
) {
	const currentUserId = useMe().id
	/**
	 * Read tracking gates on tab visibility only, not window focus: `hasFocus()`
	 * is false whenever devtools (or any other panel) holds focus while the chat
	 * is plainly on screen, which would silently suppress every mark-as-read.
	 */
	const isDocumentVisible = useDocumentVisible()
	const lastMessageId = input.messages.findLast((message) =>
		isIncomingMessage(message, currentUserId)
	)?.id
	const [lastMarkedAsReadId, setLastMarkedAsReadId] = useState<string | null>(
		null
	)
	const pendingReadRef = useRef<string | null>(null)
	const queryClient = useQueryClient()
	const markAsReadMutation = useMutation({
		mutationFn: (mutationInput: { lastReadMessageId: string }) =>
			chatMarkAsRead({
				body: {
					data: {
						conversationId,
						lastReadMessageId: mutationInput.lastReadMessageId
					}
				}
			}),
		retry: 2,
		onMutate: async () => {
			const conversationListQueriesKey =
				makeQueryKeys.chat.conversationListViews()
			await queryClient.cancelQueries({
				/** Cancel only the conversation detail, not its child message/reaction/reader queries. */
				exact: true,
				queryKey: makeQueryKeys.chat.conversation(conversationId)
			})
			await queryClient.cancelQueries({
				queryKey: conversationListQueriesKey
			})
			await queryClient.cancelQueries({
				queryKey: makeQueryKeys.chat.unreadCount()
			})
			const snapshot = {
				conversation: queryClient.getQueryData<ChatConversation | null>(
					makeQueryKeys.chat.conversation(conversationId)
				),
				lists: queryClient.getQueriesData<
					InfiniteData<ChatListConversationsResponse>
				>({
					queryKey: conversationListQueriesKey
				}),
				unreadCount: queryClient.getQueryData<
					ChatGetUnreadCountResponse['data']
				>(makeQueryKeys.chat.unreadCount())
			}
			markConversationRead(queryClient, conversationId)
			return snapshot
		},
		onSuccess: (_response, mutationInput) => {
			/** Clear only if a newer mark hasn't already replaced this one, so an out-of-order settle can't reopen a re-fire. */
			if (pendingReadRef.current === mutationInput.lastReadMessageId) {
				pendingReadRef.current = null
			}
			/**
			 * Concurrent mark-as-read calls (M1 in flight when M2 fires) can
			 * settle out of order; message ids are ULIDs, so keeping the
			 * lexicographic max instead of the last-settled id avoids
			 * regressing to an earlier read position.
			 */
			setLastMarkedAsReadId((current) =>
				current && current > mutationInput.lastReadMessageId
					? current
					: mutationInput.lastReadMessageId
			)
		},
		/** Intentionally silent: this is a passive background mutation the user never initiated — rollback plus the settled invalidation recover the state without toast noise. */
		onError: (_error, mutationInput, snapshot) => {
			if (snapshot) {
				queryClient.setQueryData(
					makeQueryKeys.chat.conversation(conversationId),
					snapshot.conversation
				)
				for (const [queryKey, data] of snapshot.lists) {
					queryClient.setQueryData(queryKey, data)
				}
				queryClient.setQueryData(
					makeQueryKeys.chat.unreadCount(),
					snapshot.unreadCount
				)
			}
			if (pendingReadRef.current === mutationInput.lastReadMessageId) {
				pendingReadRef.current = null
			}
		},
		onSettled: () => {
			queryClient.invalidateQueries({
				queryKey: makeQueryKeys.chat.conversationList()
			})
		}
	})

	useEffect(() => {
		if (
			!(
				isDocumentVisible &&
				input.isNewestVisible &&
				input.isSuccess &&
				lastMessageId &&
				lastMessageId !== pendingReadRef.current &&
				lastMessageId !== lastMarkedAsReadId
			)
		) {
			return
		}

		pendingReadRef.current = lastMessageId
		markAsReadMutation.mutate({ lastReadMessageId: lastMessageId })
	}, [
		input.isNewestVisible,
		input.isSuccess,
		isDocumentVisible,
		lastMarkedAsReadId,
		lastMessageId,
		markAsReadMutation.mutate
	])

	return lastMarkedAsReadId
}

function markConversationRead(
	queryClient: QueryClient,
	conversationId: string
) {
	queryClient.setQueryData<ChatConversation | null>(
		makeQueryKeys.chat.conversation(conversationId),
		(current) =>
			current === undefined || current === null
				? current
				: { ...current, unreadCount: 0 }
	)
	queryClient.setQueriesData<InfiniteData<ChatListConversationsResponse>>(
		{ queryKey: makeQueryKeys.chat.conversationListViews() },
		(current) => {
			if (!current) {
				return current
			}
			return {
				...current,
				pages: current.pages.map((page) => ({
					...page,
					data: page.data.map((conversation) =>
						conversation.id === conversationId
							? { ...conversation, unreadCount: 0 }
							: conversation
					)
				}))
			}
		}
	)
	queryClient.setQueryData<ChatGetUnreadCountResponse['data']>(
		makeQueryKeys.chat.unreadCount(),
		(current) => {
			if (!current) {
				return current
			}

			const read = current.perConversation.find(
				(item) => item.conversationId === conversationId
			)

			if (!read) {
				return current
			}

			return {
				perConversation: current.perConversation.filter(
					(item) => item.conversationId !== conversationId
				),
				total: Math.max(0, current.total - read.count)
			}
		}
	)
}

function countUnreadBelow(
	messages: ChatMessage[],
	lastMarkedAsReadId: string | null,
	unreadBoundaryId: string | null | undefined,
	currentUserId: string
) {
	const referenceId = lastMarkedAsReadId ?? unreadBoundaryId

	if (!referenceId) {
		return 0
	}

	const referenceIndex = messages.findIndex(
		(message) => message.id === referenceId
	)

	if (referenceIndex === -1) {
		return 0
	}

	/** A confirmed read means everything up to AND INCLUDING the reference is read; the divider message itself is still unread. */
	const startIndex = lastMarkedAsReadId ? referenceIndex + 1 : referenceIndex

	return messages
		.slice(startIndex)
		.filter((message) => isIncomingMessage(message, currentUserId)).length
}

function resolveUnreadBoundaryId(
	messages: ChatMessage[],
	initialUnreadCount: number,
	currentUserId: string,
	hasNextPage: boolean
) {
	if (initialUnreadCount <= 0) {
		return null
	}

	const incomingMessages = messages.filter((message) =>
		isIncomingMessage(message, currentUserId)
	)
	if (incomingMessages.length >= initialUnreadCount) {
		return incomingMessages.at(-initialUnreadCount)?.id ?? null
	}

	return hasNextPage ? undefined : (incomingMessages[0]?.id ?? null)
}
