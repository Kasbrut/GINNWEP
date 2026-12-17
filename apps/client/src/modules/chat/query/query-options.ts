import {
	type ChatListConversationsData,
	type ChatListConversationsResponse,
	type ChatMessage,
	type ChatSearchData,
	type ChatSearchMessagesResponse,
	type ChatUserSummary,
	chatConnectionToken,
	chatGetConversationSubscriptionToken,
	chatGetMessageReactions,
	chatGetMessageReaders,
	chatGetMessages,
	chatGetUnreadCount,
	chatListConversations,
	chatListFrequentContacts,
	chatListMessages,
	chatSearch,
	chatSearchMessages,
	usersSearchUsers
} from '@repo/sdk/gen'
import { zChatSearchMessagesData, zUsersSearchUsersData } from '@repo/sdk/zod'
import { raise, zodNumberMaxValue, zodStringMaxLength } from '@repo/ui/utils'
import {
	type InfiniteData,
	infiniteQueryOptions,
	queryOptions,
	skipToken
} from '@tanstack/react-query'
import { UnauthorizedError } from 'centrifuge'
import type { ChatMessagesData } from '@/modules/chat/lib/message-cache'
import { CHAT_SEARCH_MESSAGES_LIMIT } from '@/modules/chat/lib/message-rules'
import { makeQueryKeys } from '@/query/query-keys'

// Conversations

const USER_SEARCH_LIMIT =
	zodNumberMaxValue(zUsersSearchUsersData.shape.body.shape.limit) ??
	raise('Users search SDK schema is missing the page limit')
export const USER_SEARCH_MAX_QUERY_LENGTH =
	zodStringMaxLength(zUsersSearchUsersData.shape.body.shape.q) ??
	raise('Users search SDK schema is missing the maximum query length')

export function conversationsQueryOptions(
	view: NonNullable<
		NonNullable<ChatListConversationsData['body']['filters']>['view']
	>
) {
	return infiniteQueryOptions({
		queryKey: makeQueryKeys.chat.conversationListView(view),
		queryFn: async (queryContext: {
			pageParam: string | null
			signal: AbortSignal
		}) => {
			const response = await chatListConversations({
				body: {
					cursor: queryContext.pageParam ?? undefined,
					filters: { view }
				},
				signal: queryContext.signal
			})
			return response
		},
		initialPageParam: null,
		getNextPageParam: (lastPage: ChatListConversationsResponse) =>
			lastPage.meta.nextCursor,
		select: (data) => {
			const conversations = data.pages.flatMap((page) => page.data)
			return {
				conversations,
				pageParams: data.pageParams,
				pages: [conversations]
			}
		}
	})
}

/** The selected conversation id no longer resolves (deleted, or the user was removed); distinguishes confirmed-gone from transient fetch errors. Carries the backend error code so `formatError` renders the translated `shared:http_errors.chat_conversation_not_found` message. */
export class ChatConversationNotFoundError extends Error {
	readonly code = 'chat_conversation_not_found'
}

export function selectedConversationQueryOptions(conversationId: string) {
	return queryOptions({
		queryKey: makeQueryKeys.chat.conversation(conversationId),
		queryFn: async (queryContext) => {
			const response = await chatListConversations({
				body: { filters: { ids: [conversationId] } },
				signal: queryContext.signal
			})
			const conversation = response.data[0]
			if (!conversation) {
				throw new ChatConversationNotFoundError(
					'Selected chat conversation is not loaded'
				)
			}
			return conversation
		}
	})
}

export function unreadCountQueryOptions() {
	return queryOptions({
		queryKey: makeQueryKeys.chat.unreadCount(),
		queryFn: async ({ signal }) => {
			const response = await chatGetUnreadCount({ body: {}, signal })
			return response.data
		}
	})
}

export function frequentContactsQueryOptions() {
	return infiniteQueryOptions({
		queryKey: makeQueryKeys.chat.frequentContacts(),
		queryFn: async (queryContext: {
			pageParam: string | null
			signal: AbortSignal
		}) => {
			const response = await chatListFrequentContacts({
				body: { cursor: queryContext.pageParam ?? undefined },
				signal: queryContext.signal
			})
			return response
		},
		// Frequency ranking shifts with every conversation the user opens, so the
		// picker refetches on each open (refetchOnMount) to reflect it. Its key is
		// a sibling of the inbox subtree, so realtime message invalidations never
		// reorder the list mid-use; only a fresh open picks up the new order.
		staleTime: 0,
		initialPageParam: null,
		getNextPageParam: (lastPage) => lastPage.meta.nextCursor,
		// Flatten and normalize to the picker's contact shape; getNextPageParam
		// still reads the raw envelope pages, so paging is unaffected.
		select: (data) =>
			data.pages.flatMap((page) =>
				page.data
					.filter(
						(
							contact
						): contact is ChatUserSummary & { email: string } =>
							contact.email !== null
					)
					.map((contact) => ({
						email: contact.email,
						image: contact.image ?? null,
						name: contact.name
					}))
			)
	})
}

export function usersSearchQueryOptions(query: string) {
	const normalizedQuery = query.trim()

	return infiniteQueryOptions({
		enabled: normalizedQuery.length > 0,
		queryKey: makeQueryKeys.chat.userSearch(normalizedQuery),
		queryFn: async (queryContext: {
			pageParam: string | null
			signal: AbortSignal
		}) => {
			const response = await usersSearchUsers({
				body: {
					cursor: queryContext.pageParam ?? undefined,
					limit: USER_SEARCH_LIMIT,
					q: normalizedQuery
				},
				signal: queryContext.signal
			})
			return response
		},
		initialPageParam: null,
		getNextPageParam: (lastPage) => lastPage.meta.nextCursor,
		select: (data) =>
			data.pages.flatMap((page) =>
				page.data.map((user) => ({
					email: user.email,
					image: user.image ?? null,
					name: user.name
				}))
			)
	})
}

// Messages

/**
 * Page 0 holds the newest messages (`before` cursor pagination, older pages follow).
 * The select flattens pages into one chronological list, so READERS see a single
 * sorted page while cache WRITERS (mutations, realtime) operate on the raw page
 * shape. The function must stay module-level: a per-render closure would defeat
 * TanStack's select memoization and re-sort on every re-render.
 */
function selectChronologicalMessages(data: ChatMessagesData) {
	if (data.pages[0] === undefined) {
		throw new Error('Chat messages query returned no pages')
	}

	const messages = data.pages.flatMap((page) => page.data)
	const timeById = new Map(
		messages.map((message) => [message.id, Date.parse(message.createdAt)])
	)
	const ordered = messages.sort(
		(a, b) =>
			(timeById.get(a.id) ?? 0) - (timeById.get(b.id) ?? 0) ||
			a.id.localeCompare(b.id)
	)

	return {
		messages: ordered,
		pageParams: data.pageParams,
		pages: [ordered]
	}
}

/**
 * `null` seeds the live edge (newest page); `{ anchor }` seeds a window centred
 * on a message for jump-to-message; `{ before }`/`{ after }` page older/newer.
 * Older pages append at the end and newer pages prepend to the front, so
 * `pages[0]` always holds the newest loaded slice regardless of jump state.
 */
type ThreadPageParam =
	| null
	| { anchor: string }
	| { before: string }
	| { after: string }

export function messageListQueryOptions(
	conversationId: string,
	anchorMessageId?: string
) {
	const initialPageParam: ThreadPageParam = anchorMessageId
		? { anchor: anchorMessageId }
		: null

	return infiniteQueryOptions({
		queryKey: makeQueryKeys.chat.messages(conversationId),
		queryFn: async (queryContext: {
			pageParam: ThreadPageParam
			signal: AbortSignal
		}) => {
			const pageParam = queryContext.pageParam

			if (pageParam && 'anchor' in pageParam) {
				return await fetchAnchorWindow(
					conversationId,
					pageParam.anchor,
					queryContext.signal
				)
			}

			return await chatListMessages({
				body: {
					after:
						pageParam && 'after' in pageParam
							? pageParam.after
							: undefined,
					before:
						pageParam && 'before' in pageParam
							? pageParam.before
							: undefined,
					filters: { conversationId }
				},
				signal: queryContext.signal
			})
		},
		initialPageParam,
		getNextPageParam: (lastPage): ThreadPageParam | null =>
			lastPage.meta.olderCursor === null
				? null
				: { before: lastPage.meta.olderCursor },
		getPreviousPageParam: (firstPage): ThreadPageParam | null =>
			firstPage.meta.newerCursor === null
				? null
				: { after: firstPage.meta.newerCursor },
		select: selectChronologicalMessages
	})
}

/**
 * A jump target is hydrated on its own (it may sit outside any listable window),
 * then a fixed ±25 window is fetched around it. The merged page keeps the
 * outward-pointing cursors so paging continues older (end) and newer (front);
 * `select` re-sorts, so concat order here is irrelevant. A missing or
 * foreign-conversation anchor falls back to the live page — `useThreadAnchor`
 * detects the miss and reports it.
 */
async function fetchAnchorWindow(
	conversationId: string,
	anchorId: string,
	signal: AbortSignal
) {
	const anchorResponse = await chatGetMessages({
		body: { filters: { ids: [anchorId] } },
		signal
	})
	const anchor = anchorResponse.data[0]

	if (!anchor || anchor.conversationId !== conversationId) {
		return await chatListMessages({
			body: { filters: { conversationId } },
			signal
		})
	}

	const [older, newer] = await Promise.all([
		chatListMessages({
			body: {
				before: anchor.id,
				filters: { conversationId },
				limit: 25
			},
			signal
		}),
		chatListMessages({
			body: {
				after: anchor.id,
				filters: { conversationId },
				limit: 25
			},
			signal
		})
	])

	return {
		data: [...older.data, anchor, ...newer.data],
		meta: {
			newerCursor: newer.meta.newerCursor,
			olderCursor: older.meta.olderCursor,
			total: newer.meta.total
		}
	}
}

// Search

const MESSAGE_SEARCH_LIMIT =
	zodNumberMaxValue(zChatSearchMessagesData.shape.body.shape.limit) ??
	raise('Chat SDK schema is missing the message search limit')

/**
 * Flatten the search pages for the list. The backend already returns matches
 * newest-first and paginates in that order, so the pages concatenate as-is;
 * kept module-level so TanStack reuses the memoized result instead of handing
 * InfiniteVirtualList a new `items` reference each render.
 */
function selectMostRecentFirst(data: InfiniteData<ChatSearchMessagesResponse>) {
	const messages = data.pages.flatMap((page) => page.data)
	return {
		messages,
		pageParams: data.pageParams,
		pages: [messages]
	}
}

export function messageSearchQueryOptions(
	conversationId: string,
	query: string,
	fromDate: string | undefined,
	toDate: string | undefined
) {
	return infiniteQueryOptions({
		queryKey: makeQueryKeys.chat.messageSearch(conversationId, {
			query,
			fromDate,
			toDate
		}),
		queryFn: async (context: {
			pageParam: string | null
			signal: AbortSignal
		}) => {
			const response = await chatSearchMessages({
				body: {
					conversationId,
					query,
					cursor: context.pageParam ?? undefined,
					limit: MESSAGE_SEARCH_LIMIT,
					fromDate,
					toDate
				},
				signal: context.signal
			})
			return response
		},
		enabled: query.trim().length > 0,
		initialPageParam: null,
		getNextPageParam: (lastPage: ChatSearchMessagesResponse) =>
			lastPage.meta.nextCursor,
		select: selectMostRecentFirst
	})
}

export function conversationSearchQueryOptions(
	query: ChatSearchData['body']['query'],
	dateRange: Pick<ChatSearchData['body'], 'fromDate' | 'toDate'>
) {
	return infiniteQueryOptions({
		queryKey: makeQueryKeys.chat.conversationSearchResults({
			query,
			...dateRange
		}),
		queryFn: async (queryContext: {
			pageParam: string | null
			signal: AbortSignal
		}) => {
			const response = await chatSearch({
				body: {
					query,
					messagesCursor: queryContext.pageParam ?? undefined,
					messagesLimit: CHAT_SEARCH_MESSAGES_LIMIT,
					...dateRange
				},
				signal: queryContext.signal
			})
			return response
		},
		enabled: query.trim().length > 0,
		initialPageParam: null,
		getNextPageParam: (lastPage) => lastPage.meta.messagesNextCursor,
		select: (data) => ({
			conversations: data.pages[0].conversations,
			messages: data.pages.flatMap((page) => page.messages)
		})
	})
}

export function forwardChatSearchQueryOptions(
	query: ChatSearchData['body']['query']
) {
	return infiniteQueryOptions({
		queryKey: makeQueryKeys.chat.conversationSearchResults({ query }),
		queryFn: async (queryContext: {
			pageParam: string | null
			signal: AbortSignal
		}) => {
			const response = await chatSearch({
				body: {
					query,
					messagesCursor: queryContext.pageParam ?? undefined,
					messagesLimit: CHAT_SEARCH_MESSAGES_LIMIT
				},
				signal: queryContext.signal
			})
			return response
		},
		enabled: query.trim().length > 0,
		initialPageParam: null,
		getNextPageParam: (lastPage) => lastPage.meta.messagesNextCursor,
		select: (data) => ({
			conversations: data.pages[0].conversations,
			messages: data.pages.flatMap((page) => page.messages)
		})
	})
}

// Reactions and readers

export function messageReactionsQueryOptions(message: ChatMessage) {
	return infiniteQueryOptions({
		queryKey: makeQueryKeys.chat.messageReactions(
			message.conversationId,
			message.id
		),
		queryFn: async (queryContext: {
			pageParam: string | null
			signal: AbortSignal
		}) => {
			const response = await chatGetMessageReactions({
				body: {
					messageId: message.id,
					cursor: queryContext.pageParam ?? undefined
				},
				signal: queryContext.signal
			})
			return response
		},
		initialPageParam: null,
		getNextPageParam: (lastPage) => lastPage.meta.nextCursor,
		select: (data) => ({
			pageParams: data.pageParams,
			pages: data.pages,
			reactions: data.pages.flatMap((page) => page.data)
		}),
		staleTime: 0
	})
}

export function messageReadersQueryOptions(message: ChatMessage) {
	return queryOptions({
		queryKey: makeQueryKeys.chat.messageReaders(
			message.conversationId,
			message.id
		),
		queryFn: async (queryContext) => {
			const response = await chatGetMessageReaders({
				body: { messageId: message.id },
				signal: queryContext.signal
			})
			return response.data
		}
	})
}

// Realtime tokens

/** These error codes mean the session lost chat access; surface them as UnauthorizedError so Centrifuge/React Query stop retrying. */
async function unwrapChatToken<T>(
	request: () => Promise<{ data: T }>,
	errorMessage: string
) {
	try {
		const response = await request()
		return response.data
	} catch (error) {
		if (
			typeof error === 'object' &&
			error !== null &&
			'code' in error &&
			(error.code === 'user_banned' ||
				error.code === 'auth_csrf_invalid' ||
				error.code === 'chat_not_member')
		) {
			throw new UnauthorizedError('')
		}

		throw new Error(errorMessage)
	}
}

export function refreshConnectionToken() {
	return unwrapChatToken(
		() => chatConnectionToken(),
		'Failed to refresh chat connection token'
	)
}

export async function refreshConversationSubscriptionToken(
	conversationId: string
) {
	const token = await unwrapChatToken(
		() =>
			chatGetConversationSubscriptionToken({
				body: { data: { conversationId } }
			}),
		'Failed to refresh chat conversation subscription token'
	)
	return token.subscriptionToken
}

export function connectionTokenQueryOptions() {
	return queryOptions({
		queryKey: makeQueryKeys.chat.connectionToken(),
		queryFn: refreshConnectionToken,
		retry: (_count, error) => !(error instanceof UnauthorizedError)
	})
}

export function conversationSubscriptionTokenQueryOptions(
	conversationId?: string
) {
	return queryOptions({
		queryKey:
			makeQueryKeys.chat.conversationSubscriptionToken(conversationId),
		queryFn: conversationId
			? async (queryContext) => ({
					...(await unwrapChatToken(
						() =>
							chatGetConversationSubscriptionToken({
								body: { data: { conversationId } },
								signal: queryContext.signal
							}),
						'Failed to fetch chat conversation subscription token'
					)),
					conversationId
				})
			: skipToken,
		retry: (_count, error) => !(error instanceof UnauthorizedError)
	})
}
