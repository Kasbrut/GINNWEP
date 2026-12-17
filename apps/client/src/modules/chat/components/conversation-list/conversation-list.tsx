import type { ChatListConversationsData } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	InfiniteVirtualList,
	VirtualListState
} from '@repo/ui/components/infinite-virtual-list'
import { toDateRange } from '@repo/ui/dates'
import { Skeleton } from '@repo/ui/skeleton'
import { useQuery, useSuspenseInfiniteQuery } from '@tanstack/react-query'
import { CatchBoundary, useNavigate, useSearch } from '@tanstack/react-router'
import { type ReactNode, Suspense } from 'react'
import type { TKey } from '@/lib/i18n'
import { useTranslation } from '@/lib/i18n'
import { ConversationListItem } from '@/modules/chat/components/conversation-list/item'
import { NewChatPopover } from '@/modules/chat/components/conversation-list/new-chat-popover'
import { ConversationSearchResults } from '@/modules/chat/components/conversation-list/search-results'
import { ChatDateSearchField } from '@/modules/chat/components/date-search-field'
import {
	conversationsQueryOptions,
	unreadCountQueryOptions
} from '@/modules/chat/query/query-options'

export function ChatConversationListShell() {
	const search = useSearch({ from: '/(private)/chat' })

	return (
		<div className='grid h-full min-h-0 min-w-0 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden'>
			<ConversationListHeader />
			{/* The key is load-bearing: it both resets the CatchBoundary (whose getResetKey is a constant) after a failed view/search and resets list scroll on view or query change. */}
			<ListBoundary
				key={[
					search.view,
					search.conversationSearchQuery ?? '',
					search.conversationSearchFrom?.toISOString() ?? '',
					search.conversationSearchTo?.toISOString() ?? ''
				].join('|')}
			>
				{(search.conversationSearchQuery ?? '').length > 0 ? (
					<ConversationSearchResults />
				) : (
					<ConversationListBody />
				)}
			</ListBoundary>
		</div>
	)
}

function ConversationListHeader() {
	const translation = useTranslation()
	const search = useSearch({ from: '/(private)/chat' })
	const navigate = useNavigate()
	/** Non-suspense on purpose: the unread badge simply stays absent until the count arrives. */
	const unreadCountQuery = useQuery(unreadCountQueryOptions())

	return (
		<div className='flex flex-col gap-2 border-border border-b px-3 py-2.5 md:px-4'>
			<div className='flex items-center justify-between gap-2'>
				<h2 className='min-w-0 truncate font-heading font-semibold text-xl'>
					{translation.t('chat:people.title')}
				</h2>
				<NewChatPopover />
			</div>
			<ChatDateSearchField
				dateRange={toDateRange(
					search.conversationSearchFrom,
					search.conversationSearchTo
				)}
				onClear={() => {
					navigate({
						replace: true,
						to: '/chat',
						search: (previous) => ({
							...previous,
							conversationSearchFrom: undefined,
							conversationSearchQuery: undefined,
							conversationSearchTo: undefined
						})
					})
				}}
				onDateRangeChange={(next) => {
					navigate({
						replace: true,
						to: '/chat',
						search: (previous) => ({
							...previous,
							conversationSearchFrom: next?.from,
							conversationSearchTo: next?.to
						})
					})
				}}
				onQueryChange={(query) => {
					navigate({
						replace: true,
						to: '/chat',
						search: (previous) => ({
							...previous,
							conversationSearchQuery: query || undefined
						})
					})
				}}
				scope='people'
				value={search.conversationSearchQuery ?? ''}
			/>
			<fieldset className='flex flex-wrap items-center gap-2'>
				<legend className='sr-only'>
					{translation.t('chat:people.title')}
				</legend>
				{CONVERSATION_VIEWS.map((value) => (
					<Button
						aria-pressed={search.view === value}
						key={value}
						onClick={() => {
							navigate({
								replace: true,
								to: '/chat',
								search: (previous) => ({
									...previous,
									view: value
								})
							})
						}}
						size='sm'
						type='button'
						variant={search.view === value ? 'default' : 'outline'}
					>
						{translation.t(CONVERSATION_VIEW_LABEL_KEYS[value])}
						{value === 'unread' &&
							(unreadCountQuery.data?.perConversation.length ??
								0) > 0 &&
							` ${unreadCountQuery.data?.perConversation.length ?? 0}`}
					</Button>
				))}
			</fieldset>
		</div>
	)
}

function ConversationListBody() {
	const translation = useTranslation()
	const search = useSearch({ from: '/(private)/chat' })
	const conversationsQuery = useSuspenseInfiniteQuery(
		conversationsQueryOptions(search.view)
	)

	return (
		<InfiniteVirtualList
			className='min-h-0 py-2 pr-3 pl-2'
			empty={
				<VirtualListState className='min-h-0 flex-1 p-6'>
					{translation.t('chat:people.empty_title')}
				</VirtualListState>
			}
			estimateSize={() => 64}
			getItemKey={(conversation) => conversation.id}
			items={conversationsQuery.data.conversations}
			query={conversationsQuery}
		>
			{(conversation) => (
				<ConversationListItem
					conversation={conversation}
					selected={conversation.id === search.conversationId}
				/>
			)}
		</InfiniteVirtualList>
	)
}

function ListBoundary(props: { children: ReactNode }) {
	return (
		<CatchBoundary
			errorComponent={ConversationListError}
			getResetKey={() => 'conversation-list'}
		>
			<Suspense fallback={<ConversationRowsSkeleton />}>
				{props.children}
			</Suspense>
		</CatchBoundary>
	)
}

function ConversationListError(_props: { error: unknown }) {
	const translation = useTranslation()

	return (
		<VirtualListState className='min-h-0 flex-1 p-6' tone='destructive'>
			{translation.t('shared:infinite_virtual_list.error')}
		</VirtualListState>
	)
}

function ConversationRowsSkeleton() {
	return (
		<div className='flex min-h-0 flex-1 flex-col overflow-hidden py-2 pr-3 pl-2'>
			{Array.from(
				{ length: 9 },
				(_, index) => `conversation-skeleton-${index}`
			).map((key) => (
				<div className='pb-1' key={key}>
					<div className='flex min-h-16 items-center gap-3 rounded-md px-2 py-2'>
						<Skeleton className='size-10 shrink-0 rounded-full' />
						<div className='grid min-w-0 flex-1 gap-2'>
							<Skeleton className='h-3.5 w-40' />
							<Skeleton className='h-3 w-52 max-w-full' />
						</div>
						<Skeleton className='h-2.5 w-10 shrink-0 self-start' />
					</div>
				</div>
			))}
		</div>
	)
}

const CONVERSATION_VIEWS = [
	'all',
	'unread',
	'groups',
	'direct'
] as const satisfies NonNullable<
	ChatListConversationsData['body']['filters']
>['view'][]
const CONVERSATION_VIEW_LABEL_KEYS = {
	all: 'chat:people.filter_all',
	direct: 'chat:people.filter_direct',
	groups: 'chat:people.filter_groups',
	unread: 'chat:people.filter_unread'
} as const satisfies Record<(typeof CONVERSATION_VIEWS)[number], TKey>
