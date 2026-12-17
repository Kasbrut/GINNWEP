import type {
	ChatbotConversation,
	ChatbotGetConversationResponse,
	ChatbotListConversationsResponse,
	ChatbotMessage
} from '@repo/sdk/gen'
import type { InfiniteData, QueryClient } from '@tanstack/react-query'
import { makeQueryKeys } from '@/query/query-keys'

/** Temp ids for optimistic rows (messages and conversations) that have no server record yet. */
export function isOptimisticId(id: string) {
	return id.startsWith('optimistic-')
}

export function newOptimisticId() {
	return `optimistic-${crypto.randomUUID()}`
}

export function buildOptimisticUserMessage(input: {
	conversationId: string
	content: string
	images: ChatbotMessage['images']
}): ChatbotMessage {
	return {
		id: newOptimisticId(),
		conversationId: input.conversationId,
		role: 'user',
		content: input.content,
		deletedAt: null,
		createdAt: new Date().toISOString(),
		images: input.images,
		canEdit: false,
		canRetry: false
	}
}

export function buildAssistantPlaceholder(input: {
	conversationId: string
	messageId: string
}): ChatbotMessage {
	return {
		id: input.messageId,
		conversationId: input.conversationId,
		role: 'assistant',
		content: '',
		deletedAt: null,
		createdAt: new Date().toISOString(),
		images: [],
		canEdit: false,
		canRetry: false
	}
}

export function snapshotConversation(
	queryClient: QueryClient,
	conversationId: string
) {
	return queryClient.getQueryData<ChatbotGetConversationResponse['data']>(
		makeQueryKeys.chatbot.conversation(conversationId)
	)
}

export function restoreConversation(
	queryClient: QueryClient,
	conversationId: string,
	snapshot: ChatbotGetConversationResponse['data'] | undefined
) {
	queryClient.setQueryData<ChatbotGetConversationResponse['data']>(
		makeQueryKeys.chatbot.conversation(conversationId),
		snapshot
	)
}

export function appendMessage(
	queryClient: QueryClient,
	conversationId: string,
	message: ChatbotMessage
) {
	writeMessages(queryClient, conversationId, (messages) => [
		...messages,
		message
	])
}

export function removeMessage(
	queryClient: QueryClient,
	conversationId: string,
	messageId: string
) {
	writeMessages(queryClient, conversationId, (messages) =>
		messages.filter((message) => message.id !== messageId)
	)
}

/** Truncate the pivot message and everything after it — the optimistic edit rewind. */
export function truncateFromMessage(
	queryClient: QueryClient,
	conversationId: string,
	pivotId: string
) {
	writeMessages(queryClient, conversationId, (messages) => {
		const pivot = messages.findIndex((message) => message.id === pivotId)
		return pivot < 0 ? messages : messages.slice(0, pivot)
	})
}

/** Drop the trailing assistant reply — the optimistic retry rewind. A no-op when the latest turn has no reply yet (e.g. retrying after a failed send), so a prior turn's reply is never removed. */
export function dropLastAssistantMessage(
	queryClient: QueryClient,
	conversationId: string
) {
	writeMessages(queryClient, conversationId, (messages) =>
		messages.at(-1)?.role === 'assistant' ? messages.slice(0, -1) : messages
	)
}

/** Swap the optimistic assistant placeholder's temp id for the real stream message id on the first frame; drop the temp if the real row already landed (realtime). */
export function adoptAssistantMessageId(
	queryClient: QueryClient,
	conversationId: string,
	tempId: string,
	messageId: string
) {
	writeMessages(queryClient, conversationId, (messages) => {
		if (messages.some((message) => message.id === messageId)) {
			return messages.filter((message) => message.id !== tempId)
		}
		return messages.map((message) =>
			message.id === tempId ? { ...message, id: messageId } : message
		)
	})
}

/** Settle the streamed reply into the cache: the finalized text, retry only on this latest reply. */
export function finalizeAssistantMessage(
	queryClient: QueryClient,
	conversationId: string,
	final: { messageId: string; text: string }
) {
	writeMessages(queryClient, conversationId, (messages) =>
		messages.map((message) => {
			if (message.id === final.messageId) {
				return { ...message, content: final.text, canRetry: true }
			}
			if (message.role === 'assistant') {
				return { ...message, canRetry: false }
			}
			return message
		})
	)
}

/**
 * Patch the open thread from an authoritative conversation fetch without ever
 * adding or removing rows: swap each optimistic user turn for its server record
 * (matched by content and order — the backend mints a fresh id), and refresh
 * canEdit/canRetry/images on rows already cached (fresh signed image URLs included).
 * Idempotent under realtime and unable to resurrect rewound messages, so it is
 * safe both as the Centrifugo-less post-stream reconcile and the image-URL refresh.
 */
export function reconcileConversationMessages(
	queryClient: QueryClient,
	authoritative: ChatbotGetConversationResponse['data']
) {
	writeMessages(queryClient, authoritative.conversation.id, (messages) => {
		const swapped = swapOptimisticUserMessages(
			messages,
			authoritative.messages
		)
		const serverById = new Map(
			authoritative.messages.map((message) => [message.id, message])
		)
		return swapped.map((message) => {
			const server = serverById.get(message.id)
			return server
				? {
						...message,
						canEdit: server.canEdit,
						canRetry: server.canRetry,
						images: server.images
					}
				: message
		})
	})
}

/**
 * Pair each optimistic user row, oldest-first, with its server twin: an
 * authoritative user message not already cached and not yet claimed by an earlier
 * pairing. The chatbot backend mints a fresh id and (unlike chat) echoes no
 * `clientMessageId`, so identical- or empty-content turns — image-only sends — can
 * only be correlated positionally; matching the newest row would bind the wrong
 * twin when two such turns are in flight. Content still gates the match so an
 * unrelated server row is never swapped in.
 */
function swapOptimisticUserMessages(
	messages: ChatbotMessage[],
	authoritative: ChatbotMessage[]
) {
	const present = new Set(messages.map((message) => message.id))
	const claimed = new Set<string>()

	return messages.map((message) => {
		if (!(isOptimisticId(message.id) && message.role === 'user')) {
			return message
		}
		const twin = authoritative.find(
			(candidate) =>
				candidate.role === 'user' &&
				candidate.content === message.content &&
				!present.has(candidate.id) &&
				!claimed.has(candidate.id)
		)
		if (twin) {
			claimed.add(twin.id)
		}
		return twin ?? message
	})
}

/**
 * Reconcile a realtime `message:created` into the open thread's cache. The sender
 * receives its own events and Centrifugo may redeliver, so an id already present
 * is updated in place while its cached edit/retry affordances are kept — a
 * duplicate or out-of-order event must never move the Retry button onto a stale
 * turn. A genuinely new assistant reply is the latest one, so it alone stays
 * retryable and every prior assistant is demoted. A new user turn adopts the
 * oldest matching optimistic row (events arrive in send order) so identical- or
 * empty-content image-only turns correlate positionally.
 */
export function upsertRealtimeMessage(
	queryClient: QueryClient,
	message: ChatbotMessage
) {
	writeMessages(queryClient, message.conversationId, (messages) => {
		if (messages.some((entry) => entry.id === message.id)) {
			return messages.map((entry) =>
				entry.id === message.id
					? {
							...message,
							canEdit: entry.canEdit,
							canRetry: entry.canRetry
						}
					: entry
			)
		}

		if (message.role === 'user') {
			const optimistic = messages.findIndex(
				(entry) =>
					isOptimisticId(entry.id) &&
					entry.role === 'user' &&
					entry.content === message.content
			)
			if (optimistic >= 0) {
				return messages.map((entry, index) =>
					index === optimistic ? message : entry
				)
			}
			return [...messages, message]
		}

		return [
			...messages.map((entry) =>
				entry.role === 'assistant'
					? { ...entry, canRetry: false }
					: entry
			),
			message
		]
	})
}

/**
 * Move the conversation to the top of the list with a fresh `updatedAt`, mirroring
 * the realtime `conversation:updated` reorder. Returns whether the row was found in a
 * loaded page: a conversation on an unloaded page can't be reordered surgically, so the
 * caller falls back to a list invalidation rather than leaving the ordering stale.
 */
export function bumpConversation(
	queryClient: QueryClient,
	conversationId: string,
	updatedAt = new Date().toISOString()
) {
	let moved: ChatbotConversation | undefined
	queryClient.setQueryData<InfiniteData<ChatbotListConversationsResponse>>(
		makeQueryKeys.chatbot.conversationList(),
		(previous) => {
			if (!previous) {
				return previous
			}

			const pages = previous.pages.map((page) => ({
				...page,
				data: page.data.filter((entry) => {
					if (entry.id === conversationId) {
						moved = entry
						return false
					}
					return true
				})
			}))

			const [first, ...rest] = pages
			if (!(moved && first)) {
				return previous
			}

			return {
				...previous,
				pages: [
					{
						...first,
						data: [{ ...moved, updatedAt }, ...first.data]
					},
					...rest
				]
			}
		}
	)
	return moved !== undefined
}

function writeMessages(
	queryClient: QueryClient,
	conversationId: string,
	update: (messages: ChatbotMessage[]) => ChatbotMessage[]
) {
	queryClient.setQueryData<ChatbotGetConversationResponse['data']>(
		makeQueryKeys.chatbot.conversation(conversationId),
		(previous) =>
			previous && { ...previous, messages: update(previous.messages) }
	)
}
