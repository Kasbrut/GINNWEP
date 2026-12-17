import { zChatbotDeleteConversationData } from '@repo/sdk/zod'
import { Button } from '@repo/ui/button'
import {
	InfiniteVirtualList,
	VirtualListState
} from '@repo/ui/components/infinite-virtual-list'
import { ResponsiveConfirmDialog } from '@repo/ui/components/responsive-dialog'
import { Skeleton } from '@repo/ui/skeleton'
import { raise, zodArrayMaxLength } from '@repo/ui/utils'
import { useSuspenseInfiniteQuery } from '@tanstack/react-query'
import { CatchBoundary } from '@tanstack/react-router'
import { SquarePen, Trash2, X } from 'lucide-react'
import { type ReactNode, Suspense, useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { ConversationListItem } from '@/routes/(private)/chatbot/-components/conversation-list/item'
import {
	useCreateConversation,
	useDeleteConversations
} from '@/routes/(private)/chatbot/-components/conversation-list/mutations'
import {
	useCloseConversation,
	useOpenConversation,
	useSelectedConversationId
} from '@/routes/(private)/chatbot/-components/conversation-list/navigation'
import { ConversationSearchField } from '@/routes/(private)/chatbot/-components/conversation-list/search-field'
import { ConversationSearchResults } from '@/routes/(private)/chatbot/-components/conversation-list/search-results'
import { conversationsQueryOptions } from '@/routes/(private)/chatbot/-query/query-options'

const SELECTION_MAX =
	zodArrayMaxLength(zChatbotDeleteConversationData.shape.body.shape.ids) ??
	raise('Chatbot SDK schema is missing the delete batch maximum')

export function ConversationList() {
	const translation = useTranslation()
	const [search, setSearch] = useState('')
	const [selection, setSelection] = useState<Set<string>>(new Set())
	const [selectionMode, setSelectionMode] = useState(false)

	function enterSelection(conversationId: string) {
		setSearch('')
		setSelection(new Set([conversationId]))
		setSelectionMode(true)
	}

	function exitSelection() {
		setSelectionMode(false)
		setSelection(new Set())
	}

	function toggleSelection(conversationId: string) {
		if (!selection.has(conversationId) && selection.size >= SELECTION_MAX) {
			toast.error(
				translation.t('chatbot:list.selection_limit', {
					count: SELECTION_MAX
				})
			)
			return
		}
		setSelection((previous) => {
			const next = new Set(previous)
			if (next.has(conversationId)) {
				next.delete(conversationId)
			} else {
				next.add(conversationId)
			}
			return next
		})
	}

	return (
		<div className='grid h-full min-h-0 min-w-0 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden'>
			{selectionMode ? (
				<SelectionToolbar
					onExit={exitSelection}
					selection={selection}
				/>
			) : (
				<ListHeader onQueryChange={setSearch} query={search} />
			)}
			<ListBoundary key={search}>
				{search.trim().length > 0 ? (
					<ConversationSearchResults query={search} />
				) : (
					<ListBody
						onEnterSelection={enterSelection}
						onToggleSelect={toggleSelection}
						selection={selection}
						selectionMode={selectionMode}
					/>
				)}
			</ListBoundary>
		</div>
	)
}

function ListHeader(props: {
	onQueryChange: (query: string) => void
	query: string
}) {
	const translation = useTranslation()
	const openConversation = useOpenConversation()
	const createConversation = useCreateConversation()

	return (
		<div className='flex flex-col gap-2 border-border border-b px-3 py-2.5 md:px-4'>
			<div className='flex items-center justify-between gap-2'>
				<h2 className='min-w-0 truncate font-heading font-semibold text-xl'>
					{translation.t('chatbot:list.title')}
				</h2>
				<Button
					aria-label={translation.t('chatbot:list.new')}
					disabled={createConversation.isPending}
					onClick={() => {
						createConversation.mutate(
							{},
							{
								onSuccess: (conversation) =>
									openConversation(conversation.id, {
										replace: true
									})
							}
						)
					}}
					size='icon'
					type='button'
					variant='ghost'
				>
					<SquarePen />
				</Button>
			</div>
			<ConversationSearchField
				onQueryChange={props.onQueryChange}
				value={props.query}
			/>
		</div>
	)
}

function SelectionToolbar(props: {
	onExit: () => void
	selection: Set<string>
}) {
	const translation = useTranslation()
	const selectedConversationId = useSelectedConversationId()
	const closeConversation = useCloseConversation()
	const deleteConversations = useDeleteConversations()
	const [confirmOpen, setConfirmOpen] = useState(false)
	const count = props.selection.size

	return (
		<div className='flex items-center justify-between gap-2 border-border border-b px-3 py-2.5 md:px-4'>
			<Button
				aria-label={translation.t('chatbot:list.cancel_selection')}
				onClick={props.onExit}
				size='icon'
				type='button'
				variant='ghost'
			>
				<X />
			</Button>
			<span className='min-w-0 flex-1 truncate font-medium text-sm'>
				{translation.t('chatbot:list.selected_count', { count })}
			</span>
			<Button
				aria-label={translation.t('chatbot:list.delete_selected')}
				disabled={count === 0 || deleteConversations.isPending}
				onClick={() => setConfirmOpen(true)}
				size='icon'
				type='button'
				variant='destructive'
			>
				<Trash2 />
			</Button>
			<ResponsiveConfirmDialog
				cancelLabel={translation.t('common:cancel')}
				confirmLabel={translation.t(
					'chatbot:list.delete_many_confirm',
					{
						count
					}
				)}
				description={translation.t(
					'chatbot:list.delete_many_description'
				)}
				onClose={() => setConfirmOpen(false)}
				onConfirm={() => {
					deleteConversations.mutate(
						{ ids: [...props.selection] },
						{
							onSuccess: () => {
								setConfirmOpen(false)
								if (
									selectedConversationId &&
									props.selection.has(selectedConversationId)
								) {
									closeConversation()
								}
								props.onExit()
							}
						}
					)
				}}
				open={confirmOpen}
				pending={deleteConversations.isPending}
				title={translation.t('chatbot:list.delete_many_title', {
					count
				})}
			/>
		</div>
	)
}

function ListBody(props: {
	onEnterSelection: (conversationId: string) => void
	onToggleSelect: (conversationId: string) => void
	selection: Set<string>
	selectionMode: boolean
}) {
	const translation = useTranslation()
	const selectedConversationId = useSelectedConversationId()
	const conversationsQuery = useSuspenseInfiniteQuery(
		conversationsQueryOptions()
	)

	return (
		<InfiniteVirtualList
			className='min-h-0 py-2 pr-3 pl-2'
			empty={
				<VirtualListState className='min-h-0 flex-1 p-6'>
					{translation.t('chatbot:list.empty')}
				</VirtualListState>
			}
			estimateSize={() => 64}
			getItemKey={(conversation) => conversation.id}
			items={conversationsQuery.data.conversations}
			query={conversationsQuery}
		>
			{(conversation) => (
				<ConversationListItem
					checked={props.selection.has(conversation.id)}
					conversation={conversation}
					onEnterSelection={() =>
						props.onEnterSelection(conversation.id)
					}
					onToggleSelect={() => props.onToggleSelect(conversation.id)}
					selected={conversation.id === selectedConversationId}
					selectionMode={props.selectionMode}
				/>
			)}
		</InfiniteVirtualList>
	)
}

function ListBoundary(props: { children: ReactNode }) {
	return (
		<CatchBoundary
			errorComponent={ListError}
			getResetKey={() => 'chatbot-conversation-list'}
		>
			<Suspense fallback={<ListSkeleton />}>{props.children}</Suspense>
		</CatchBoundary>
	)
}

function ListError() {
	const translation = useTranslation()

	return (
		<VirtualListState className='min-h-0 flex-1 p-6' tone='destructive'>
			{translation.t('chatbot:list.load_error')}
		</VirtualListState>
	)
}

function ListSkeleton() {
	return (
		<div className='flex min-h-0 flex-1 flex-col overflow-hidden py-2 pr-3 pl-2'>
			{Array.from(
				{ length: 9 },
				(_, index) => `chatbot-conversation-skeleton-${index}`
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
