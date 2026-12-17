import type { ChatConversation } from '@repo/sdk/gen'
import { formatError } from '@repo/ui/utils'
import {
	type QueryClient,
	useMutation,
	useQueryClient
} from '@tanstack/react-query'
import { toast } from 'sonner'
import { makeQueryKeys } from '@/query/query-keys'

/**
 * Shared body for chat mutations that return the updated conversation and
 * only need the detail cache written plus the inbox subtree invalidated
 * (mute, add members, role change, ownership transfer, group update).
 * `useCreateConversation` stays separate: its `mutationFn` unwraps `.data` for
 * its callers, a different contract.
 */
export function useConversationWriteMutation<TInput>(
	mutationFn: (input: TInput) => Promise<{ data: ChatConversation }>
) {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn,
		onSuccess: (response) => {
			writeConversationDetail(queryClient, response.data)
			invalidateChatConversations(queryClient)
		},
		onError: (error) => toast.error(formatError(error))
	})
}

/** Refreshes the inbox subtree only (list views, search, unread count); frequent contacts and the open thread's messages/detail/readers are separate children and stay untouched. */
export function invalidateChatConversations(queryClient: QueryClient) {
	queryClient.invalidateQueries({
		queryKey: makeQueryKeys.chat.conversationList()
	})
}

export function writeConversationDetail(
	queryClient: QueryClient,
	conversation: ChatConversation
) {
	queryClient.setQueryData<ChatConversation | null>(
		makeQueryKeys.chat.conversation(conversation.id),
		conversation
	)
}
