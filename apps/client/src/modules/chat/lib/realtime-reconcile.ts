import { type ChatMessage, chatGetMessages } from '@repo/sdk/gen'
import { zChatGetMessagesData } from '@repo/sdk/zod'
import { raise, zodArrayMaxLength } from '@repo/ui/utils'
import type { QueryClient } from '@tanstack/react-query'
import {
	type ChatMessagesData,
	getCachedMessage,
	getThreadNewerCursor,
	patchMessages,
	writeMessages
} from '@/modules/chat/lib/message-cache'
import { isPendingMessage } from '@/modules/chat/lib/message-rules'
import { makeQueryKeys } from '@/query/query-keys'

/** `chatGetMessages` re-reads at most this many ids per request. */
const CHAT_GET_MESSAGES_ID_LIMIT =
	zodArrayMaxLength(
		zChatGetMessagesData.shape.body.shape.filters.shape.ids
	) ?? raise('Chat SDK schema is missing the get-messages id limit')

function isReadUpTo(
	message: ChatMessage,
	lastReadMessageId: string,
	readMessage: ChatMessage | undefined
) {
	if (isPendingMessage(message)) {
		return false
	}

	if (!readMessage) {
		return message.id <= lastReadMessageId
	}

	const messageTime = Date.parse(message.createdAt)
	const readTime = Date.parse(readMessage.createdAt)

	return (
		messageTime < readTime ||
		(messageTime === readTime && message.id <= lastReadMessageId)
	)
}

/** Flips own 'sent' messages up to the read point to 'read'. Valid only for a direct peer's read: the peer is the sole recipient, so their read is the all-recipients read. */
export function markMessagesRead(
	queryClient: QueryClient,
	conversationId: string,
	lastReadMessageId: string
) {
	const readMessage = getCachedMessage(
		queryClient,
		conversationId,
		lastReadMessageId
	)

	queryClient.setQueryData<ChatMessagesData>(
		makeQueryKeys.chat.messages(conversationId),
		(current) => {
			if (!current) {
				return current
			}

			let changed = false
			const pages = current.pages.map((page) => ({
				...page,
				data: page.data.map((message) => {
					if (
						message.readReceiptStatus === 'sent' &&
						!isPendingMessage(message) &&
						isReadUpTo(message, lastReadMessageId, readMessage)
					) {
						changed = true
						return {
							...message,
							readReceiptStatus: 'read' as const
						}
					}

					return message
				})
			}))

			return changed ? { ...current, pages } : current
		}
	)
}

/** Own messages still 'sent' at or before the read point — the candidates for an authoritative re-read. */
export function getUnconfirmedOwnReadIds(
	queryClient: QueryClient,
	conversationId: string,
	lastReadMessageId: string
) {
	const readMessage = getCachedMessage(
		queryClient,
		conversationId,
		lastReadMessageId
	)
	const current = queryClient.getQueryData<ChatMessagesData>(
		makeQueryKeys.chat.messages(conversationId)
	)

	return (current?.pages ?? []).flatMap((page) =>
		page.data
			.filter(
				(message) =>
					message.readReceiptStatus === 'sent' &&
					isReadUpTo(message, lastReadMessageId, readMessage)
			)
			.map((message) => message.id)
	)
}

/**
 * Resolves newly created messages without a full thread refetch when possible: a burst of creations is re-read in one
 * batched request, then appended, so the viewer's own optimistic message reconciles in place with no flicker.
 * A window anchored away from the live edge (jump-to-message) is left untouched — the new message lives past a gap it
 * cannot be appended across, and it surfaces when the reader returns to the live edge; the inbox unread badge is refreshed
 * separately at the event boundary. The targeted write is the source of truth — invalidation is only the fetch-failure fallback.
 */
export async function flushMessageCreations(
	queryClient: QueryClient,
	conversationId: string,
	createdIds: string[]
) {
	if (createdIds.length === 0) {
		return
	}

	if (getThreadNewerCursor(queryClient, conversationId) !== null) {
		return
	}

	try {
		for (
			let start = 0;
			start < createdIds.length;
			start += CHAT_GET_MESSAGES_ID_LIMIT
		) {
			const response = await chatGetMessages({
				body: {
					filters: {
						ids: createdIds.slice(
							start,
							start + CHAT_GET_MESSAGES_ID_LIMIT
						)
					}
				}
			})
			writeMessages(queryClient, conversationId, response.data)
		}
	} catch {
		queryClient.invalidateQueries({
			queryKey: makeQueryKeys.chat.messages(conversationId)
		})
	}
}

export async function flushMessageRefreshes(
	queryClient: QueryClient,
	conversationId: string,
	messageIds: string[]
) {
	try {
		let someNoLongerVisible = false
		for (
			let start = 0;
			start < messageIds.length;
			start += CHAT_GET_MESSAGES_ID_LIMIT
		) {
			const batch = messageIds.slice(
				start,
				start + CHAT_GET_MESSAGES_ID_LIMIT
			)
			const response = await chatGetMessages({
				body: { filters: { ids: batch } }
			})

			patchMessages(queryClient, conversationId, response.data)

			if (response.data.length < batch.length) {
				someNoLongerVisible = true
			}
		}

		if (someNoLongerVisible) {
			/** Some requested messages are no longer visible (deleted for you) — drop them via a single refetch after patching the survivors. */
			queryClient.invalidateQueries({
				queryKey: makeQueryKeys.chat.messages(conversationId)
			})
		}
	} catch {
		queryClient.invalidateQueries({
			queryKey: makeQueryKeys.chat.messages(conversationId)
		})
	}
}
