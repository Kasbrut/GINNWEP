import type { ChatMessage } from '@repo/sdk/gen'
import { formatLocaleDate } from '@repo/ui/dates'
import { Marker, MarkerContent } from '@repo/ui/marker'
import { useTranslation } from '@/lib/i18n'
import { MessageActionsMenu } from '@/modules/chat/components/message/actions'
import { MessageBubble } from '@/modules/chat/components/message/bubble'
import { useThreadSelectionContext } from '@/modules/chat/components/messages/selection'
import { useSelectedConversation } from '@/modules/chat/lib/conversation-navigation'
import { getSystemMessageLabel } from '@/modules/chat/lib/labels'
import {
	isPendingMessage,
	isUserMessage
} from '@/modules/chat/lib/message-rules'

export function ThreadMessageRow(props: {
	groupedWithNext: boolean
	groupedWithPrevious: boolean
	highlighted?: boolean
	message: ChatMessage
	showDateSeparator: boolean
	showUnreadDivider?: boolean
}) {
	const translation = useTranslation()
	const selection = useThreadSelectionContext()

	return (
		<>
			{props.showDateSeparator && (
				<Marker className='justify-center px-3 py-3 md:px-4'>
					<MarkerContent className='rounded-full bg-muted px-3 py-1 text-center font-medium text-xs'>
						{formatLocaleDate(props.message.createdAt, 'PPP')}
					</MarkerContent>
				</Marker>
			)}
			{props.showUnreadDivider === true && (
				<Marker
					className='px-3 py-2 text-primary before:bg-primary/30 after:bg-primary/30 md:px-4'
					variant='separator'
				>
					<MarkerContent className='font-medium text-primary text-xs'>
						{translation.t('chat:thread.unread_messages')}
					</MarkerContent>
				</Marker>
			)}
			{!isUserMessage(props.message) && (
				<SystemMessage message={props.message} />
			)}
			{isUserMessage(props.message) &&
				(selection.active || isPendingMessage(props.message)) && (
					<MessageBubble
						groupedWithNext={props.groupedWithNext}
						groupedWithPrevious={props.groupedWithPrevious}
						highlighted={props.highlighted}
						message={props.message}
					/>
				)}
			{isUserMessage(props.message) &&
				!(selection.active || isPendingMessage(props.message)) && (
					<MessageActionsMenu message={props.message}>
						<MessageBubble
							groupedWithNext={props.groupedWithNext}
							groupedWithPrevious={props.groupedWithPrevious}
							highlighted={props.highlighted}
							message={props.message}
						/>
					</MessageActionsMenu>
				)}
		</>
	)
}

/** System events (joins, renames, …) are read-only: not selectable, not deletable. */
function SystemMessage(props: { message: ChatMessage }) {
	const translation = useTranslation()
	const conversation = useSelectedConversation().conversation

	return (
		<Marker className='justify-center px-3 py-1 md:px-4'>
			<MarkerContent className='max-w-[min(28rem,90%)] rounded-full bg-muted px-3 py-1 text-center text-xs'>
				{getSystemMessageLabel(
					translation.t,
					props.message,
					conversation
				)}
			</MarkerContent>
		</Marker>
	)
}
