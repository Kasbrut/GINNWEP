import type { ChatConversation, ChatMessage } from '@repo/sdk/gen'
import { formatLocaleDate } from '@repo/ui/dates'
import type { TFunction, TKey } from '@/lib/i18n'
import { isGroupConversation } from '@/modules/chat/lib/conversation-rules'

export const MESSAGE_TYPE_LABEL_KEYS = {
	audio: 'chat:thread.audio_message',
	image: 'chat:thread.image_message',
	system: 'chat:thread.message',
	text: 'chat:thread.message',
	video: 'chat:thread.video_message'
} as const satisfies Record<ChatMessage['type'], TKey>

export function getReplyPreviewDisplay(
	conversation: ChatConversation,
	message: Pick<ChatMessage, 'content' | 'senderId' | 'type'> & {
		isDeleted?: boolean
	},
	t: TFunction
) {
	const fallback = t(MESSAGE_TYPE_LABEL_KEYS[message.type])

	return {
		content: message.isDeleted
			? t('chat:thread.deleted_message')
			: message.content || fallback,
		senderName: getMemberName(conversation, message.senderId, t)
	}
}

export const GROUP_ROLE_LABEL_KEYS = {
	admin: 'chat:group.roles.admin',
	member: 'chat:group.roles.member',
	owner: 'chat:group.roles.owner'
} as const satisfies Record<'admin' | 'member' | 'owner', TKey>

function findMember(conversation: ChatConversation, userId: string) {
	return conversation.members.find((member) => member.userId === userId)
}

function getMemberName(
	conversation: ChatConversation,
	userId: string,
	t: TFunction
) {
	return (
		findMember(conversation, userId)?.user.name ??
		t('chat:thread.unknown_member')
	)
}

/** Resolves a sender's display name and avatar in a single member lookup for per-message render paths. */
export function getMemberIdentity(
	conversation: ChatConversation,
	userId: string,
	t: TFunction
) {
	const member = findMember(conversation, userId)
	return {
		image: member?.user.image ?? null,
		name: member?.user.name ?? t('chat:thread.unknown_member')
	}
}

export function getConversationDisplay(conversation: ChatConversation) {
	return {
		name: conversation.name ?? conversation.peer?.name ?? '',
		image: isGroupConversation(conversation)
			? conversation.image
			: conversation.peer?.image
	}
}

/** Callers render the mute label only for muted conversations. */
export function getConversationMuteLabel(
	t: TFunction,
	conversation: ChatConversation
) {
	return conversation.mutedUntil
		? t('chat:thread.muted_until', {
				date: formatLocaleDate(conversation.mutedUntil, 'Pp')
			})
		: t('chat:thread.muted_forever')
}

export function getSystemMessageLabel(
	t: TFunction,
	message: {
		senderId: string
		systemEvent: ChatMessage['systemEvent']
		metadata?: ChatMessage['metadata']
	},
	conversation: ChatConversation
) {
	const actor = findMember(conversation, message.senderId)?.user.name
	const actorName = actor ?? t('chat:thread.unknown_member')
	const targetName =
		(message.metadata?.targetUserId
			? findMember(conversation, message.metadata.targetUserId)?.user.name
			: undefined) ?? t('chat:thread.unknown_member')
	const roleName = t(
		GROUP_ROLE_LABEL_KEYS[message.metadata?.role ?? 'member']
	)

	switch (message.systemEvent) {
		case 'group_created':
			return t('chat:thread.system.group_created', {
				name: actorName
			})
		case 'conversation_renamed':
			return t('chat:thread.system.conversation_renamed', {
				name: actorName,
				title: message.metadata?.name ?? t('chat:group.default_name')
			})
		case 'conversation_icon_updated':
			return t('chat:thread.system.conversation_icon_updated', {
				name: actorName
			})
		case 'member_added':
			return t('chat:thread.system.member_added', {
				name: actorName,
				target: targetName
			})
		case 'member_removed':
			return t('chat:thread.system.member_removed', {
				name: actorName,
				target: targetName
			})
		case 'member_left':
			return actor
				? t('chat:thread.member_left', { name: actor })
				: t('chat:thread.unknown_member_left')
		case 'member_role_changed':
			return t('chat:thread.system.member_role_changed', {
				name: actorName,
				role: roleName,
				target: targetName
			})
		case 'ownership_transferred':
			return t('chat:thread.system.ownership_transferred', {
				name: actorName,
				target: targetName
			})
		default: {
			const event: never = message.systemEvent
			throw new Error(`Unhandled chat system event: ${event}`)
		}
	}
}
