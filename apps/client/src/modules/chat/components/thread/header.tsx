import type { ImagePayload } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	ResponsiveSheet,
	ResponsiveSheetContent,
	ResponsiveSheetHeader,
	ResponsiveSheetTitle
} from '@repo/ui/components/responsive-dialog'
import { UserAvatar } from '@repo/ui/components/user-avatar'
import { toDateRange } from '@repo/ui/dates'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { BellOff, ChevronLeft, Search } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from '@/lib/i18n'
import { ChatDateSearchField } from '@/modules/chat/components/date-search-field'
import { GroupInfoPanel } from '@/modules/chat/components/group/info-panel'
import {
	ChatImageViewer,
	useConversationImageFreshUrl
} from '@/modules/chat/components/image-viewer'
import { ThreadActionsMenu } from '@/modules/chat/components/thread/header-actions-menu'
import {
	useCloseConversation,
	useSelectedConversation
} from '@/modules/chat/lib/conversation-navigation'
import { isGroupConversation } from '@/modules/chat/lib/conversation-rules'
import {
	getConversationDisplay,
	getConversationMuteLabel
} from '@/modules/chat/lib/labels'

export function ThreadHeader() {
	const translation = useTranslation()
	const search = useSearch({ from: '/(private)/chat' })
	const navigate = useNavigate()
	const conversation = useSelectedConversation().conversation
	const closeConversation = useCloseConversation()
	const [groupInfoOpen, setGroupInfoOpen] = useState(false)
	const searchTriggerRef = useRef<HTMLButtonElement>(null)

	const display = getConversationDisplay(conversation)
	const titleContent = (
		<div className='min-w-0 flex-1 text-left'>
			<div className='truncate font-medium text-sm'>{display.name}</div>
			{conversation.notificationsMuted ? (
				<div className='flex min-w-0 items-center gap-1 text-muted-foreground text-xs'>
					<BellOff className='size-3 shrink-0' />
					<span className='min-w-0 truncate'>
						{getConversationMuteLabel(translation.t, conversation)}
					</span>
				</div>
			) : (
				isGroupConversation(conversation) && (
					<div className='truncate text-muted-foreground text-xs'>
						{translation.t('chat:group.members_count', {
							count: conversation.members.length
						})}
					</div>
				)
			)}
		</div>
	)

	return (
		<div className='border-border border-b'>
			<div className='flex h-13 items-center gap-2'>
				<Button
					aria-label={translation.t('chat:thread.back')}
					className='ml-1 md:hidden'
					onClick={closeConversation}
					size='icon'
					type='button'
					variant='ghost'
				>
					<ChevronLeft />
				</Button>
				<div className='flex min-w-0 flex-1 items-center gap-3 px-3 md:px-4'>
					<ThreadAvatar
						conversationId={conversation.id}
						image={display.image}
						name={display.name}
					/>
					{isGroupConversation(conversation) ? (
						<Button
							className='h-13 min-w-0 flex-1 justify-start rounded-none px-0 text-left'
							onClick={() => setGroupInfoOpen(true)}
							type='button'
							variant='ghost'
						>
							{titleContent}
						</Button>
					) : (
						titleContent
					)}
				</div>
				<div className='flex items-center gap-1 pr-2 md:pr-3'>
					<Button
						aria-controls='chat-message-search'
						aria-expanded={search.messageSearchQuery !== undefined}
						aria-label={translation.t('chat:thread.search_label')}
						onClick={() => {
							navigate({
								replace: true,
								to: '/chat',
								search: (previous) => ({
									...previous,
									messageId: undefined,
									messageSearchFrom:
										search.messageSearchQuery !== undefined
											? undefined
											: previous.messageSearchFrom,
									messageSearchQuery:
										search.messageSearchQuery !== undefined
											? undefined
											: '',
									messageSearchTo:
										search.messageSearchQuery !== undefined
											? undefined
											: previous.messageSearchTo
								})
							})
							if (search.messageSearchQuery !== undefined) {
								searchTriggerRef.current?.focus()
							}
						}}
						ref={searchTriggerRef}
						size='icon'
						type='button'
						variant={
							search.messageSearchQuery !== undefined
								? 'secondary'
								: 'ghost'
						}
					>
						<Search />
					</Button>
					<ThreadActionsMenu />
				</div>
			</div>
			{search.messageSearchQuery !== undefined && (
				<div className='px-3 pb-3 md:px-4' id='chat-message-search'>
					<ChatDateSearchField
						autoFocus
						dateRange={toDateRange(
							search.messageSearchFrom,
							search.messageSearchTo
						)}
						onClear={() => {
							navigate({
								replace: true,
								to: '/chat',
								search: (previous) => ({
									...previous,
									messageId: undefined,
									messageSearchFrom: undefined,
									messageSearchQuery: undefined,
									messageSearchTo: undefined
								})
							})
							searchTriggerRef.current?.focus()
						}}
						onDateRangeChange={(next) => {
							navigate({
								replace: true,
								to: '/chat',
								search: (previous) => ({
									...previous,
									messageId: undefined,
									messageSearchFrom: next?.from,
									messageSearchTo: next?.to
								})
							})
						}}
						onQueryChange={(query) => {
							navigate({
								replace: true,
								to: '/chat',
								search: (previous) => ({
									...previous,
									messageId: undefined,
									messageSearchQuery: query
								})
							})
						}}
						scope='thread'
						value={search.messageSearchQuery ?? ''}
					/>
				</div>
			)}
			{isGroupConversation(conversation) && (
				<ResponsiveSheet
					onOpenChange={setGroupInfoOpen}
					open={groupInfoOpen}
				>
					<ResponsiveSheetContent className='flex max-h-[85dvh] flex-col gap-0 overflow-hidden p-0 data-[side=right]:max-h-none'>
						<ResponsiveSheetHeader className='shrink-0 border-b p-4 text-left'>
							<ResponsiveSheetTitle>
								{translation.t('chat:group.info')}
							</ResponsiveSheetTitle>
						</ResponsiveSheetHeader>
						<GroupInfoPanel />
					</ResponsiveSheetContent>
				</ResponsiveSheet>
			)}
		</div>
	)
}

function ThreadAvatar(props: {
	conversationId: string
	image: ImagePayload | null | undefined
	name: string
}) {
	const translation = useTranslation()
	const getFreshUrl = useConversationImageFreshUrl(props.conversationId)

	if (!props.image) {
		return <UserAvatar image={props.image} name={props.name} />
	}

	return (
		<ChatImageViewer
			getFreshUrl={getFreshUrl}
			image={props.image}
			title={props.name}
			trigger={
				<button
					aria-label={translation.t('chat:viewer.view_image', {
						name: props.name
					})}
					className='shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
					type='button'
				>
					<UserAvatar image={props.image} name={props.name} />
				</button>
			}
		/>
	)
}
