import type { ChatMessage } from '@repo/sdk/gen'
import { Bubble, BubbleContent, BubbleReactions } from '@repo/ui/bubble'
import { Checkbox } from '@repo/ui/checkbox'
import { SpoilerRevealContext } from '@repo/ui/components/rich-text-editor/rich-text-editor'
import { RichTextStatic } from '@repo/ui/components/rich-text-editor/rich-text-static'
import { createRichTextValue } from '@repo/ui/components/rich-text-editor/value'
import { UserAvatar } from '@repo/ui/components/user-avatar'
import { formatLocaleDate } from '@repo/ui/dates'
import { useLongPress } from '@repo/ui/hooks/use-long-press'
import {
	Message,
	MessageAvatar,
	MessageContent,
	MessageHeader
} from '@repo/ui/message'
import { cn } from '@repo/ui/utils'
import { Forward } from 'lucide-react'
import {
	createContext,
	type ReactNode,
	useContext,
	useRef,
	useState
} from 'react'
import { useMe } from '@/hooks/use-me'
import { useTranslation } from '@/lib/i18n'
import { MessageMedia } from '@/modules/chat/components/message/media'
import { MessageReactionsDialog } from '@/modules/chat/components/message/reactions/dialog'
import {
	useRemoveMessageReaction,
	useSetMessageReaction
} from '@/modules/chat/components/message/reactions/mutations'
import { useThreadSelectionContext } from '@/modules/chat/components/messages/selection'

import { ReadReceiptTick } from '@/modules/chat/components/read-receipt-tick'
import { useSelectedConversation } from '@/modules/chat/lib/conversation-navigation'

import { isGroupConversation } from '@/modules/chat/lib/conversation-rules'
import { getMemberIdentity } from '@/modules/chat/lib/labels'
import {
	canShowForwardedIndicator,
	canShowMessageMedia,
	canShowReadReceipt,
	canShowReplyPreview,
	hasReactedWith,
	hasVisibleReactions,
	isActiveMessage,
	isDeletedMessage,
	isPendingMessage,
	isSelectableMessage
} from '@/modules/chat/lib/message-rules'
import { ReplyPreview } from './reply-preview'

export function MessageBubble(props: {
	groupedWithNext: boolean
	groupedWithPrevious: boolean
	highlighted?: boolean
	message: ChatMessage
}) {
	const translation = useTranslation()
	const currentUserId = useMe().id
	const conversation = useSelectedConversation().conversation
	const selection = useThreadSelectionContext()
	const sender = getMemberIdentity(
		conversation,
		props.message.senderId,
		translation.t
	)
	const isSelected = selection.selected.has(props.message.id)
	const isOwn = props.message.senderId === currentUserId
	const showAvatar = isGroupConversation(conversation) && !isOwn
	const showReactions = hasVisibleReactions(props.message)

	return (
		<div
			className={cn(
				'relative w-full px-3 transition-colors duration-500 md:px-4',
				selection.active && 'cursor-pointer',
				isSelected && 'bg-accent',
				props.groupedWithPrevious ? 'py-0.5' : 'py-1',
				/* Jump target: full-row tint after the anchored message lands, fading back out when the flash clears. */
				props.highlighted && 'bg-primary/15'
			)}
		>
			{selection.active && isSelectableMessage(props.message) && (
				<button
					aria-label={translation.t(
						'chat:thread.select_message_label',
						{
							sender: sender.name,
							time: formatLocaleDate(props.message.createdAt, 'p')
						}
					)}
					aria-pressed={isSelected}
					className='absolute inset-0 z-10 size-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset'
					onClick={() => selection.toggle(props.message.id)}
					type='button'
				/>
			)}
			<div
				className={cn(
					'relative z-20 grid grid-cols-[minmax(0,1fr)]',
					selection.active &&
						'pointer-events-none grid-cols-[1.5rem_minmax(0,1fr)] items-center gap-2'
				)}
			>
				{selection.active && (
					<div className='flex h-full items-center justify-center'>
						{isSelectableMessage(props.message) && (
							<Checkbox
								aria-hidden
								checked={isSelected}
								className='pointer-events-none'
								render={<span />}
								tabIndex={-1}
							/>
						)}
					</div>
				)}
				<Message align={isOwn ? 'end' : 'start'}>
					{showAvatar &&
						(props.groupedWithPrevious ? (
							<div aria-hidden className='w-8 shrink-0' />
						) : (
							<MessageAvatar>
								<UserAvatar
									image={sender.image}
									name={sender.name}
								/>
							</MessageAvatar>
						))}
					<MessageContent className='gap-1'>
						{showAvatar && !props.groupedWithPrevious && (
							<MessageHeader>{sender.name}</MessageHeader>
						)}
						<MessageSurface
							interactive={!selection.active}
							isOwn={isOwn}
							message={props.message}
							showReactions={showReactions}
						/>
					</MessageContent>
				</Message>
			</div>
		</div>
	)
}

function MessageSurface(props: {
	interactive: boolean
	isOwn: boolean
	message: ChatMessage
	showReactions: boolean
}) {
	const hasMedia = props.message.media !== null
	/* Audio players tuck the timestamp into their own duration row instead of a trailing meta line. */
	const isAudioPlayer =
		props.message.type === 'audio' && canShowMessageMedia(props.message)

	return (
		<Bubble
			align={props.isOwn ? 'end' : 'start'}
			className={cn(
				/* Cap chat bubbles short of the thread width, matching WhatsApp/Telegram: near-full on phones, well short once the layout gains its side pane at md. */
				'max-w-[min(85%,28rem)] md:max-w-[min(65%,28rem)]',
				/* Reserve room below for the reactions badge hanging off the bottom corner. */
				props.showReactions && 'mb-6'
			)}
			variant={getBubbleVariant(props.message, props.isOwn)}
		>
			<BubbleContent
				className={cn(
					/* Width lives on the content — it carries the bubble background; the wrapper is transparent. Media/audio need a fixed width their w-full children fill. */
					(props.message.type === 'image' ||
						props.message.type === 'video') &&
						'w-80',
					props.message.type === 'audio' && 'w-72',
					hasMedia &&
						isActiveMessage(props.message) &&
						props.message.type !== 'audio' &&
						'p-1',
					isDeletedMessage(props.message) &&
						'text-muted-foreground italic'
				)}
			>
				{canShowReplyPreview(props.message) && (
					<ReplyPreview
						interactive={props.interactive}
						message={props.message.repliedTo}
						tone={props.isOwn ? 'inverse' : 'default'}
					/>
				)}
				{canShowMessageMedia(props.message) && (
					<MessageMedia
						footer={
							isAudioPlayer ? (
								<MessageTimestamp
									isOwn={props.isOwn}
									message={props.message}
								/>
							) : undefined
						}
						interactive={props.interactive}
						isOwn={props.isOwn}
						media={props.message.media}
						message={props.message}
					/>
				)}
				<MessageText message={props.message} />
				{!isAudioPlayer && (
					<MessageMeta isOwn={props.isOwn} message={props.message} />
				)}
			</BubbleContent>
			{props.showReactions && (
				<MessageReactions isOwn={props.isOwn} message={props.message} />
			)}
		</Bubble>
	)
}

/**
 * Remembers which messages have had their spoilers revealed for the whole /chat
 * session, so they stay open across message-list virtualization unmounts and
 * conversation switches. Keyed by message id — revealing one spoiler reveals
 * every spoiler in that message (Telegram behavior).
 */
const SpoilerRevealStoreContext = createContext<{
	add: (messageId: string) => void
	has: (messageId: string) => boolean
} | null>(null)

/** Owns its store; mount once at the surface that outlives the message list. */
export function SpoilerRevealStoreProvider(props: { children: ReactNode }) {
	const revealedMessageIds = useRef(new Set<string>())

	return (
		<SpoilerRevealStoreContext.Provider
			value={{
				add: (messageId) => {
					revealedMessageIds.current.add(messageId)
				},
				has: (messageId) => revealedMessageIds.current.has(messageId)
			}}
		>
			{props.children}
		</SpoilerRevealStoreContext.Provider>
	)
}

function MessageText(props: { message: ChatMessage }) {
	const translation = useTranslation()
	const spoilerStore = useContext(SpoilerRevealStoreContext)
	// Stable across the optimistic→confirmed id swap (id changes, clientMessageId
	// does not), so a revealed spoiler isn't re-hidden when the row remounts.
	const messageKey = props.message.clientMessageId ?? props.message.id
	/* Local reactive mirror so every mounted spoiler in this message flips on the first tap, then persists in the session store across remounts. */
	const [spoilersRevealed, setSpoilersRevealed] = useState(
		() => spoilerStore?.has(messageKey) ?? false
	)

	if (isActiveMessage(props.message) && !props.message.content) {
		return null
	}

	return (
		<div
			className={cn(
				'select-text whitespace-pre-wrap break-words text-sm leading-6',
				props.message.media !== null && 'px-2 pt-2'
			)}
		>
			{isDeletedMessage(props.message) ? (
				translation.t('chat:thread.deleted_message')
			) : (
				<SpoilerRevealContext.Provider
					value={{
						revealed: spoilersRevealed,
						reveal: () => {
							spoilerStore?.add(messageKey)
							setSpoilersRevealed(true)
						}
					}}
				>
					<RichTextStatic
						className='[&_a]:break-words [&_p]:m-0 [&_p]:whitespace-pre-wrap [&_p]:break-words'
						value={createRichTextValue(
							props.message.content,
							props.message.entities
						)}
					/>
				</SpoilerRevealContext.Provider>
			)}
		</div>
	)
}

function MessageMeta(props: { isOwn: boolean; message: ChatMessage }) {
	const translation = useTranslation()

	return (
		<div
			className={cn(
				'flex items-center gap-2',
				canShowForwardedIndicator(props.message)
					? 'justify-between'
					: 'justify-end',
				props.message.media !== null ? 'px-2 pb-1' : 'mt-1'
			)}
		>
			{canShowForwardedIndicator(props.message) && (
				<span className='flex min-w-0 items-center gap-1 text-[0.6875rem] text-muted-foreground italic leading-4'>
					<Forward className='size-3 shrink-0' />
					{translation.t('chat:thread.forwarded')}
				</span>
			)}
			<MessageTimestamp isOwn={props.isOwn} message={props.message} />
		</div>
	)
}

function MessageTimestamp(props: { isOwn: boolean; message: ChatMessage }) {
	const translation = useTranslation()
	/* Own active bubbles sit on the primary fill; deleted/other bubbles use the muted surface. */
	const onPrimary = props.isOwn && !isDeletedMessage(props.message)

	return (
		<span
			className={cn(
				'flex shrink-0 items-center gap-1 text-[0.6875rem] leading-4',
				onPrimary
					? 'text-primary-foreground/70'
					: 'text-muted-foreground'
			)}
		>
			<span className='tabular-nums'>
				{formatLocaleDate(props.message.createdAt, 'p')}
				{props.message.editedAt !== null && (
					<> · {translation.t('chat:thread.edited')}</>
				)}
			</span>
			{canShowReadReceipt(props.message, props.isOwn) && (
				<ReadReceiptTick
					status={
						isPendingMessage(props.message)
							? 'sending'
							: props.message.readReceiptStatus
					}
					tone={onPrimary ? 'on-primary' : 'default'}
				/>
			)}
		</span>
	)
}

function MessageReactions(props: { isOwn: boolean; message: ChatMessage }) {
	const translation = useTranslation()
	const [detailsOpen, setDetailsOpen] = useState(false)
	const setReaction = useSetMessageReaction(props.message.conversationId)
	const removeReaction = useRemoveMessageReaction(
		props.message.conversationId
	)
	const longPress = useLongPress(() => setDetailsOpen(true))
	const reactions = props.message.reactions
	const visibleReactions = reactions.slice(0, 3)
	const overflowCount = reactions.length - visibleReactions.length

	function toggleReaction(emoji: string) {
		if (hasReactedWith(reactions, emoji)) {
			removeReaction.mutate({ messageId: props.message.id })
			return
		}

		setReaction.mutate({ emoji, messageId: props.message.id })
	}

	return (
		<BubbleReactions align={props.isOwn ? 'end' : 'start'} side='bottom'>
			{visibleReactions.map((reaction) => (
				<button
					aria-label={translation.t('chat:thread.reaction_label', {
						count: reaction.count,
						emoji: reaction.emoji
					})}
					aria-pressed={reaction.reactedByMe}
					className={cn(
						'flex h-7 items-center gap-1 rounded-full px-2 leading-none transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
						reaction.reactedByMe &&
							'bg-primary text-primary-foreground hover:bg-primary/90'
					)}
					key={reaction.emoji}
					onClick={() => {
						if (!longPress.fired.current) {
							toggleReaction(reaction.emoji)
						}
					}}
					onKeyDown={(event) => {
						/** Keyboard path to the details dialog — the pointer equivalent is a long-press. */
						if (event.key === 'Enter' && event.shiftKey) {
							event.preventDefault()
							setDetailsOpen(true)
						}
					}}
					type='button'
					{...longPress.handlers}
				>
					<span className='text-sm leading-none'>
						{reaction.emoji}
					</span>
					{reaction.count > 1 && (
						<span className='font-medium text-xs tabular-nums'>
							{reaction.count}
						</span>
					)}
				</button>
			))}
			{overflowCount > 0 && (
				<button
					aria-label={translation.t('chat:thread.reactions_more', {
						count: overflowCount
					})}
					className='flex h-7 items-center rounded-full px-2 font-medium text-muted-foreground text-xs leading-none transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
					onClick={() => setDetailsOpen(true)}
					type='button'
				>
					+{overflowCount}
				</button>
			)}
			{detailsOpen && (
				<MessageReactionsDialog
					message={props.message}
					onClose={() => setDetailsOpen(false)}
				/>
			)}
		</BubbleReactions>
	)
}

function getBubbleVariant(message: ChatMessage, isOwn: boolean) {
	if (isDeletedMessage(message)) {
		return 'outline'
	}
	return isOwn ? 'default' : 'muted'
}
