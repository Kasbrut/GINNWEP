import type { ChatListMessagesResponse, ChatMessage } from '@repo/sdk/gen'
import type { InfiniteData, QueryClient } from '@tanstack/react-query'
import { makeQueryKeys } from '@/query/query-keys'

export type ChatMessagesData = InfiniteData<ChatListMessagesResponse>

/**
 * The newest loaded page always sits at `pages[0]` (see `messageListQueryOptions`).
 * A non-null `newerCursor` there means the thread window is anchored away from
 * the live edge — newer messages exist beyond what is loaded — so appends and
 * mark-as-read must be suppressed until the window catches up to the present.
 */
export function getThreadNewerCursor(
	queryClient: QueryClient,
	conversationId: string
) {
	return (
		queryClient.getQueryData<ChatMessagesData>(
			makeQueryKeys.chat.messages(conversationId)
		)?.pages[0]?.meta.newerCursor ?? null
	)
}

export function getPendingRepliedToPreview(message: ChatMessage) {
	return {
		content: message.content,
		createdAt: message.createdAt,
		id: message.id,
		isDeleted: message.deletedAt !== null,
		senderId: message.senderId,
		type: message.type
	} satisfies NonNullable<ChatMessage['repliedTo']>
}

export function getCachedMessage(
	queryClient: QueryClient,
	conversationId: string,
	messageId: string
) {
	const current = queryClient.getQueryData<ChatMessagesData>(
		makeQueryKeys.chat.messages(conversationId)
	)

	for (const page of current?.pages ?? []) {
		const message = page.data.find((item) => item.id === messageId)
		if (message) {
			return message
		}
	}

	return undefined
}

function reconcileMessagePages(
	pages: ChatMessagesData['pages'],
	messages: ChatMessage[]
) {
	const byId = new Map(messages.map((message) => [message.id, message]))
	const byClientId = new Map(
		messages.flatMap((message) =>
			message.clientMessageId === null
				? []
				: [[message.clientMessageId, message] as const]
		)
	)
	const consumed = new Set<string>()
	const nextPages = pages.map((page) => ({
		...page,
		data: page.data.map((message) => {
			const idReplacement = byId.get(message.id)
			const clientReplacement =
				message.clientMessageId === null
					? undefined
					: byClientId.get(message.clientMessageId)
			const replacement = idReplacement ?? clientReplacement
			if (!replacement) {
				return message
			}
			consumed.add(replacement.id)
			return replacement
		})
	}))

	return { consumed, pages: nextPages }
}

function upsertMessages(
	current: ChatMessagesData | undefined,
	messages: ChatMessage[]
) {
	const newestPage = current?.pages[0]

	if (!(current && newestPage)) {
		return current
	}

	const reconciled = reconcileMessagePages(current.pages, messages)
	const fresh = messages.filter(
		(message) => !reconciled.consumed.has(message.id)
	)

	if (fresh.length === 0) {
		return { ...current, pages: reconciled.pages }
	}

	return {
		...current,
		pages: [
			{
				...reconciled.pages[0],
				data: [...reconciled.pages[0].data, ...fresh],
				meta: {
					...reconciled.pages[0].meta,
					total: reconciled.pages[0].meta.total + fresh.length
				}
			},
			...reconciled.pages.slice(1)
		]
	}
}

export function writeMessages(
	queryClient: QueryClient,
	conversationId: string,
	messages: ChatMessage[]
) {
	queryClient.setQueryData<ChatMessagesData>(
		makeQueryKeys.chat.messages(conversationId),
		(current) => {
			if (
				current?.pages[0] &&
				current.pages[0].meta.newerCursor !== null
			) {
				return {
					...current,
					pages: reconcileMessagePages(current.pages, messages).pages
				}
			}

			return upsertMessages(current, messages)
		}
	)
}

export function patchMessages(
	queryClient: QueryClient,
	conversationId: string,
	messages: ChatMessage[]
) {
	const byId = new Map(messages.map((message) => [message.id, message]))

	queryClient.setQueryData<ChatMessagesData>(
		makeQueryKeys.chat.messages(conversationId),
		(current) =>
			current && {
				...current,
				pages: current.pages.map((page) => ({
					...page,
					data: page.data.map((message) => {
						const replacement = byId.get(message.id)
						if (replacement) {
							return replacement
						}
						/** A patched message may be quoted by others; re-project its embedded preview so replies reflect edits and deletions. */
						const patchedRepliedTo = message.repliedTo
							? byId.get(message.repliedTo.id)
							: undefined
						return patchedRepliedTo
							? {
									...message,
									repliedTo:
										getPendingRepliedToPreview(
											patchedRepliedTo
										)
								}
							: message
					})
				}))
			}
	)
}

export function removeMessages(
	queryClient: QueryClient,
	conversationId: string,
	messageIds: string[]
) {
	const removedIds = new Set(messageIds)

	queryClient.setQueryData<ChatMessagesData>(
		makeQueryKeys.chat.messages(conversationId),
		(current) => {
			if (!current) {
				return current
			}

			const removedCount = current.pages.reduce(
				(count, page) =>
					count +
					page.data.filter((message) => removedIds.has(message.id))
						.length,
				0
			)

			if (removedCount === 0) {
				return current
			}

			return {
				...current,
				pages: current.pages.map((page) => ({
					...page,
					data: page.data.filter(
						(message) => !removedIds.has(message.id)
					),
					meta: {
						...page.meta,
						total: Math.max(0, page.meta.total - removedCount)
					}
				}))
			}
		}
	)
}

export function markMessagesDeletedForEveryone(
	queryClient: QueryClient,
	conversationId: string,
	messageIds: string[]
) {
	const deletedIds = new Set(messageIds)
	const deletedAt = new Date().toISOString()

	queryClient.setQueryData<ChatMessagesData>(
		makeQueryKeys.chat.messages(conversationId),
		(current) =>
			current && {
				...current,
				pages: current.pages.map((page) => ({
					...page,
					data: page.data.map((message) => {
						if (deletedIds.has(message.id)) {
							return {
								...message,
								content: '',
								deletedAt,
								entities: null,
								media: null,
								reactions: []
							}
						}
						/** A quoted message may be among those deleted; blank its embedded preview so the reply banner shows the deleted state without waiting for the server echo. */
						return message.repliedTo &&
							deletedIds.has(message.repliedTo.id)
							? {
									...message,
									repliedTo: {
										...message.repliedTo,
										content: '',
										isDeleted: true
									}
								}
							: message
					})
				}))
			}
	)
}
