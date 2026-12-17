import type { ChatMessage } from '@repo/sdk/gen'
import { Badge } from '@repo/ui/badge'
import { Button } from '@repo/ui/button'
import {
	MessageScroller,
	MessageScrollerContent,
	MessageScrollerItem,
	MessageScrollerProvider,
	MessageScrollerViewport,
	useMessageScroller,
	useMessageScrollerScrollable
} from '@repo/ui/message-scroller'
import { useQueryClient, useSuspenseInfiniteQuery } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronDown } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useMe } from '@/hooks/use-me'
import { useTranslation } from '@/lib/i18n'
import { ThreadMessageRow } from '@/modules/chat/components/message/row'
import { useMessageComposerTarget } from '@/modules/chat/components/message-composer/target'
import { useIncomingAnnouncement } from '@/modules/chat/components/messages/announcement'
import { ChatEmpty } from '@/modules/chat/components/messages/empty-thread'
import {
	useMarkThreadRead,
	useUnreadBoundary
} from '@/modules/chat/components/messages/read-state'
import { getMessageRowState } from '@/modules/chat/components/messages/row-state'
import { useThreadSelectionContext } from '@/modules/chat/components/messages/selection'
import { ThreadEdgeSentinel } from '@/modules/chat/components/messages/thread-edge-sentinel'
import {
	useReturnToLiveEdge,
	useSelectedConversation
} from '@/modules/chat/lib/conversation-navigation'
import {
	type ChatMessagesData,
	getThreadNewerCursor
} from '@/modules/chat/lib/message-cache'
import { isUserMessage } from '@/modules/chat/lib/message-rules'
import { messageListQueryOptions } from '@/modules/chat/query/query-options'
import { makeQueryKeys } from '@/query/query-keys'

export function ThreadMessageList() {
	const conversationId = useSelectedConversation().conversationId
	const anchorMessageId = useSearch({ from: '/(private)/chat' }).messageId

	return (
		/* Keyed per conversation so switching threads starts a fresh scroller
		pinned to the newest message (or the deep-linked anchor). The 48px edge
		threshold makes "at the bottom" tolerant enough for read receipts, the
		jump button, and autoScroll to behave like a resting reader. autoScroll
		turns off while a jump anchor is active: at the bottom edge of an
		anchored window it would otherwise chase every newer page the bottom
		sentinel loads, teleporting the reader to the live edge instead of
		letting them scroll through history. */
		<MessageScrollerProvider
			autoScroll={!anchorMessageId}
			defaultScrollPosition={anchorMessageId ? 'last-anchor' : 'end'}
			key={conversationId}
			scrollEdgeThreshold={48}
		>
			<ThreadTranscript />
		</MessageScrollerProvider>
	)
}

function ThreadTranscript() {
	const translation = useTranslation()
	const selected = useSelectedConversation()
	const conversationId = selected.conversationId
	const conversation = selected.conversation
	const anchorMessageId = useSearch({ from: '/(private)/chat' }).messageId
	const messagesQuery = useSuspenseInfiniteQuery(
		messageListQueryOptions(conversationId, anchorMessageId)
	)
	const messages = messagesQuery.data.messages
	const scrollable = useMessageScrollerScrollable()
	/**
	 * "Is the newest message loaded?" — no newer page sits unloaded past the
	 * window. `hasPreviousPage` is the primary cursor signal, cross-checked
	 * against the conversation's authoritative last message so a backend that
	 * returns a non-null `newerCursor` on the newest page can't wedge the thread
	 * off the live edge forever. Independent of the jump anchor: a window that
	 * already spans the newest message still marks read and resolves the unread
	 * divider even while the anchor pins the scroll.
	 */
	const isLiveEdge =
		!messagesQuery.hasPreviousPage ||
		messages.at(-1)?.id === conversation.lastMessage?.id
	const viewportRef = useRef<HTMLDivElement | null>(null)

	useThreadAnchor(conversationId, messages)
	useOwnSendScroll(messages, anchorMessageId === undefined)
	const highlightedMessageId = useAnchorScroll(anchorMessageId, messages)

	const lastMarkedAsReadId = useMarkThreadRead(conversationId, {
		/** Mark read only when the newest message is both loaded (live edge) and on screen; `scrollable.end` is true while there is still content below the fold. */
		isNewestVisible: isLiveEdge && !scrollable.end,
		isSuccess: messagesQuery.isSuccess,
		messages
	})
	const unreadBoundary = useUnreadBoundary(
		messages,
		lastMarkedAsReadId,
		messagesQuery.hasNextPage,
		conversation.unreadCount,
		isLiveEdge
	)
	const incomingAnnouncement = useIncomingAnnouncement(conversation, messages)
	const selection = useThreadSelectionContext()
	const composerTarget = useMessageComposerTarget()

	/**
	 * Selection and the composer's reply/edit target both hold onto message
	 * ids that can be deleted out from under them; prune both whenever the
	 * loaded message set changes so a stale id never lingers (deleted message
	 * shown as a reply banner, send firing against a gone id).
	 */
	useEffect(() => {
		const messageIds = new Set(messages.map((message) => message.id))
		selection.prune(messageIds)
		composerTarget.prune({ editIds: messageIds, replyIds: messageIds })
	}, [messages, selection, composerTarget])

	if (messages.length === 0) {
		return (
			<ChatEmpty
				description={translation.t('chat:thread.empty_description')}
				title={translation.t('chat:thread.empty_title')}
			/>
		)
	}

	return (
		<div className='relative min-h-0 flex-1'>
			<output aria-live='polite' className='sr-only'>
				{incomingAnnouncement}
			</output>
			<MessageScroller className='h-full'>
				<MessageScrollerViewport ref={viewportRef}>
					{/* Sentinels sit OUTSIDE Content: the scroller counts every
					Content child as a transcript row, and its prepend detection
					(previous first row pushed to a later index) breaks when a
					loader is a permanent first child — see thread-edge-sentinel. */}
					<ThreadEdgeSentinel
						fetching={messagesQuery.isFetchingNextPage}
						hasMore={messagesQuery.hasNextPage}
						onReach={() => {
							/** A repeat reach must never cancel and restart the in-flight page request. */
							messagesQuery.fetchNextPage({
								cancelRefetch: false
							})
						}}
						viewportRef={viewportRef}
					/>
					{/* role='none' silences the primitive's log live region; the
					sr-only output above already announces incoming messages. */}
					<MessageScrollerContent className='gap-0 py-2' role='none'>
						{messages.map((message, index) => {
							const rowState = getMessageRowState({
								index,
								message,
								messages,
								unreadBoundaryId:
									unreadBoundary.unreadBoundaryId
							})

							return (
								<MessageScrollerItem
									key={message.clientMessageId ?? message.id}
									messageId={message.id}
									scrollAnchor={
										message.id === anchorMessageId
									}
								>
									<ThreadMessageRow
										groupedWithNext={
											rowState.groupedWithNext
										}
										groupedWithPrevious={
											rowState.groupedWithPrevious
										}
										highlighted={
											message.id === highlightedMessageId
										}
										message={message}
										showDateSeparator={
											rowState.showDateSeparator
										}
										showUnreadDivider={
											rowState.showUnreadDivider
										}
									/>
								</MessageScrollerItem>
							)
						})}
					</MessageScrollerContent>
					{messagesQuery.hasPreviousPage && (
						<ThreadEdgeSentinel
							fetching={messagesQuery.isFetchingPreviousPage}
							hasMore={messagesQuery.hasPreviousPage}
							onReach={() => {
								messagesQuery.fetchPreviousPage({
									cancelRefetch: false
								})
							}}
							viewportRef={viewportRef}
						/>
					)}
				</MessageScrollerViewport>
			</MessageScroller>
			<ScrollToLatestButton
				detached={anchorMessageId !== undefined}
				unreadBelowCount={unreadBoundary.unreadBelowCount}
			/>
		</div>
	)
}

/**
 * Jump to the newest message whenever the viewer sends one, even if scrolled up.
 * Inert while a jump anchor pins the scroll (`isActive` false): there the bottom
 * sentinel pages newer, and a newer page whose tail is one of the viewer's own
 * messages would otherwise teleport them off the anchored window to the live edge.
 */
function useOwnSendScroll(messages: ChatMessage[], isActive: boolean) {
	const currentUserId = useMe().id
	const scroller = useMessageScroller()
	const newest = messages.at(-1)
	const lastNewestIdRef = useRef<string | null>(null)
	const scrollForOwnSend = useEffectEvent((message: ChatMessage) => {
		if (message.senderId === currentUserId && isUserMessage(message)) {
			scroller.scrollToEnd()
		}
	})

	useEffect(() => {
		if (!newest) {
			return
		}
		const previousId = lastNewestIdRef.current
		/* Track the tail even while anchored so clearing the anchor doesn't read
		the current tail as a fresh send. */
		lastNewestIdRef.current = newest.id
		/** Initial position is owned by defaultScrollPosition; only react to a genuinely new tail, and never while anchored. */
		if (previousId === null || previousId === newest.id || !isActive) {
			return
		}
		scrollForOwnSend(newest)
	}, [newest, isActive])
}

/**
 * Owns the "anchor landed" reaction: centers the jump target once its row is in
 * the loaded list and flashes it, returning the id to highlight. The scroll
 * covers the mount-time deep link, the server-fetched window (reseeded through
 * suspense), and later in-thread jumps (reply previews, search) alike. A single
 * scroll lands off centre because the scroller re-applies its start-aligned
 * `last-anchor` default on (re)mount and rows first mount at an estimated height
 * (`content-visibility`); re-centering across a few frames lets those heights
 * resolve. Keyed on the anchor being loaded, so incoming messages never
 * re-trigger either the scroll or the highlight.
 */
function useAnchorScroll(
	anchorMessageId: string | undefined,
	messages: ChatMessage[]
) {
	const scroller = useMessageScroller()
	const [highlightedMessageId, setHighlightedMessageId] = useState<
		string | null
	>(null)
	const isAnchorLoaded =
		anchorMessageId !== undefined &&
		messages.some((message) => message.id === anchorMessageId)

	useEffect(() => {
		if (anchorMessageId === undefined || !isAnchorLoaded) {
			// Anchor gone mid-flash (return-to-live-edge, search cleared the
			// messageId, anchored row deleted): drop the tint so it never sticks.
			setHighlightedMessageId(null)
			return
		}
		let remaining = 5
		let frame = requestAnimationFrame(function settle() {
			scroller.scrollToMessage(anchorMessageId, { align: 'center' })
			remaining -= 1
			if (remaining > 0) {
				frame = requestAnimationFrame(settle)
			}
		})
		setHighlightedMessageId(anchorMessageId)
		const timeout = setTimeout(() => {
			setHighlightedMessageId(null)
		}, 1800)
		return () => {
			cancelAnimationFrame(frame)
			clearTimeout(timeout)
		}
	}, [anchorMessageId, isAnchorLoaded, scroller])

	return highlightedMessageId
}

/**
 * Keeps the single thread query (one key, so realtime/optimistic writers always
 * target it) seeded for the current jump target: reseeds the window around an
 * unloaded `messageId`, reports a target that never resolves, and drops a stale
 * non-live window back to the live edge when the anchor is cleared. Scrolling to
 * the resolved row is the render layer's job (see `useAnchorScroll` above).
 */
function useThreadAnchor(conversationId: string, messages: ChatMessage[]) {
	const anchorMessageId = useSearch({ from: '/(private)/chat' }).messageId
	const navigate = useNavigate()
	const queryClient = useQueryClient()
	const translation = useTranslation()
	const seededForRef = useRef<string | null>(null)
	const reportedNotFoundRef = useRef<string | null>(null)

	useEffect(() => {
		const queryKey = makeQueryKeys.chat.messages(conversationId)

		if (!anchorMessageId) {
			seededForRef.current = null
			reportedNotFoundRef.current = null
			if (getThreadNewerCursor(queryClient, conversationId) !== null) {
				queryClient.resetQueries({ exact: true, queryKey })
			}
			return
		}

		if (messages.some((message) => message.id === anchorMessageId)) {
			seededForRef.current = anchorMessageId
			return
		}

		if (seededForRef.current !== anchorMessageId) {
			seededForRef.current = anchorMessageId
			queryClient.resetQueries({ exact: true, queryKey })
			return
		}

		/**
		 * Not-found is only trustworthy after this anchor's own seed settled:
		 * until the reset's refetch lands, `messages` is still the pre-jump
		 * window (a re-run of this effect — e.g. StrictMode's double invoke —
		 * would otherwise clear the anchor while its window is in flight).
		 */
		const seedSettled = queryClient
			.getQueryData<ChatMessagesData>(queryKey)
			?.pageParams.some(
				(param) =>
					typeof param === 'object' &&
					param !== null &&
					'anchor' in param &&
					param.anchor === anchorMessageId
			)
		if (!seedSettled || reportedNotFoundRef.current === anchorMessageId) {
			return
		}
		reportedNotFoundRef.current = anchorMessageId
		toast.error(translation.t('chat:thread.message_not_found'))
		queryClient.setQueryData<ChatMessagesData>(
			queryKey,
			(current) =>
				current && {
					...current,
					pageParams: current.pageParams.map((param, index) =>
						index === 0 ? null : param
					)
				}
		)
		navigate({
			replace: true,
			search: (previous) => ({ ...previous, messageId: undefined }),
			to: '/chat'
		})
	}, [
		anchorMessageId,
		conversationId,
		messages,
		navigate,
		queryClient,
		translation
	])
}

function ScrollToLatestButton(props: {
	detached: boolean
	unreadBelowCount: number
}) {
	const translation = useTranslation()
	const scroller = useMessageScroller()
	const scrollable = useMessageScrollerScrollable()
	const returnToLiveEdge = useReturnToLiveEdge()

	/** A jump-anchored window always offers a way back to the live edge; a live thread only when scrolled up. */
	if (!(props.detached || scrollable.end)) {
		return null
	}

	return (
		<Button
			aria-label={translation.t('chat:thread.scroll_to_bottom')}
			className='absolute right-4 bottom-4 z-10 rounded-full shadow-md'
			onClick={() => {
				if (props.detached) {
					/** Clearing the anchor flips defaultScrollPosition back to 'end', which repositions the (re)seeded live window at the newest message. */
					returnToLiveEdge()
					return
				}
				scroller.scrollToEnd()
			}}
			size='icon'
			type='button'
			variant='secondary'
		>
			<ChevronDown />
			{props.unreadBelowCount > 0 && (
				<Badge className='absolute -top-1 -right-1 min-w-5 justify-center px-1 tabular-nums'>
					{props.unreadBelowCount}
				</Badge>
			)}
		</Button>
	)
}
