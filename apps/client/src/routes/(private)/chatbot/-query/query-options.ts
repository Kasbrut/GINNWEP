import { cursorNextPageParam, flattenInfinitePages } from '@repo/sdk'
import {
	type ChatbotSearchConversationsData,
	chatbotConnectionToken,
	chatbotGetConversation,
	chatbotGetConversationSubscriptionToken,
	chatbotListConversations,
	chatbotSearchConversations
} from '@repo/sdk/gen'
import { zChatbotSearchConversationsData } from '@repo/sdk/zod'
import { raise, zodStringMaxLength } from '@repo/ui/utils'
import {
	infiniteQueryOptions,
	queryOptions,
	skipToken
} from '@tanstack/react-query'
import { UnauthorizedError } from 'centrifuge'
import { makeQueryKeys } from '@/query/query-keys'

export const CHATBOT_SEARCH_MAX_QUERY_LENGTH =
	zodStringMaxLength(
		zChatbotSearchConversationsData.shape.body.shape.query
	) ?? raise('Chatbot SDK schema is missing the search query maximum length')

// Conversations

export function conversationsQueryOptions() {
	return infiniteQueryOptions({
		queryKey: makeQueryKeys.chatbot.conversationList(),
		queryFn: (queryContext: {
			pageParam: string | null
			signal: AbortSignal
		}) =>
			chatbotListConversations({
				body: { cursor: queryContext.pageParam ?? undefined },
				signal: queryContext.signal
			}),
		initialPageParam: null,
		getNextPageParam: cursorNextPageParam,
		select: (data) => ({
			conversations: flattenInfinitePages(data),
			pageParams: data.pageParams
		})
	})
}

export function conversationQueryOptions(conversationId?: string) {
	return queryOptions({
		queryKey: makeQueryKeys.chatbot.conversation(conversationId),
		queryFn: conversationId
			? async (queryContext) => {
					const response = await chatbotGetConversation({
						body: { data: { conversationId } },
						signal: queryContext.signal
					})
					return response.data
				}
			: skipToken
	})
}

// Search

export function conversationSearchQueryOptions(
	query: ChatbotSearchConversationsData['body']['query']
) {
	// The trimmed term is what gets searched and keyed, so whitespace variants of the
	// same query share one cache entry and the backend never sees leading/trailing space.
	const trimmed = query.trim()
	return infiniteQueryOptions({
		queryKey: makeQueryKeys.chatbot.conversationSearchResults(trimmed),
		queryFn: (queryContext: {
			pageParam: string | null
			signal: AbortSignal
		}) =>
			chatbotSearchConversations({
				body: {
					query: trimmed,
					cursor: queryContext.pageParam ?? undefined
				},
				signal: queryContext.signal
			}),
		enabled: trimmed.length > 0,
		initialPageParam: null,
		getNextPageParam: cursorNextPageParam,
		select: (data) => ({
			conversations: flattenInfinitePages(data),
			pageParams: data.pageParams
		})
	})
}

// Realtime tokens

/** These error codes mean the session lost chatbot access; surface them as UnauthorizedError so Centrifuge/React Query stop retrying. */
async function unwrapChatbotToken<T>(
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
				error.code === 'forbidden')
		) {
			throw new UnauthorizedError('')
		}

		throw new Error(errorMessage)
	}
}

export function refreshConnectionToken() {
	return unwrapChatbotToken(
		() => chatbotConnectionToken(),
		'Failed to refresh chatbot connection token'
	)
}

export async function refreshConversationSubscriptionToken(
	conversationId: string
) {
	const token = await unwrapChatbotToken(
		() =>
			chatbotGetConversationSubscriptionToken({
				body: { data: { conversationId } }
			}),
		'Failed to refresh chatbot conversation subscription token'
	)
	return token.subscriptionToken
}

export function connectionTokenQueryOptions() {
	return queryOptions({
		queryKey: makeQueryKeys.chatbot.connectionToken(),
		queryFn: refreshConnectionToken,
		retry: (failureCount, error) =>
			failureCount < 1 && !(error instanceof UnauthorizedError)
	})
}

export function conversationSubscriptionTokenQueryOptions(
	conversationId?: string
) {
	return queryOptions({
		queryKey:
			makeQueryKeys.chatbot.conversationSubscriptionToken(conversationId),
		queryFn: conversationId
			? async (queryContext) => ({
					...(await unwrapChatbotToken(
						() =>
							chatbotGetConversationSubscriptionToken({
								body: { data: { conversationId } },
								signal: queryContext.signal
							}),
						'Failed to fetch chatbot conversation subscription token'
					)),
					conversationId
				})
			: skipToken,
		retry: (failureCount, error) =>
			failureCount < 1 && !(error instanceof UnauthorizedError)
	})
}
