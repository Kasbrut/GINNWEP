import { Button } from '@repo/ui/button'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { ConversationGlyph } from '@/routes/(private)/chatbot/-components/conversation-glyph'
import { useCloseConversation } from '@/routes/(private)/chatbot/-components/conversation-list/navigation'
import { conversationQueryOptions } from '@/routes/(private)/chatbot/-query/query-options'

export function ThreadHeader(props: { conversationId: string }) {
	const translation = useTranslation()
	const closeConversation = useCloseConversation()
	const conversationQuery = useQuery(
		conversationQueryOptions(props.conversationId)
	)

	return (
		<div className='flex h-13 items-center gap-2 border-border border-b'>
			<Button
				aria-label={translation.t('chatbot:thread.back')}
				className='ml-1 md:hidden'
				onClick={closeConversation}
				size='icon'
				type='button'
				variant='ghost'
			>
				<ChevronLeft />
			</Button>
			<div className='flex min-w-0 flex-1 items-center gap-3 px-3 md:px-4'>
				<ConversationGlyph />
				<div className='min-w-0 flex-1 truncate font-medium text-sm'>
					{conversationQuery.data?.conversation.title ??
						translation.t('chatbot:list.untitled')}
				</div>
			</div>
		</div>
	)
}
