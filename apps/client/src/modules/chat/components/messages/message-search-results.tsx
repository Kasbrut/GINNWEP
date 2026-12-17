import { Button } from '@repo/ui/button'
import { InfiniteVirtualList } from '@repo/ui/components/infinite-virtual-list'
import { dateToEndOfDayIso, dateToStartOfDayIso } from '@repo/ui/dates'
import { raise } from '@repo/ui/utils'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useSearch } from '@tanstack/react-router'
import { useTranslation } from '@/lib/i18n'
import { ThreadMessageRow } from '@/modules/chat/components/message/row'
import {
	ChatEmpty,
	MessageThreadSkeleton
} from '@/modules/chat/components/messages/empty-thread'
import { useJumpToMessage } from '@/modules/chat/lib/conversation-navigation'
import { messageSearchQueryOptions } from '@/modules/chat/query/query-options'

export function MessageSearchResults() {
	const translation = useTranslation()
	const search = useSearch({ from: '/(private)/chat' })
	const jumpToMessage = useJumpToMessage()
	const conversationId =
		search.conversationId ?? raise('Chat conversation id is not selected')
	const messageSearchQuery = useInfiniteQuery(
		messageSearchQueryOptions(
			conversationId,
			search.messageSearchQuery ?? '',
			dateToStartOfDayIso(search.messageSearchFrom),
			dateToEndOfDayIso(search.messageSearchTo)
		)
	)

	if ((search.messageSearchQuery ?? '').trim().length === 0) {
		return <div className='relative min-h-0 flex-1' />
	}

	return (
		<div className='relative min-h-0 flex-1'>
			<InfiniteVirtualList
				className='h-full'
				empty={
					<ChatEmpty
						title={translation.t('chat:thread.search_empty_title')}
					/>
				}
				estimateSize={() => 96}
				getItemKey={(message) => message.clientMessageId ?? message.id}
				header={
					/** No count while pending: rendering "0 results" over the loading skeleton reads as a final empty state. */
					messageSearchQuery.isPending ? undefined : (
						<div className='px-3 pt-2 pb-2 text-muted-foreground text-xs md:px-4'>
							{translation.t('chat:thread.search_results_count', {
								count:
									messageSearchQuery.data?.messages.length ??
									0
							})}
						</div>
					)
				}
				items={messageSearchQuery.data?.messages ?? []}
				pagination='end'
				query={messageSearchQuery}
				skeleton={<MessageThreadSkeleton />}
			>
				{(message) => (
					<>
						<ThreadMessageRow
							groupedWithNext={false}
							groupedWithPrevious={false}
							message={message}
							showDateSeparator={true}
						/>
						<div className='flex justify-end px-3 pt-1 pb-2 md:px-4'>
							<Button
								onClick={() => {
									jumpToMessage(message.id)
								}}
								size='sm'
								type='button'
								variant='ghost'
							>
								{translation.t('chat:thread.jump_to_message')}
							</Button>
						</div>
					</>
				)}
			</InfiniteVirtualList>
		</div>
	)
}
