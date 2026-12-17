import type { ChatMessage } from '@repo/sdk/gen'
import { getLocalCalendarDateKey } from '@repo/ui/dates'
import { isMessageGroupedWith } from '@/modules/chat/lib/message-rules'

export function getMessageRowState(options: {
	index: number
	message: ChatMessage
	messages: ChatMessage[]
	unreadBoundaryId?: string | null
}) {
	const previous = options.messages[options.index - 1]
	const next = options.messages[options.index + 1]
	const messageDayKey = getLocalCalendarDateKey(options.message.createdAt)
	const showDateSeparator =
		previous === undefined ||
		messageDayKey !== getLocalCalendarDateKey(previous.createdAt)

	return {
		groupedWithNext:
			next !== undefined &&
			getLocalCalendarDateKey(next.createdAt) === messageDayKey &&
			isMessageGroupedWith(options.message, next),
		groupedWithPrevious:
			!showDateSeparator &&
			isMessageGroupedWith(previous, options.message),
		showDateSeparator,
		showUnreadDivider: options.message.id === options.unreadBoundaryId
	}
}
