import { Avatar, AvatarFallback } from '@repo/ui/avatar'
import { Bot } from 'lucide-react'

/** Chatbot conversations carry no per-user image; a neutral bot glyph fills the avatar slot so list rows and the thread header keep chat's media rhythm. */
export function ConversationGlyph(props: { className?: string }) {
	return (
		<Avatar className={props.className}>
			<AvatarFallback>
				<Bot aria-hidden className='size-4' />
			</AvatarFallback>
		</Avatar>
	)
}
