import type { ChatMessage } from '@repo/sdk/gen'
import {
	InfiniteVirtualList,
	VirtualListState
} from '@repo/ui/components/infinite-virtual-list'
import {
	dateToEndOfDayIso,
	dateToStartOfDayIso,
	formatLocaleDate
} from '@repo/ui/dates'
import { Item, ItemContent, ItemDescription, ItemTitle } from '@repo/ui/item'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useSearch } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useTranslation } from '@/lib/i18n'
import { ConversationListItem } from '@/modules/chat/components/conversation-list/item'
import { useOpenConversation } from '@/modules/chat/lib/conversation-navigation'
import { MESSAGE_TYPE_LABEL_KEYS } from '@/modules/chat/lib/labels'
import { conversationSearchQueryOptions } from '@/modules/chat/query/query-options'

export function ConversationSearchResults() {
	const translation = useTranslation()
	const routeSearch = useSearch({ from: '/(private)/chat' })
	const query = routeSearch.conversationSearchQuery ?? ''
	const searchQuery = useInfiniteQuery(
		conversationSearchQueryOptions(query, {
			fromDate: dateToStartOfDayIso(routeSearch.conversationSearchFrom),
			toDate: dateToEndOfDayIso(routeSearch.conversationSearchTo)
		})
	)

	if (query.trim().length === 0) {
		return (
			<VirtualListState className='min-h-0 flex-1 p-6'>
				{translation.t('chat:people.search_empty')}
			</VirtualListState>
		)
	}

	const conversationResults =
		(searchQuery.data?.conversations ?? []).length === 0 ? null : (
			<>
				<SearchSectionTitle>
					{translation.t('chat:people.search_conversations')}
				</SearchSectionTitle>
				{(searchQuery.data?.conversations ?? []).map((conversation) => (
					<ConversationListItem
						conversation={conversation}
						key={conversation.id}
						selected={
							conversation.id === routeSearch.conversationId
						}
					/>
				))}
			</>
		)

	if (
		conversationResults &&
		(searchQuery.data?.messages ?? []).length === 0 &&
		!(searchQuery.isPending || searchQuery.isError)
	) {
		return (
			<div className='min-h-0 flex-1 overflow-auto py-2 pr-3 pl-2'>
				{conversationResults}
			</div>
		)
	}

	return (
		<InfiniteVirtualList
			className='min-h-0 py-2 pr-3 pl-2'
			empty={
				<VirtualListState className='min-h-0 flex-1 p-6'>
					{translation.t('chat:people.search_empty')}
				</VirtualListState>
			}
			estimateSize={() => {
				return 64
			}}
			getItemKey={(message) => message.id}
			header={
				<>
					{conversationResults}
					{(searchQuery.data?.messages ?? []).length > 0 && (
						<SearchSectionTitle>
							{translation.t('chat:people.search_messages')}
						</SearchSectionTitle>
					)}
				</>
			}
			items={searchQuery.data?.messages ?? []}
			query={searchQuery}
			skeleton={
				<VirtualListState className='min-h-0 flex-1 p-6'>
					{translation.t('chat:people.search_loading')}
				</VirtualListState>
			}
		>
			{(message) => <MessageListItem message={message} />}
		</InfiniteVirtualList>
	)
}

function SearchSectionTitle(props: { children: ReactNode }) {
	return (
		<div className='px-2 pt-3 pb-1 font-medium text-muted-foreground text-xs uppercase tracking-wide'>
			{props.children}
		</div>
	)
}

function MessageListItem(props: { message: ChatMessage }) {
	const translation = useTranslation()
	const openConversation = useOpenConversation()
	const preview = translation.t(MESSAGE_TYPE_LABEL_KEYS[props.message.type])

	return (
		<div className='pb-1'>
			<Item
				className='cursor-pointer text-left hover:bg-accent hover:text-accent-foreground active:bg-accent active:text-accent-foreground'
				render={
					<button
						onClick={() => {
							openConversation(props.message.conversationId, {
								messageId: props.message.id
							})
						}}
						type='button'
					/>
				}
				size='sm'
			>
				<ItemContent className='min-w-0'>
					<ItemTitle className='min-w-0 max-w-full'>
						<span className='block truncate'>
							{translation.t('chat:thread.message')}
						</span>
					</ItemTitle>
					<ItemDescription className='flex min-w-0 items-center gap-2'>
						<span className='shrink-0 text-muted-foreground text-xs'>
							{formatLocaleDate(props.message.createdAt, 'P p')}
						</span>
						<span className='min-w-0 truncate'>
							{props.message.content || preview}
						</span>
					</ItemDescription>
				</ItemContent>
			</Item>
		</div>
	)
}
