import type { ChatConversation, ChatMessage } from '@repo/sdk/gen'
import { useEffect, useRef, useState } from 'react'
import { useMe } from '@/hooks/use-me'
import { useTranslation } from '@/lib/i18n'
import {
	getMemberIdentity,
	MESSAGE_TYPE_LABEL_KEYS
} from '@/modules/chat/lib/labels'
import {
	isIncomingMessage,
	isPendingMessage
} from '@/modules/chat/lib/message-rules'

export function useIncomingAnnouncement(
	conversation: ChatConversation,
	messages: ChatMessage[]
) {
	const translation = useTranslation()
	const currentUserId = useMe().id
	const [announcement, setAnnouncement] = useState('')
	const lastAnnouncedIdRef = useRef<string | null>(null)
	const newest = messages.at(-1)

	useEffect(() => {
		if (!newest) {
			return
		}

		const previousId = lastAnnouncedIdRef.current
		lastAnnouncedIdRef.current = newest.id

		if (
			previousId === null ||
			previousId === newest.id ||
			isPendingMessage(newest) ||
			!isIncomingMessage(newest, currentUserId)
		) {
			return
		}

		const sender = getMemberIdentity(
			conversation,
			newest.senderId,
			translation.t
		)
		setAnnouncement(
			translation.t('chat:thread.new_message_announcement', {
				message:
					newest.content ||
					translation.t(MESSAGE_TYPE_LABEL_KEYS[newest.type]),
				sender: sender.name
			})
		)
	}, [newest, currentUserId, conversation, translation.t])

	return announcement
}
