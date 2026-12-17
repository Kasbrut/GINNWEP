import {
	type ChatConversation,
	type ChatCreateConversationData,
	type ChatMuteInput,
	chatCreateConversation,
	chatDeleteConversationForMe,
	chatRemoveConversationMember,
	chatSetConversationMute
} from '@repo/sdk/gen'
import { ResponsiveConfirmDialog } from '@repo/ui/components/responsive-dialog'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearch } from '@tanstack/react-router'
import { Bell, BellOff, LogOut, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { useMe } from '@/hooks/use-me'
import { type TKey, useTranslation } from '@/lib/i18n'
import {
	invalidateChatConversations,
	useConversationWriteMutation,
	writeConversationDetail
} from '@/modules/chat/lib/cache'
import { useCloseConversation } from '@/modules/chat/lib/conversation-navigation'
import {
	isDirectConversation,
	isGroupConversation
} from '@/modules/chat/lib/conversation-rules'
import { makeQueryKeys } from '@/query/query-keys'

/**
 * Shared confirm-and-delete flow for the two conversation menus (thread header
 * dropdown, list item context menu). Deleting the open conversation navigates
 * the thread pane home.
 */
export function ConversationDeleteDialog(props: {
	conversationId: string
	onClose: () => void
	open: boolean
}) {
	const deleteConversation = useDeleteConversation()

	return (
		<ConversationExitDialog
			confirmLabelKey='chat:thread.delete_chat'
			conversationId={props.conversationId}
			descriptionKey='chat:thread.delete_chat_description'
			onClose={props.onClose}
			onConfirm={(options) =>
				deleteConversation.mutate(
					{ conversationId: props.conversationId },
					options
				)
			}
			open={props.open}
			pending={deleteConversation.isPending}
			titleKey='chat:thread.delete_chat_title'
		/>
	)
}

export function ConversationLeaveDialog(props: {
	conversationId: string
	onClose: () => void
	open: boolean
}) {
	const currentUserId = useMe().id
	const leaveGroup = useRemoveConversationMember(props.conversationId)

	return (
		<ConversationExitDialog
			confirmLabelKey='chat:group.leave_group'
			conversationId={props.conversationId}
			descriptionKey='chat:group.leave_group_description'
			onClose={props.onClose}
			onConfirm={(options) =>
				leaveGroup.mutate({ userId: currentUserId }, options)
			}
			open={props.open}
			pending={leaveGroup.isPending}
			titleKey='chat:group.leave_group_title'
		/>
	)
}

/**
 * Confirm dialog shared by the delete and leave flows: identical shell, key, and
 * the single "close, then navigate the thread pane home if this conversation is
 * open" invariant. Callers supply their labels and the mutation trigger.
 */
function ConversationExitDialog(props: {
	confirmLabelKey: TKey
	conversationId: string
	descriptionKey: TKey
	onClose: () => void
	onConfirm: (options: { onSuccess: () => void }) => void
	open: boolean
	pending: boolean
	titleKey: TKey
}) {
	const translation = useTranslation()
	const search = useSearch({ from: '/(private)/chat' })
	const closeConversation = useCloseConversation()
	const selected = search.conversationId === props.conversationId

	return (
		<ResponsiveConfirmDialog
			cancelLabel={translation.t('common:cancel')}
			confirmLabel={translation.t(props.confirmLabelKey)}
			description={translation.t(props.descriptionKey)}
			key={search.conversationId}
			onClose={props.onClose}
			onConfirm={() => {
				props.onConfirm({
					onSuccess: () => {
						props.onClose()
						if (!selected) {
							return
						}
						closeConversation()
					}
				})
			}}
			open={props.open}
			pending={props.pending}
			title={translation.t(props.titleKey)}
		/>
	)
}

/**
 * Mute/unmute/delete items shared between the two conversation menus (thread header
 * dropdown, list item context menu), each supplying its own menu-kind primitives via
 * the render props — mirrors message/actions.tsx's MessageActionItems pattern.
 */
export function ConversationMenuItems(props: {
	conversation: ChatConversation
	mutePending: boolean
	onDelete: () => void
	onLeaveGroup: () => void
	onMute: (mute: ChatMuteInput) => void
	renderItem: (item: {
		children: ReactNode
		disabled?: boolean
		key?: string
		onClick: () => void
		variant?: 'default' | 'destructive'
	}) => ReactNode
	renderSeparator: () => ReactNode
	renderSub: (sub: { content: ReactNode; trigger: ReactNode }) => ReactNode
}) {
	const translation = useTranslation()

	return (
		<>
			{props.conversation.notificationsMuted
				? props.renderItem({
						children: (
							<>
								<Bell />
								{translation.t('chat:thread.unmute')}
							</>
						),
						disabled: props.mutePending,
						onClick: () => props.onMute({ mode: 'off' })
					})
				: props.renderSub({
						content: (
							<>
								{CONVERSATION_MUTE_PRESETS.map((preset) =>
									props.renderItem({
										children: translation.t(
											CONVERSATION_MUTE_PRESET_LABEL_KEYS[
												preset
											]
										),
										disabled: props.mutePending,
										key: preset,
										onClick: () =>
											props.onMute({
												mode: 'preset',
												preset
											})
									})
								)}
								{props.renderItem({
									children: translation.t(
										'chat:thread.mute_forever_action'
									),
									disabled: props.mutePending,
									onClick: () =>
										props.onMute({ mode: 'forever' })
								})}
							</>
						),
						trigger: (
							<>
								<BellOff />
								{translation.t('chat:thread.mute')}
							</>
						)
					})}
			{isDirectConversation(props.conversation) && (
				<>
					{props.renderSeparator()}
					{props.renderItem({
						children: (
							<>
								<Trash2 />
								{translation.t('chat:thread.delete_chat')}
							</>
						),
						disabled: props.mutePending,
						onClick: props.onDelete,
						variant: 'destructive'
					})}
				</>
			)}
			{isGroupConversation(props.conversation) && (
				<>
					{props.renderSeparator()}
					{props.renderItem({
						children: (
							<>
								<LogOut />
								{translation.t('chat:group.leave_group')}
							</>
						),
						disabled: props.mutePending,
						onClick: props.onLeaveGroup,
						variant: 'destructive'
					})}
				</>
			)}
		</>
	)
}

export function useCreateConversation() {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: async (
			input: ChatCreateConversationData['body']['data']
		) => {
			const response = await chatCreateConversation({
				body: { data: input }
			})
			return response.data
		},
		onSuccess: (conversation) => {
			writeConversationDetail(queryClient, conversation)
			invalidateChatConversations(queryClient)
		},
		onError: (error) => toast.error(formatError(error))
	})
}

export function useSetConversationMute(conversationId: string) {
	return useConversationWriteMutation((input: { mute: ChatMuteInput }) =>
		chatSetConversationMute({
			body: { data: { conversationId, mute: input.mute } }
		})
	)
}

function useDeleteConversation() {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: (input: { conversationId: string }) =>
			chatDeleteConversationForMe({
				body: { conversationId: input.conversationId }
			}),
		onSuccess: (_response, input) => {
			queryClient.removeQueries({
				queryKey: makeQueryKeys.chat.conversation(input.conversationId)
			})
			invalidateChatConversations(queryClient)
		},
		onError: (error) => toast.error(formatError(error))
	})
}

export function useRemoveConversationMember(conversationId: string) {
	const queryClient = useQueryClient()
	const currentUserId = useMe().id

	return useMutation({
		mutationFn: (input: { userId: string }) =>
			chatRemoveConversationMember({
				body: { data: { conversationId, userId: input.userId } }
			}),
		onSuccess: (_response, input) => {
			/** Removing yourself loses access to the conversation, so its caches must go, not just refresh. */
			if (input.userId === currentUserId) {
				queryClient.removeQueries({
					queryKey: makeQueryKeys.chat.conversation(conversationId)
				})
			} else {
				queryClient.invalidateQueries({
					queryKey: makeQueryKeys.chat.conversation(conversationId)
				})
			}
			invalidateChatConversations(queryClient)
		},
		onError: (error) => toast.error(formatError(error))
	})
}

const CONVERSATION_MUTE_PRESETS = ['1h', '8h', '1w'] as const
const CONVERSATION_MUTE_PRESET_LABEL_KEYS = {
	'1h': 'chat:thread.mute_1h',
	'8h': 'chat:thread.mute_8h',
	'1w': 'chat:thread.mute_1w'
} as const satisfies Record<(typeof CONVERSATION_MUTE_PRESETS)[number], TKey>
