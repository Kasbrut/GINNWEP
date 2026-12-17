import {
	assetsCreateAssets,
	type ChatConversation,
	type ChatConversationMemberSummary
} from '@repo/sdk/gen'
import {
	zChatAddConversationMembersData,
	zChatCreateConversationData
} from '@repo/sdk/zod'
import type { FileMeta } from '@repo/ui/hooks/use-upload'
import { raise, zodArrayMaxLength } from '@repo/ui/utils'

export const GROUP_CONVERSATION_DATA =
	zChatCreateConversationData.shape.body.shape.data.options[1].shape
/** Backend single-address email schema (stricter than `z.email()`); the picker validates free-typed entries with it so they can't pass the row yet 400 on submit. */
export const CONTACT_EMAIL_SCHEMA =
	zChatCreateConversationData.shape.body.shape.data.options[0].shape.peerEmail
export const CREATE_GROUP_MEMBER_LIMIT =
	zodArrayMaxLength(GROUP_CONVERSATION_DATA.memberEmails) ??
	raise('Chat SDK schema is missing the member limit')
export const ADD_GROUP_MEMBERS_MEMBER_LIMIT =
	zodArrayMaxLength(
		zChatAddConversationMembersData.shape.body.shape.data.shape.memberEmails
	) ?? raise('Chat SDK schema is missing the member limit')

/** Shared `AvatarUploadField` `presign` for the group create form and group settings: both request a `group_avatar`-scoped asset. */
export async function presignGroupAvatar(file: FileMeta) {
	const response = await assetsCreateAssets({
		body: {
			data: {
				fileName: file.name,
				mimeType: file.type,
				sizeInBytes: file.size,
				scope: 'group_avatar'
			}
		}
	})
	return {
		upload: response.data.upload,
		backendId: response.data.id
	}
}

export function isGroupConversation(
	conversation: ChatConversation
): conversation is ChatConversation & { type: 'group' } {
	return conversation.type === 'group'
}

export function isDirectConversation(
	conversation: ChatConversation
): conversation is ChatConversation & { type: 'direct' } {
	return conversation.type === 'direct'
}

export function getCurrentMemberRole(
	conversation: ChatConversation,
	currentUserId: string
) {
	return conversation.members.find(
		(member) => member.userId === currentUserId
	)?.role
}

export function canManageGroupMembers(
	role: ChatConversationMemberSummary['role'] | undefined
) {
	return role === 'owner' || role === 'admin'
}

export function getGroupMemberPermissions(
	currentUserRole: ChatConversationMemberSummary['role'] | undefined,
	member: ChatConversationMemberSummary,
	currentUserId: string
) {
	const canTarget =
		canManageGroupMembers(currentUserRole) &&
		member.userId !== currentUserId &&
		member.role !== 'owner'
	return {
		canTarget,
		canTransferOwnership: currentUserRole === 'owner' && canTarget
	}
}

export function compareGroupMembersByRole(
	a: ChatConversationMemberSummary,
	b: ChatConversationMemberSummary
) {
	return roleRank(a.role) - roleRank(b.role)
}

function roleRank(role: ChatConversationMemberSummary['role']) {
	return ['owner', 'admin', 'member'].indexOf(role)
}
