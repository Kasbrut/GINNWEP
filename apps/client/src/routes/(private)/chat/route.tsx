import { Button } from '@repo/ui/button'
import { zDateSearchParam } from '@repo/ui/dates'
import { Skeleton } from '@repo/ui/skeleton'
import { cn } from '@repo/ui/utils'
import { useQuery } from '@tanstack/react-query'
import {
	createFileRoute,
	stripSearchParams,
	useSearch
} from '@tanstack/react-router'
import { ChevronLeft } from 'lucide-react'
import { useEffect } from 'react'
import { z } from 'zod'
import { useTranslation } from '@/lib/i18n'
import { ChatConversationListShell } from '@/modules/chat/components/conversation-list/conversation-list'
import { SpoilerRevealStoreProvider } from '@/modules/chat/components/message/bubble'
import {
	ChatEmpty,
	EmptyThread,
	MessageThreadSkeleton
} from '@/modules/chat/components/messages/empty-thread'
import { ChatThread } from '@/modules/chat/components/thread/thread'
import { useCloseConversation } from '@/modules/chat/lib/conversation-navigation'
import { useChatRealtime } from '@/modules/chat/lib/use-chat-realtime'
import {
	ChatConversationNotFoundError,
	selectedConversationQueryOptions
} from '@/modules/chat/query/query-options'

export const Route = createFileRoute('/(private)/chat')({
	validateSearch: z
		.object({
			conversationId: z.string().optional(),
			conversationSearchFrom: zDateSearchParam,
			conversationSearchQuery: z
				.string()
				.transform((value) => value.trim() || undefined)
				.optional(),
			conversationSearchTo: zDateSearchParam,
			messageId: z.string().optional(),
			messageSearchFrom: zDateSearchParam,
			messageSearchQuery: z.string().optional(),
			messageSearchTo: zDateSearchParam,
			view: z
				.enum(['all', 'unread', 'groups', 'direct'])
				.default('all')
				.catch('all')
		})
		.transform((search) =>
			// Message-search and anchor params only make sense within a selected
			// conversation; drop them instead of throwing so a stale/shared link
			// still opens the chat list.
			search.conversationId
				? search
				: {
						...search,
						messageId: undefined,
						messageSearchFrom: undefined,
						messageSearchQuery: undefined,
						messageSearchTo: undefined
					}
		),
	/** Keep the default view out of the URL so the "All" tab produces a clean link. */
	search: { middlewares: [stripSearchParams({ view: 'all' })] },
	component: ChatContent
})

function ChatContent() {
	const search = useSearch({ from: '/(private)/chat' })

	useChatRealtime(search.conversationId)

	return (
		/* Mounted here so revealed spoilers survive message-list virtualization and conversation switches for the whole /chat session. */
		<SpoilerRevealStoreProvider>
			<main className='flex min-h-0 flex-1 select-none flex-col overflow-hidden'>
				<div className='flex min-h-0 flex-1 flex-col overflow-hidden bg-background md:grid md:grid-cols-[19rem_minmax(0,1fr)] md:grid-rows-none xl:grid-cols-[23rem_minmax(0,1fr)]'>
					<div
						className={cn(
							'min-h-0 flex-1 flex-col overflow-hidden border-border md:border-r',
							search.conversationId ? 'hidden md:flex' : 'flex'
						)}
					>
						<ChatConversationListShell />
					</div>
					<div
						className={cn(
							'min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
							search.conversationId ? 'flex' : 'hidden md:flex'
						)}
					>
						<ThreadPane />
					</div>
				</div>
			</main>
		</SpoilerRevealStoreProvider>
	)
}

function ThreadPane() {
	const search = useSearch({ from: '/(private)/chat' })
	const closeConversation = useCloseConversation()
	const conversationQuery = useQuery({
		// conversationId falls back to '' while disabled; the placeholder key
		// is never fetched and gets replaced once a real id is selected.
		...selectedConversationQueryOptions(search.conversationId ?? ''),
		enabled: Boolean(search.conversationId)
	})
	const conversationGone =
		conversationQuery.error instanceof ChatConversationNotFoundError

	useEffect(() => {
		if (conversationGone) {
			closeConversation()
		}
	}, [conversationGone, closeConversation])

	if (!search.conversationId) {
		return <EmptyThread />
	}

	if (conversationQuery.isPending) {
		return <ThreadSkeleton />
	}

	if (conversationQuery.isError) {
		return <ThreadError />
	}

	return <ChatThread key={search.conversationId} />
}

function ThreadError() {
	const translation = useTranslation()

	return (
		<ChatEmpty
			title={translation.t('shared:infinite_virtual_list.error')}
		/>
	)
}

function ThreadSkeleton() {
	const translation = useTranslation()
	const closeConversation = useCloseConversation()

	return (
		<div className='grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden'>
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
						<Skeleton className='size-8 rounded-full' />
						<div className='flex flex-col gap-1'>
							<Skeleton className='h-4 w-32' />
							<Skeleton className='h-3 w-20' />
						</div>
					</div>
				</div>
			</div>
			<div className='flex min-h-0 flex-1 flex-col'>
				<MessageThreadSkeleton />
			</div>
		</div>
	)
}
