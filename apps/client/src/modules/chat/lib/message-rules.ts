import type { ChatConversation, ChatMessage } from '@repo/sdk/gen'
import {
	zChatDeleteMessagesForMeData,
	zChatForwardMessagesData,
	zChatSearchData
} from '@repo/sdk/zod'
import {
	raise,
	zodArrayMaxLength,
	zodNumberMaxValue,
	zodStringMaxLength
} from '@repo/ui/utils'

/** Bulk selection feeds both delete (max 100 ids) and forward (max 20); selection stops at the larger cap and forwarding is gated at its own. */
export const MAX_SELECTED_MESSAGES =
	zodArrayMaxLength(zChatDeleteMessagesForMeData.shape.body.shape.ids) ??
	raise('Chat SDK schema is missing the delete-for-me id limit')
export const MAX_FORWARD_MESSAGES =
	zodArrayMaxLength(zChatForwardMessagesData.shape.body.shape.messageIds) ??
	raise('Chat SDK schema is missing the forward message limit')
export const MAX_FORWARD_DESTINATIONS =
	zodArrayMaxLength(
		zChatForwardMessagesData.shape.body.shape.targetConversationIds
	) ?? raise('Chat SDK schema is missing the forward destination limit')
export const CHAT_SEARCH_MESSAGES_LIMIT =
	zodNumberMaxValue(zChatSearchData.shape.body.shape.messagesLimit) ??
	raise('Chat SDK schema is missing the search messages limit')
export const CHAT_SEARCH_MAX_QUERY_LENGTH =
	zodStringMaxLength(zChatSearchData.shape.body.shape.query) ??
	raise('Chat SDK schema is missing the search query maximum length')

export function isDeletedMessage(message: { deletedAt: string | null }) {
	return message.deletedAt !== null
}

export function isActiveMessage(message: { deletedAt: string | null }) {
	return !isDeletedMessage(message)
}

export function isUserMessage(message: { type: ChatMessage['type'] }) {
	return message.type !== 'system'
}

/**
 * An optimistic, not-yet-sent message: its id is the client-generated `clientMessageId` (a UUID), whereas a
 * server message has a distinct ULID id. Such a temp must stay non-interactive and out of id-ordered logic.
 */
export function isPendingMessage(message: ChatMessage) {
	return (
		message.clientMessageId !== null &&
		message.id === message.clientMessageId
	)
}

export function isSelectableMessage(message: ChatMessage) {
	return !isPendingMessage(message) && isActiveMessage(message)
}

export function canShowReplyPreview(
	message: ChatMessage
): message is ChatMessage & {
	repliedTo: NonNullable<ChatMessage['repliedTo']>
} {
	return isActiveMessage(message) && message.repliedTo !== null
}

export function canShowMessageMedia(
	message: ChatMessage
): message is ChatMessage & { media: NonNullable<ChatMessage['media']> } {
	return message.media !== null
}

export function canShowForwardedIndicator(message: ChatMessage) {
	return isActiveMessage(message) && message.forwarded
}

export function canShowReadReceipt(message: ChatMessage, isOwn: boolean) {
	return isOwn && isActiveMessage(message)
}

export function hasVisibleReactions(message: ChatMessage) {
	return message.reactions.length > 0
}

export function hasReactedWith(
	reactions: ChatMessage['reactions'],
	emoji: string
) {
	return reactions.some(
		(reaction) => reaction.emoji === emoji && reaction.reactedByMe
	)
}

/** Read-receipt ticks render only on your own last message, never on system or deleted ones. */
export function getOwnLastMessageReceiptStatus(
	conversation: ChatConversation,
	userId: string
) {
	const message = conversation.lastMessage
	if (
		message === null ||
		message.senderId !== userId ||
		!isUserMessage(message) ||
		isDeletedMessage(message)
	) {
		return null
	}

	return message.readReceiptStatus
}

/**
 * Edit and delete-for-everyone windows mirror the backend env defaults
 * (`chat.editWindowMinutes` / `chat.deleteWindowMinutes`). The SDK stays authoritative and
 * rejects late attempts; the client only hides the actions once the window closes so old
 * messages stop offering them. Keep these in sync if the backend config changes — they are
 * not exposed through the SDK schema.
 */
export const CHAT_EDIT_WINDOW_MINUTES = 15
export const CHAT_DELETE_FOR_EVERYONE_WINDOW_MINUTES = 60

function isWithinWindow(createdAt: string, windowMinutes: number) {
	return Date.now() - new Date(createdAt).getTime() < windowMinutes * 60_000
}

export function canEditMessage(message: ChatMessage, currentUserId: string) {
	return (
		!isPendingMessage(message) &&
		message.senderId === currentUserId &&
		(message.type === 'text' ||
			message.type === 'image' ||
			message.type === 'video') &&
		isActiveMessage(message) &&
		isWithinWindow(message.createdAt, CHAT_EDIT_WINDOW_MINUTES)
	)
}

export function canDeleteForEveryone(
	message: ChatMessage,
	currentUserId: string
) {
	return (
		message.senderId === currentUserId &&
		isUserMessage(message) &&
		isActiveMessage(message) &&
		isWithinWindow(
			message.createdAt,
			CHAT_DELETE_FOR_EVERYONE_WINDOW_MINUTES
		)
	)
}

/** Counts toward unread/read-receipt tracking: a message from someone else that is not a system notice. */
export function isIncomingMessage(message: ChatMessage, currentUserId: string) {
	return message.senderId !== currentUserId && isUserMessage(message)
}

/**
 * Consecutive non-system messages from one sender render as a group — a single tail on the last bubble and a
 * single avatar/name on the first. Grouping is sequence-based (sender only); day boundaries split groups via
 * the date separator, and a message from anyone else breaks the run.
 */
export function isMessageGroupedWith(
	previous: ChatMessage | undefined,
	message: ChatMessage
) {
	return (
		previous !== undefined &&
		previous.type !== 'system' &&
		message.type !== 'system' &&
		message.senderId === previous.senderId
	)
}
