import { cn } from '@repo/ui/utils'
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { ConversationList } from '@/routes/(private)/chatbot/-components/conversation-list/conversation-list'
import { Thread } from '@/routes/(private)/chatbot/-components/thread/thread'
import { useChatbotRealtime } from '@/routes/(private)/chatbot/-hooks/use-chatbot-realtime'

export const Route = createFileRoute('/(private)/chatbot/')({
	validateSearch: z.object({
		conversationId: z.string().optional()
	}),
	component: ChatbotContent
})

function ChatbotContent() {
	const search = Route.useSearch()

	useChatbotRealtime(search.conversationId)

	return (
		<main className='flex min-h-0 flex-1 select-none flex-col overflow-hidden'>
			<div className='flex min-h-0 flex-1 flex-col overflow-hidden bg-background md:grid md:grid-cols-[19rem_minmax(0,1fr)] md:grid-rows-none xl:grid-cols-[23rem_minmax(0,1fr)]'>
				<div
					className={cn(
						'min-h-0 flex-1 flex-col overflow-hidden border-border md:border-r',
						search.conversationId ? 'hidden md:flex' : 'flex'
					)}
				>
					<ConversationList />
				</div>
				<div
					className={cn(
						'min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
						search.conversationId ? 'flex' : 'hidden md:flex'
					)}
				>
					<Thread />
				</div>
			</div>
		</main>
	)
}
