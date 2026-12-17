import { type ChatConversation, chatForwardMessages } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { Checkbox } from '@repo/ui/checkbox'
import {
	InfiniteVirtualList,
	VirtualListSkeleton,
	VirtualListState
} from '@repo/ui/components/infinite-virtual-list'
import {
	ResponsiveDialog,
	ResponsiveDialogContent,
	ResponsiveDialogFooter,
	ResponsiveDialogHeader,
	ResponsiveDialogTitle
} from '@repo/ui/components/responsive-dialog'
import { UserAvatar } from '@repo/ui/components/user-avatar'
import { useDebouncedCallback } from '@repo/ui/hooks/use-debounced-callback'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput
} from '@repo/ui/input-group'
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemMedia,
	ItemTitle
} from '@repo/ui/item'
import { Spinner } from '@repo/ui/spinner'
import { formatError } from '@repo/ui/utils'
import {
	useInfiniteQuery,
	useMutation,
	useQueryClient,
	useSuspenseInfiniteQuery
} from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { Suspense, useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { invalidateChatConversations } from '@/modules/chat/lib/cache'
import { isGroupConversation } from '@/modules/chat/lib/conversation-rules'
import { getConversationDisplay } from '@/modules/chat/lib/labels'
import {
	CHAT_SEARCH_MAX_QUERY_LENGTH,
	MAX_FORWARD_DESTINATIONS
} from '@/modules/chat/lib/message-rules'
import {
	conversationsQueryOptions,
	forwardChatSearchQueryOptions
} from '@/modules/chat/query/query-options'

export function ForwardMessageDialog(props: {
	messageIds: string[]
	onForwarded?: () => void
	onOpenChange: (open: boolean) => void
	open: boolean
	sourceConversationId: string
}) {
	return (
		<ResponsiveDialog onOpenChange={props.onOpenChange} open={props.open}>
			<ResponsiveDialogContent className='flex h-[min(36rem,85dvh)] flex-col gap-0 overflow-hidden p-0 sm:max-w-md'>
				<ForwardDialogBody
					messageIds={props.messageIds}
					onForwarded={props.onForwarded}
					onOpenChange={props.onOpenChange}
					sourceConversationId={props.sourceConversationId}
				/>
			</ResponsiveDialogContent>
		</ResponsiveDialog>
	)
}

/** Holds search/selection state below the dialog content so every reopen starts from a clean slate. */
function ForwardDialogBody(props: {
	messageIds: string[]
	onForwarded?: () => void
	onOpenChange: (open: boolean) => void
	sourceConversationId: string
}) {
	const translation = useTranslation()
	const [input, setInput] = useState('')
	const [query, setQuery] = useState('')
	const [destinationIds, setDestinationIds] = useState(
		() => new Set<string>()
	)
	const debouncedQuery = useDebouncedCallback(setQuery, 300)
	const forwardMessages = useForwardMessages()

	function toggleDestination(conversationId: string) {
		setDestinationIds((current) => {
			const next = new Set(current)

			if (next.has(conversationId)) {
				next.delete(conversationId)
				return next
			}

			if (next.size >= MAX_FORWARD_DESTINATIONS) {
				return current
			}

			next.add(conversationId)
			return next
		})
	}

	function changeInput(value: string) {
		const trimmed = value.trim()

		setInput(value)
		if (trimmed.length === 0) {
			debouncedQuery.cancel()
			setQuery('')
			return
		}

		debouncedQuery.run(trimmed)
	}

	return (
		<>
			<ResponsiveDialogHeader className='shrink-0 border-b p-4 text-left'>
				{/* leading-8 centers the title on the primitive's absolute close
				button (top-4 + size-8 → center 32px) while keeping the header
				padding symmetric. */}
				<ResponsiveDialogTitle className='leading-8'>
					{translation.t('chat:forward.title')}
				</ResponsiveDialogTitle>
			</ResponsiveDialogHeader>
			<div className='shrink-0 px-3 py-2'>
				<InputGroup>
					<InputGroupAddon>
						<Search />
					</InputGroupAddon>
					<InputGroupInput
						aria-label={translation.t('chat:forward.search_label')}
						autoFocus
						maxLength={CHAT_SEARCH_MAX_QUERY_LENGTH}
						onChange={(event) => {
							changeInput(event.target.value)
						}}
						placeholder={translation.t(
							'chat:forward.search_placeholder'
						)}
						value={input}
					/>
				</InputGroup>
			</div>
			{/* Local boundary: the conversation list suspends when the 'all' view is not cached (e.g. opened from a filtered tab). */}
			<Suspense
				fallback={
					<VirtualListSkeleton
						className='min-h-0 flex-1 px-2 py-2'
						itemClassName='h-12'
						rows={6}
					/>
				}
			>
				<ForwardConversationList
					onToggle={toggleDestination}
					query={query}
					selectedIds={destinationIds}
					sourceConversationId={props.sourceConversationId}
				/>
			</Suspense>
			<ResponsiveDialogFooter className='shrink-0 flex-row items-center justify-between gap-2 border-t bg-popover p-3 sm:justify-between'>
				<span className='text-muted-foreground text-sm'>
					{destinationIds.size >= MAX_FORWARD_DESTINATIONS
						? translation.t('chat:forward.destination_limit', {
								count: MAX_FORWARD_DESTINATIONS
							})
						: destinationIds.size > 0 &&
							translation.t('chat:thread.selected_count', {
								count: destinationIds.size
							})}
				</span>
				<Button
					disabled={
						destinationIds.size === 0 || forwardMessages.isPending
					}
					onClick={() => {
						forwardMessages.mutate(
							{
								messageIds: props.messageIds,
								targetConversationIds:
									Array.from(destinationIds)
							},
							{
								onSuccess: () => {
									props.onForwarded?.()
									props.onOpenChange(false)
								}
							}
						)
					}}
					type='button'
				>
					{forwardMessages.isPending && <Spinner />}
					{translation.t('chat:forward.send')}
				</Button>
			</ResponsiveDialogFooter>
		</>
	)
}

function ForwardConversationList(props: {
	onToggle: (conversationId: string) => void
	query: string
	selectedIds: Set<string>
	sourceConversationId: string
}) {
	const translation = useTranslation()
	const showingSearch = props.query.length > 0
	const conversationsQuery = useSuspenseInfiniteQuery(
		conversationsQueryOptions('all')
	)
	const searchQuery = useInfiniteQuery(
		forwardChatSearchQueryOptions(props.query)
	)

	/** Forwarding back into the message's own conversation is a no-op, so drop it from the picker. */
	const items = (
		showingSearch
			? (searchQuery.data?.conversations ?? [])
			: (conversationsQuery.data?.conversations ?? [])
	).filter((conversation) => conversation.id !== props.sourceConversationId)

	return (
		<InfiniteVirtualList
			className='min-h-0 flex-1 px-2 py-2'
			empty={
				<VirtualListState className='px-2 py-6'>
					{translation.t('chat:forward.empty')}
				</VirtualListState>
			}
			estimateSize={() => 56}
			getItemKey={(conversation) => conversation.id}
			items={items}
			query={showingSearch ? searchQuery : conversationsQuery}
		>
			{(conversation) => {
				const selected = props.selectedIds.has(conversation.id)

				return (
					<ForwardConversationRow
						conversation={conversation}
						disabled={
							!selected &&
							props.selectedIds.size >= MAX_FORWARD_DESTINATIONS
						}
						onToggle={props.onToggle}
						selected={selected}
					/>
				)
			}}
		</InfiniteVirtualList>
	)
}

function ForwardConversationRow(props: {
	conversation: ChatConversation
	disabled: boolean
	onToggle: (conversationId: string) => void
	selected: boolean
}) {
	const translation = useTranslation()
	const display = getConversationDisplay(props.conversation)

	return (
		<div className='pb-1'>
			<Item
				className='cursor-pointer gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50 data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground'
				data-selected={props.selected}
				render={
					<button
						aria-pressed={props.selected}
						disabled={props.disabled}
						onClick={() => props.onToggle(props.conversation.id)}
						type='button'
					/>
				}
				size='sm'
			>
				<ItemMedia>
					<UserAvatar image={display.image} name={display.name} />
				</ItemMedia>
				<ItemContent className='min-w-0 gap-0'>
					<ItemTitle className='min-w-0 max-w-full'>
						<span className='block truncate'>{display.name}</span>
					</ItemTitle>
					{isGroupConversation(props.conversation) && (
						<ItemDescription>
							<span className='block truncate'>
								{translation.t('chat:group.members_count', {
									count: props.conversation.members.length
								})}
							</span>
						</ItemDescription>
					)}
				</ItemContent>
				<ItemActions>
					<Checkbox
						aria-hidden
						checked={props.selected}
						className='pointer-events-none'
						disabled={props.disabled}
						render={<span />}
						tabIndex={-1}
					/>
				</ItemActions>
			</Item>
		</div>
	)
}

function useForwardMessages() {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: (input: {
			messageIds: string[]
			targetConversationIds: string[]
		}) => {
			return chatForwardMessages({
				body: {
					messageIds: input.messageIds,
					targetConversationIds: input.targetConversationIds
				}
			})
		},
		onSuccess: (response) => {
			if (response.data.length === 0) {
				return
			}
			invalidateChatConversations(queryClient)
		},
		onError: (error) => toast.error(formatError(error))
	})
}
