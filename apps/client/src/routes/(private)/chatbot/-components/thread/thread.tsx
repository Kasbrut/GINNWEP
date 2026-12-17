import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle
} from '@repo/ui/empty'
import { useSearch } from '@tanstack/react-router'
import { Bot } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { ChatbotComposer } from '@/routes/(private)/chatbot/-components/message-composer/composer'
import { ChatbotMessages } from '@/routes/(private)/chatbot/-components/messages/messages'
import { ThreadHeader } from '@/routes/(private)/chatbot/-components/thread/header'
import { ThreadActionsProvider } from '@/routes/(private)/chatbot/-components/thread/use-thread-actions'

export function Thread() {
	const conversationId = useSearch({
		from: '/(private)/chatbot/'
	}).conversationId

	if (conversationId === undefined) {
		return <NoConversation />
	}

	return (
		<ThreadActionsProvider conversationId={conversationId}>
			<div className='grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-background'>
				<ThreadHeader conversationId={conversationId} />
				<div className='flex min-h-0 flex-1 flex-col'>
					<ChatbotMessages conversationId={conversationId} />
				</div>
				<div className='shrink-0 bg-background px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:px-4'>
					<ChatbotComposer conversationId={conversationId} />
				</div>
			</div>
		</ThreadActionsProvider>
	)
}

function NoConversation() {
	const translation = useTranslation()

	return (
		<div className='flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background'>
			<Empty className='flex-1'>
				<EmptyHeader>
					<EmptyMedia variant='icon'>
						<Bot />
					</EmptyMedia>
					<EmptyTitle>
						{translation.t('chatbot:thread.no_conversation_title')}
					</EmptyTitle>
					<EmptyDescription>
						{translation.t(
							'chatbot:thread.no_conversation_description'
						)}
					</EmptyDescription>
				</EmptyHeader>
			</Empty>
		</div>
	)
}
