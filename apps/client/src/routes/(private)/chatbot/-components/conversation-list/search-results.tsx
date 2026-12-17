import {
	InfiniteVirtualList,
	VirtualListState
} from '@repo/ui/components/infinite-virtual-list'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from '@/lib/i18n'
import { ConversationListItem } from '@/routes/(private)/chatbot/-components/conversation-list/item'
import { useSelectedConversationId } from '@/routes/(private)/chatbot/-components/conversation-list/navigation'
import { conversationSearchQueryOptions } from '@/routes/(private)/chatbot/-query/query-options'

export function ConversationSearchResults(props: { query: string }) {
	const translation = useTranslation()
	const selectedConversationId = useSelectedConversationId()
	const searchQuery = useInfiniteQuery(
		conversationSearchQueryOptions(props.query)
	)

	if (props.query.trim().length === 0) {
		return (
			<VirtualListState className='min-h-0 flex-1 p-6'>
				{translation.t('chatbot:list.search_empty')}
			</VirtualListState>
		)
	}

	return (
		<InfiniteVirtualList
			className='min-h-0 py-2 pr-3 pl-2'
			empty={
				<VirtualListState className='min-h-0 flex-1 p-6'>
					{translation.t('chatbot:list.search_empty')}
				</VirtualListState>
			}
			estimateSize={() => 64}
			getItemKey={(conversation) => conversation.id}
			items={searchQuery.data?.conversations ?? []}
			query={searchQuery}
		>
			{(conversation) => (
				<ConversationListItem
					checked={false}
					conversation={conversation}
					matchedMessage={conversation.matchedMessage}
					onToggleSelect={() => undefined}
					selected={conversation.id === selectedConversationId}
					selectionMode={false}
				/>
			)}
		</InfiniteVirtualList>
	)
}
