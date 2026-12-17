import type { ChatbotMessage } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { formatLocaleDate, getLocalCalendarDateKey } from '@repo/ui/dates'
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle
} from '@repo/ui/empty'
import { Marker, MarkerContent } from '@repo/ui/marker'
import {
	MessageScroller,
	MessageScrollerContent,
	MessageScrollerItem,
	MessageScrollerProvider,
	MessageScrollerViewport,
	useMessageScroller,
	useMessageScrollerScrollable
} from '@repo/ui/message-scroller'
import { Skeleton } from '@repo/ui/skeleton'
import { formatError } from '@repo/ui/utils'
import { useQuery } from '@tanstack/react-query'
import { Bot, ChevronDown } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { ChatbotMessageRow } from '@/routes/(private)/chatbot/-components/messages/message'
import { useThreadActions } from '@/routes/(private)/chatbot/-components/thread/use-thread-actions'
import { conversationQueryOptions } from '@/routes/(private)/chatbot/-query/query-options'

export function ChatbotMessages(props: { conversationId: string }) {
	const translation = useTranslation()
	const conversationQuery = useQuery(
		conversationQueryOptions(props.conversationId)
	)

	if (conversationQuery.isPending) {
		return <MessagesSkeleton />
	}

	if (conversationQuery.isError) {
		return (
			<div className='flex min-h-0 flex-1 items-center justify-center p-6 text-center'>
				<p className='font-medium text-sm'>
					{formatError(conversationQuery.error)}
				</p>
			</div>
		)
	}

	const messages = conversationQuery.data.messages.filter(
		(message) => message.role !== 'system'
	)

	if (messages.length === 0) {
		return (
			<div className='flex min-h-0 flex-1 flex-col'>
				<Empty className='flex-1'>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<Bot />
						</EmptyMedia>
						<EmptyTitle>
							{translation.t('chatbot:thread.empty_title')}
						</EmptyTitle>
						<EmptyDescription>
							{translation.t('chatbot:thread.empty_description')}
						</EmptyDescription>
					</EmptyHeader>
				</Empty>
				<StreamStatusRow />
			</div>
		)
	}

	return (
		/* Keyed per conversation so switching threads starts a fresh scroller pinned to the newest message. */
		<MessageScrollerProvider
			autoScroll
			defaultScrollPosition='end'
			key={props.conversationId}
			scrollEdgeThreshold={48}
		>
			<div className='relative min-h-0 flex-1'>
				<MessageScroller className='h-full'>
					<MessageScrollerViewport>
						<MessageScrollerContent className='mx-auto w-full max-w-3xl gap-0 py-2'>
							{getMessageRows(messages).map((row) => (
								<MessageScrollerItem
									key={row.message.id}
									messageId={row.message.id}
								>
									{row.showDateSeparator && (
										<DateSeparator
											date={row.message.createdAt}
										/>
									)}
									<ChatbotMessageRow
										groupedWithPrevious={
											row.groupedWithPrevious
										}
										message={row.message}
									/>
								</MessageScrollerItem>
							))}
							<StreamStatusRow />
						</MessageScrollerContent>
					</MessageScrollerViewport>
				</MessageScroller>
				<ScrollToLatestButton />
			</div>
		</MessageScrollerProvider>
	)
}

function ScrollToLatestButton() {
	const translation = useTranslation()
	const scroller = useMessageScroller()
	const scrollable = useMessageScrollerScrollable()

	if (!scrollable.end) {
		return null
	}

	return (
		<Button
			aria-label={translation.t('chatbot:thread.scroll_to_bottom')}
			className='absolute right-4 bottom-4 z-10 rounded-full shadow-md'
			onClick={() => scroller.scrollToEnd()}
			size='icon'
			type='button'
			variant='secondary'
		>
			<ChevronDown />
		</Button>
	)
}

function DateSeparator(props: { date: string }) {
	return (
		<Marker className='justify-center px-3 py-3 md:px-4'>
			<MarkerContent className='rounded-full bg-muted px-3 py-1 text-center font-medium text-xs'>
				{formatLocaleDate(props.date, 'PPP')}
			</MarkerContent>
		</Marker>
	)
}

function StreamStatusRow() {
	const translation = useTranslation()
	const streamState = useThreadActions().streamState

	if (streamState.status === 'unavailable') {
		return (
			<div className='mx-auto w-full max-w-3xl px-3 pt-2 pb-4 md:px-4'>
				<div className='rounded-md border border-border bg-muted px-3 py-2 text-sm'>
					<p className='font-medium text-foreground'>
						{translation.t('chatbot:thread.unavailable_title')}
					</p>
					<p className='text-muted-foreground'>
						{translation.t(
							'chatbot:thread.unavailable_description'
						)}
					</p>
				</div>
			</div>
		)
	}

	if (streamState.status !== 'error') {
		return null
	}

	return (
		<div className='mx-auto w-full max-w-3xl px-3 pt-2 pb-4 md:px-4'>
			<div className='flex items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-destructive text-sm'>
				<span className='min-w-0'>{streamState.message}</span>
				<Button
					className='shrink-0'
					onClick={streamState.retry}
					size='sm'
					type='button'
					variant='secondary'
				>
					{translation.t('chatbot:thread.stream_retry')}
				</Button>
			</div>
		</div>
	)
}

function MessagesSkeleton() {
	return (
		<div className='mx-auto w-full max-w-3xl px-3 py-4 md:px-4'>
			<div className='flex flex-col gap-3'>
				<Skeleton className='h-14 w-3/4' />
				<Skeleton className='ml-auto h-14 w-1/2' />
				<Skeleton className='h-20 w-4/5' />
			</div>
		</div>
	)
}

/**
 * Row-render state in a single pass: each message's calendar day is derived once
 * (not re-parsed by a separate separator + grouping helper). A day change opens a
 * date separator; consecutive same-role messages on the same day group with
 * tighter spacing.
 */
function getMessageRows(messages: ChatbotMessage[]) {
	let previousDayKey: number | undefined
	let previousRole: ChatbotMessage['role'] | undefined

	return messages.map((message) => {
		const dayKey = getLocalCalendarDateKey(message.createdAt)
		const showDateSeparator = dayKey !== previousDayKey
		const groupedWithPrevious =
			!showDateSeparator && message.role === previousRole
		previousDayKey = dayKey
		previousRole = message.role
		return { groupedWithPrevious, message, showDateSeparator }
	})
}
