import {
	type ChatEditMessageData,
	type ChatMessage,
	type ChatSendMessageData,
	chatEditMessage,
	chatSendMessage
} from '@repo/sdk/gen'
import { zChatSendMessageData } from '@repo/sdk/zod'
import { formatError, raise, zodStringMaxLength } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useMe } from '@/hooks/use-me'
import { invalidateChatConversations } from '@/modules/chat/lib/cache'
import {
	type ChatMessagesData,
	getCachedMessage,
	getPendingRepliedToPreview,
	getThreadNewerCursor,
	patchMessages,
	removeMessages,
	writeMessages
} from '@/modules/chat/lib/message-cache'
import { makeQueryKeys } from '@/query/query-keys'

type ComposerSendMessageInput = Required<ChatSendMessageData['body']>['data']

const SEND_MESSAGE_VARIANTS =
	zChatSendMessageData.shape.body.shape.data.unwrap().options
export const MAX_MESSAGE_LENGTH = getContentMaxLength('text')
export const MAX_CAPTION_LENGTH = getContentMaxLength('image')

export function useSendMessage() {
	const queryClient = useQueryClient()
	const currentUserId = useMe().id

	return useMutation({
		mutationFn: (input: ComposerSendMessageInput) =>
			chatSendMessage({ body: { data: input } }),
		onMutate: async (input) => {
			/**
			 * Captured before the send settles: a thread anchored away from the
			 * live edge (jump-to-message) can't append this message across the
			 * gap, so onSuccess refetches instead of trusting the optimistic write.
			 */
			const wasAnchored =
				getThreadNewerCursor(queryClient, input.conversationId) !== null
			if (
				input.type !== 'text' ||
				input.clientMessageId === undefined ||
				input.content.length === 0
			) {
				return { wasAnchored }
			}
			const queryKey = makeQueryKeys.chat.messages(input.conversationId)
			await queryClient.cancelQueries({ exact: true, queryKey })
			const repliedToSource = input.repliedToMessageId
				? getCachedMessage(
						queryClient,
						input.conversationId,
						input.repliedToMessageId
					)
				: undefined
			writeMessages(queryClient, input.conversationId, [
				{
					clientMessageId: input.clientMessageId,
					content: input.content,
					conversationId: input.conversationId,
					createdAt: new Date().toISOString(),
					deletedAt: null,
					editedAt: null,
					entities: input.entities ?? null,
					forwarded: false,
					id: input.clientMessageId,
					media: null,
					metadata: null,
					reactions: [],
					readReceiptStatus: 'sent',
					repliedTo: repliedToSource
						? getPendingRepliedToPreview(repliedToSource)
						: null,
					repliedToMessageId: input.repliedToMessageId ?? null,
					senderId: currentUserId,
					// Generated type omits `| null`; JSDoc on ChatMessage.systemEvent
					// confirms it is null for normal text/media messages.
					systemEvent: null as unknown as ChatMessage['systemEvent'],
					type: 'text'
				}
			])
			return { wasAnchored }
		},
		onSuccess: (response, input, context) => {
			writeMessages(queryClient, input.conversationId, [response.data])
			invalidateChatConversations(queryClient)
			/**
			 * The send was made from a window anchored away from the live edge:
			 * the message lands past that window's gap, so the optimistic write was
			 * dropped and `invalidateQueries` would only re-fetch the same anchored
			 * pages (still missing it). Reset instead — the anchor is cleared by
			 * this point, so it re-seeds from the live-edge `initialPageParam` now
			 * that the server has the message, surfacing it without a manual reload.
			 */
			if (context?.wasAnchored) {
				queryClient.resetQueries({
					exact: true,
					queryKey: makeQueryKeys.chat.messages(input.conversationId)
				})
			}
		},
		onError: (error, input) => {
			/**
			 * Remove just the failed optimistic message (its id is the
			 * clientMessageId); a whole-thread snapshot restore would erase
			 * realtime messages that arrived during the in-flight window.
			 */
			if (
				input.type === 'text' &&
				input.clientMessageId !== undefined &&
				input.content.length > 0
			) {
				removeMessages(queryClient, input.conversationId, [
					input.clientMessageId
				])
			}
			/** Attachment sends surface their own inline error; text has no other surface. */
			if (input.type === 'text') {
				toast.error(formatError(error))
			}
		}
	})
}

export function useEditMessage(conversationId: string) {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: (input: {
			id: string
			content: string
			entities?: ChatEditMessageData['body']['data']['entities']
		}) =>
			chatEditMessage({
				body: {
					data: {
						id: input.id,
						content: input.content,
						entities: input.entities
					}
				}
			}),
		onMutate: async (input) => {
			const queryKey = makeQueryKeys.chat.messages(conversationId)
			await queryClient.cancelQueries({ exact: true, queryKey })
			const previousMessage = getCachedMessage(
				queryClient,
				conversationId,
				input.id
			)
			queryClient.setQueryData<ChatMessagesData>(
				queryKey,
				(current) =>
					current && {
						...current,
						pages: current.pages.map((page) => ({
							...page,
							data: page.data.map((message) =>
								message.id === input.id
									? {
											...message,
											content: input.content,
											editedAt: new Date().toISOString(),
											entities: input.entities ?? null
										}
									: message
							)
						}))
					}
			)
			return { previousMessage }
		},
		onSuccess: (response) => {
			patchMessages(queryClient, conversationId, [response.data])
			invalidateChatConversations(queryClient)
		},
		onError: (error, _input, context) => {
			toast.error(formatError(error))
			/** Restore just the edited message; a whole-thread snapshot restore would erase realtime messages that arrived mid-edit. */
			if (context?.previousMessage) {
				patchMessages(queryClient, conversationId, [
					context.previousMessage
				])
			}
		}
	})
}

function getContentMaxLength(type: ComposerSendMessageInput['type']) {
	for (const variant of SEND_MESSAGE_VARIANTS) {
		if (!variant.shape.type.safeParse(type).success) {
			continue
		}
		const content = Object.getOwnPropertyDescriptor(
			variant.shape,
			'content'
		)?.value
		const maxLength = content ? zodStringMaxLength(content) : null
		if (maxLength !== null) {
			return maxLength
		}
	}
	return raise('Chat SDK schema is missing the content length limit')
}
