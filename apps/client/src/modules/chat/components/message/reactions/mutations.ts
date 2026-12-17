import {
	type ChatMessage,
	type ChatRemoveMessageReactionData,
	type ChatSetMessageReactionData,
	chatRemoveMessageReaction,
	chatSetMessageReaction
} from '@repo/sdk/gen'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
	type ChatMessagesData,
	getCachedMessage,
	patchMessages
} from '@/modules/chat/lib/message-cache'
import { makeQueryKeys } from '@/query/query-keys'

export function useSetMessageReaction(conversationId: string) {
	const queryClient = useQueryClient()

	return useMutation({
		mutationKey: makeQueryKeys.chat.messageReactionMutation(conversationId),
		mutationFn: (body: ChatSetMessageReactionData['body']) =>
			chatSetMessageReaction({ body }),
		onMutate: async (input) => {
			const queryKey = makeQueryKeys.chat.messages(conversationId)
			await queryClient.cancelQueries({ exact: true, queryKey })
			const previousMessage = getCachedMessage(
				queryClient,
				conversationId,
				input.messageId
			)
			queryClient.setQueryData<ChatMessagesData>(
				queryKey,
				(current) =>
					current && {
						...current,
						pages: current.pages.map((page) => ({
							...page,
							data: page.data.map((message) => {
								if (message.id !== input.messageId) {
									return message
								}

								return {
									...message,
									reactions: setMyReaction(
										message.reactions,
										input.emoji
									)
								}
							})
						}))
					}
			)
			return { previousMessage }
		},
		onSuccess: (response) => {
			patchMessages(queryClient, conversationId, [response.data])
		},
		onError: (error, _input, context) => {
			if (context?.previousMessage) {
				patchMessages(queryClient, conversationId, [
					context.previousMessage
				])
			}
			toast.error(formatError(error))
		},
		onSettled: (_data, _error, variables) => {
			queryClient.invalidateQueries({
				queryKey: makeQueryKeys.chat.messageReactions(
					conversationId,
					variables.messageId
				)
			})
		}
	})
}

export function useRemoveMessageReaction(conversationId: string) {
	const queryClient = useQueryClient()

	return useMutation({
		mutationKey: makeQueryKeys.chat.messageReactionMutation(conversationId),
		mutationFn: (body: ChatRemoveMessageReactionData['body']) =>
			chatRemoveMessageReaction({ body }),
		onMutate: async (input) => {
			const queryKey = makeQueryKeys.chat.messages(conversationId)
			await queryClient.cancelQueries({ exact: true, queryKey })
			const previousMessage = getCachedMessage(
				queryClient,
				conversationId,
				input.messageId
			)
			queryClient.setQueryData<ChatMessagesData>(
				queryKey,
				(current) =>
					current && {
						...current,
						pages: current.pages.map((page) => ({
							...page,
							data: page.data.map((message) =>
								message.id === input.messageId
									? {
											...message,
											reactions: removeMyReaction(
												message.reactions
											)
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
		},
		onError: (error, _input, context) => {
			if (context?.previousMessage) {
				patchMessages(queryClient, conversationId, [
					context.previousMessage
				])
			}
			toast.error(formatError(error))
		},
		onSettled: (_data, _error, variables) => {
			queryClient.invalidateQueries({
				queryKey: makeQueryKeys.chat.messageReactions(
					conversationId,
					variables.messageId
				)
			})
		}
	})
}

function removeMyReaction(reactions: ChatMessage['reactions']) {
	return reactions.flatMap((reaction) => {
		if (!reaction.reactedByMe) {
			return [reaction]
		}

		const count = reaction.count - 1
		return count > 0 ? [{ ...reaction, count, reactedByMe: false }] : []
	})
}

function setMyReaction(reactions: ChatMessage['reactions'], emoji: string) {
	const withoutOtherMine = reactions
		.map((reaction) => {
			if (!(reaction.reactedByMe && reaction.emoji !== emoji)) {
				return reaction
			}

			const count = reaction.count - 1
			return count > 0 ? { ...reaction, count, reactedByMe: false } : null
		})
		.filter((reaction) => reaction !== null)
	const target = withoutOtherMine.find((reaction) => reaction.emoji === emoji)

	if (!target) {
		return [{ count: 1, emoji, reactedByMe: true }, ...withoutOtherMine]
	}

	return withoutOtherMine.map((reaction) =>
		reaction.emoji === emoji
			? {
					...reaction,
					count: reaction.reactedByMe
						? reaction.count
						: reaction.count + 1,
					reactedByMe: true
				}
			: reaction
	)
}
