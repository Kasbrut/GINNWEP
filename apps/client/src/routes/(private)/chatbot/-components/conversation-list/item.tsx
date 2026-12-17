import type {
	ChatbotConversation,
	ChatbotConversationSearchResult
} from '@repo/sdk/gen'
import { Checkbox } from '@repo/ui/checkbox'
import { ResponsiveConfirmDialog } from '@repo/ui/components/responsive-dialog'
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuTrigger
} from '@repo/ui/context-menu'
import { formatRecentDate } from '@repo/ui/dates'
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemMedia,
	ItemTitle
} from '@repo/ui/item'
import { cn } from '@repo/ui/utils'
import { ListChecks, Pencil, Trash2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { type TKey, useTranslation } from '@/lib/i18n'
import { ConversationGlyph } from '@/routes/(private)/chatbot/-components/conversation-glyph'
import { useDeleteConversations } from '@/routes/(private)/chatbot/-components/conversation-list/mutations'
import {
	useCloseConversation,
	useOpenConversation,
	useSelectedConversationId
} from '@/routes/(private)/chatbot/-components/conversation-list/navigation'
import { ConversationRenameDialog } from '@/routes/(private)/chatbot/-components/conversation-list/rename-dialog'
import { isOptimisticId } from '@/routes/(private)/chatbot/-lib/message-cache'

export function ConversationListItem(props: {
	checked: boolean
	conversation: ChatbotConversation
	matchedMessage?: ChatbotConversationSearchResult['matchedMessage']
	onEnterSelection?: () => void
	onToggleSelect: () => void
	selected: boolean
	selectionMode: boolean
}) {
	const translation = useTranslation()
	const openConversation = useOpenConversation()
	const title =
		props.conversation.title ?? translation.t('chatbot:list.untitled')
	// A temp id means the create is still in flight: the row shows as pending and
	// offers no navigation or context menu until the server conversation lands.
	const pending = isOptimisticId(props.conversation.id)

	const row = (
		<div className='pb-1'>
			<Item
				className={cn(
					'hover:bg-accent hover:text-accent-foreground data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground',
					pending && 'pointer-events-none opacity-60'
				)}
				data-selected={props.selected}
				render={
					<button
						aria-current={props.selected ? 'page' : undefined}
						disabled={pending}
						onClick={() => {
							if (props.selectionMode) {
								props.onToggleSelect()
								return
							}
							openConversation(props.conversation.id, {
								replace: true
							})
						}}
						type='button'
					/>
				}
				size='sm'
			>
				<ItemMedia>
					{props.selectionMode ? (
						<Checkbox
							aria-hidden
							checked={props.checked}
							className='pointer-events-none'
							render={<span />}
							tabIndex={-1}
						/>
					) : (
						<ConversationGlyph />
					)}
				</ItemMedia>
				<ItemContent className='min-w-0 overflow-hidden'>
					<ItemTitle className='block min-w-0 max-w-full truncate'>
						{title}
					</ItemTitle>
					{props.matchedMessage && (
						<ItemDescription className='min-w-0 truncate'>
							<span className='font-medium'>
								{translation.t(
									MATCH_ROLE_LABEL_KEYS[
										props.matchedMessage.role
									]
								)}
							</span>
							{`: ${props.matchedMessage.snippet}`}
						</ItemDescription>
					)}
				</ItemContent>
				<ItemActions className='flex-col items-end justify-between gap-1 self-stretch'>
					<span className='text-muted-foreground text-xs'>
						{formatRecentDate(
							new Date(props.conversation.updatedAt),
							{
								yesterday: translation.t(
									'chatbot:list.yesterday'
								)
							}
						)}
					</span>
				</ItemActions>
			</Item>
		</div>
	)

	if (pending || props.selectionMode) {
		return row
	}

	return (
		<ConversationRowActions
			conversation={props.conversation}
			onEnterSelection={props.onEnterSelection}
		>
			{row}
		</ConversationRowActions>
	)
}

function ConversationRowActions(props: {
	children: ReactNode
	conversation: ChatbotConversation
	onEnterSelection?: () => void
}) {
	const translation = useTranslation()
	const selectedConversationId = useSelectedConversationId()
	const closeConversation = useCloseConversation()
	const deleteConversations = useDeleteConversations()
	const [renameOpen, setRenameOpen] = useState(false)
	const [deleteOpen, setDeleteOpen] = useState(false)

	return (
		<>
			<ContextMenu>
				<ContextMenuTrigger render={<div className='contents' />}>
					{props.children}
				</ContextMenuTrigger>
				<ContextMenuContent className='w-48'>
					<ContextMenuItem onClick={() => setRenameOpen(true)}>
						<Pencil />
						{translation.t('chatbot:list.rename')}
					</ContextMenuItem>
					{props.onEnterSelection && (
						<ContextMenuItem onClick={props.onEnterSelection}>
							<ListChecks />
							{translation.t('chatbot:list.select')}
						</ContextMenuItem>
					)}
					<ContextMenuSeparator />
					<ContextMenuItem
						onClick={() => setDeleteOpen(true)}
						variant='destructive'
					>
						<Trash2 />
						{translation.t('chatbot:list.delete')}
					</ContextMenuItem>
				</ContextMenuContent>
			</ContextMenu>
			<ConversationRenameDialog
				conversation={props.conversation}
				onClose={() => setRenameOpen(false)}
				open={renameOpen}
			/>
			<ResponsiveConfirmDialog
				cancelLabel={translation.t('common:cancel')}
				confirmLabel={translation.t('chatbot:list.delete_confirm')}
				description={translation.t('chatbot:list.delete_description')}
				onClose={() => setDeleteOpen(false)}
				onConfirm={() => {
					// Navigate away up front: the optimistic delete removes this row,
					// unmounting the mutation observer before its onSuccess could fire,
					// so clearing the url must not depend on that callback.
					setDeleteOpen(false)
					if (selectedConversationId === props.conversation.id) {
						closeConversation()
					}
					deleteConversations.mutate({ ids: [props.conversation.id] })
				}}
				open={deleteOpen}
				pending={deleteConversations.isPending}
				title={translation.t('chatbot:list.delete_title')}
			/>
		</>
	)
}

const MATCH_ROLE_LABEL_KEYS = {
	assistant: 'chatbot:list.search_match_assistant',
	user: 'chatbot:list.search_match_user'
} as const satisfies Record<
	NonNullable<ChatbotConversationSearchResult['matchedMessage']>['role'],
	TKey
>
