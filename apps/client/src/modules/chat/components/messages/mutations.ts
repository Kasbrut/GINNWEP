import {
	chatDeleteMessagesForEveryone,
	chatDeleteMessagesForMe
} from '@repo/sdk/gen'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { invalidateChatConversations } from '@/modules/chat/lib/cache'
import {
	getCachedMessage,
	markMessagesDeletedForEveryone,
	patchMessages,
	removeMessages
} from '@/modules/chat/lib/message-cache'
import { makeQueryKeys } from '@/query/query-keys'

export function useDeleteMessages(conversationId: string) {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: async (input: {
			target: 'for-me' | 'for-everyone'
			ids: string[]
		}) => {
			if (input.target === 'for-me') {
				await chatDeleteMessagesForMe({ body: { ids: input.ids } })
				return { messages: [], target: input.target }
			}

			const response = await chatDeleteMessagesForEveryone({
				body: { ids: input.ids }
			})
			return { messages: response.data, target: input.target }
		},
		onMutate: async (input) => {
			const queryKey = makeQueryKeys.chat.messages(conversationId)
			await queryClient.cancelQueries({ exact: true, queryKey })
			const previousMessages = input.ids.flatMap((id) => {
				const message = getCachedMessage(
					queryClient,
					conversationId,
					id
				)
				return message ? [message] : []
			})

			if (input.target === 'for-me') {
				removeMessages(queryClient, conversationId, input.ids)
			} else {
				markMessagesDeletedForEveryone(
					queryClient,
					conversationId,
					input.ids
				)
			}

			return { previousMessages }
		},
		onError: (error, input, context) => {
			if (input.target === 'for-everyone' && context) {
				patchMessages(
					queryClient,
					conversationId,
					context.previousMessages
				)
			} else {
				/** Rows removed for-me cannot be patched back into their pages; a scoped refetch restores them without touching realtime arrivals. */
				queryClient.invalidateQueries({
					exact: true,
					queryKey: makeQueryKeys.chat.messages(conversationId)
				})
			}
			toast.error(formatError(error))
		},
		onSuccess: (result) => {
			if (result.target === 'for-everyone') {
				patchMessages(queryClient, conversationId, result.messages)
			}
		},
		onSettled: () => {
			invalidateChatConversations(queryClient)
		}
	})
}
