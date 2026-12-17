import {
	type ChatbotConversation,
	type ChatbotConversationSearchResult,
	type ChatbotCreateConversationData,
	type ChatbotGetConversationResponse,
	type ChatbotListConversationsResponse,
	type ChatbotUpdateConversationData,
	chatbotCreateConversation,
	chatbotDeleteConversation,
	chatbotUpdateConversation
} from '@repo/sdk/gen'
import {
	type InfiniteData,
	type QueryClient,
	type QueryKey,
	useMutation,
	useQueryClient
} from '@tanstack/react-query'
import { toast } from 'sonner'
import { useMe } from '@/hooks/use-me'
import { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'
import { newOptimisticId } from '@/routes/(private)/chatbot/-lib/message-cache'

export function useCreateConversation() {
	const queryClient = useQueryClient()
	const translation = useTranslation()
	const currentUserId = useMe().id

	return useMutation({
		mutationFn: async (
			input: ChatbotCreateConversationData['body']['data']
		) => {
			const response = await chatbotCreateConversation({
				body: { data: input }
			})
			return response.data
		},
		onMutate: async () => {
			await queryClient.cancelQueries({
				queryKey: makeQueryKeys.chatbot.conversationList()
			})
			const lists = snapshotConversationLists(queryClient)
			const now = new Date().toISOString()
			const tempId = newOptimisticId()
			prependConversation(queryClient, {
				id: tempId,
				userId: currentUserId,
				title: null,
				createdAt: now,
				updatedAt: now
			})
			return { lists, tempId }
		},
		onError: (_error, _input, context) => {
			if (context) {
				restoreConversationLists(queryClient, context.lists)
			}
			toast.error(translation.t('chatbot:list.create_error'))
		},
		// Swap the temp row for the server conversation; the caller navigates with
		// the real id in its own onSuccess (never optimistically).
		onSuccess: (conversation, _input, context) => {
			if (context) {
				removeConversationsFromLists(queryClient, [context.tempId])
			}
			prependConversation(queryClient, conversation)
		}
	})
}

export function useRenameConversation() {
	const queryClient = useQueryClient()
	const translation = useTranslation()

	return useMutation({
		mutationFn: async (
			input: ChatbotUpdateConversationData['body']['data']
		) => {
			const response = await chatbotUpdateConversation({
				body: { data: input }
			})
			return response.data
		},
		onMutate: async (input) => {
			await queryClient.cancelQueries({
				queryKey: makeQueryKeys.chatbot.conversationList()
			})
			await queryClient.cancelQueries({
				queryKey: makeQueryKeys.chatbot.conversation(input.id)
			})
			const lists = snapshotConversationLists(queryClient)
			const detail = queryClient.getQueryData(
				makeQueryKeys.chatbot.conversation(input.id)
			)
			patchConversationTitle(queryClient, input.id, input.title)
			return { detail, id: input.id, lists }
		},
		onError: (_error, _input, context) => {
			if (context) {
				restoreConversationLists(queryClient, context.lists)
				queryClient.setQueryData(
					makeQueryKeys.chatbot.conversation(context.id),
					context.detail
				)
			}
			toast.error(translation.t('chatbot:list.rename_error'))
		},
		onSuccess: (conversation) =>
			patchConversationTitle(
				queryClient,
				conversation.id,
				conversation.title
			)
	})
}

export function useDeleteConversations() {
	const queryClient = useQueryClient()
	const translation = useTranslation()

	return useMutation({
		mutationFn: (input: { ids: string[] }) =>
			chatbotDeleteConversation({ body: { ids: input.ids } }),
		onMutate: async (input) => {
			await queryClient.cancelQueries({
				queryKey: makeQueryKeys.chatbot.conversationList()
			})
			const lists = snapshotConversationLists(queryClient)
			removeConversationsFromLists(queryClient, input.ids)
			return { lists }
		},
		onError: (_error, _input, context) => {
			if (context) {
				restoreConversationLists(queryClient, context.lists)
			}
			toast.error(translation.t('chatbot:list.delete_error'))
		},
		// Bulk delete is all-or-nothing server-side; on success also drop the
		// deleted threads' by-id detail caches.
		onSuccess: (_response, input) =>
			removeConversations(queryClient, input.ids)
	})
}

/** The conversation may already sit in the list from an earlier realtime prepend, so drop any duplicate before adding it to the newest page. */
export function prependConversation(
	queryClient: QueryClient,
	conversation: ChatbotConversation
) {
	queryClient.setQueryData<InfiniteData<ChatbotListConversationsResponse>>(
		makeQueryKeys.chatbot.conversationList(),
		(previous) => {
			if (!previous?.pages[0]) {
				return previous
			}

			const [first, ...rest] = previous.pages
			const withoutDuplicate = first.data.filter(
				(entry) => entry.id !== conversation.id
			)

			return {
				...previous,
				pages: [
					{ ...first, data: [conversation, ...withoutDuplicate] },
					...rest
				]
			}
		}
	)
}

/** Rename preserves `updatedAt`, so the title is patched in place across the list and search caches without reordering, and merged into the by-id detail. Also the sole `conversation:renamed` auto-title signal. */
export function patchConversationTitle(
	queryClient: QueryClient,
	id: string,
	title: string | null
) {
	queryClient.setQueriesData<
		InfiniteData<{
			data: Array<ChatbotConversation | ChatbotConversationSearchResult>
			meta: ChatbotListConversationsResponse['meta']
		}>
	>(
		{ queryKey: makeQueryKeys.chatbot.conversationList() },
		(previous) =>
			previous && {
				...previous,
				pages: previous.pages.map((page) => ({
					...page,
					data: page.data.map((entry) =>
						entry.id === id ? { ...entry, title } : entry
					)
				}))
			}
	)
	queryClient.setQueryData<ChatbotGetConversationResponse['data']>(
		makeQueryKeys.chatbot.conversation(id),
		(previous) =>
			previous && {
				...previous,
				conversation: { ...previous.conversation, title }
			}
	)
}

export function removeConversations(queryClient: QueryClient, ids: string[]) {
	removeConversationsFromLists(queryClient, ids)

	for (const id of ids) {
		queryClient.removeQueries({
			queryKey: makeQueryKeys.chatbot.conversation(id)
		})
	}
}

/** List/search cache removal only — the snapshot-able half of a delete, so an optimistic delete rolls back through the list snapshot without dropping the by-id detail cache. */
function removeConversationsFromLists(queryClient: QueryClient, ids: string[]) {
	const removed = new Set(ids)

	queryClient.setQueriesData<
		InfiniteData<{
			data: Array<ChatbotConversation | ChatbotConversationSearchResult>
			meta: ChatbotListConversationsResponse['meta']
		}>
	>(
		{ queryKey: makeQueryKeys.chatbot.conversationList() },
		(previous) =>
			previous && {
				...previous,
				pages: previous.pages.map((page) => ({
					...page,
					data: page.data.filter((entry) => !removed.has(entry.id))
				}))
			}
	)
}

/** Every list and search page under the `conversationList` prefix, for optimistic-write rollback. */
function snapshotConversationLists(queryClient: QueryClient) {
	return queryClient.getQueriesData({
		queryKey: makeQueryKeys.chatbot.conversationList()
	})
}

function restoreConversationLists(
	queryClient: QueryClient,
	entries: [QueryKey, unknown][]
) {
	for (const [queryKey, data] of entries) {
		queryClient.setQueryData(queryKey, data)
	}
}
