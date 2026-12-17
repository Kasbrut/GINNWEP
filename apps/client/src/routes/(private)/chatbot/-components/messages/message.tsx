import type { ChatbotMessage } from '@repo/sdk/gen'
import { Bubble, BubbleContent } from '@repo/ui/bubble'
import { Message, MessageContent } from '@repo/ui/message'
import { Spinner } from '@repo/ui/spinner'
import { cn } from '@repo/ui/utils'
import { useTranslation } from '@/lib/i18n'
import { ChatbotMarkdown } from '@/routes/(private)/chatbot/-components/messages/markdown'
import {
	ChatbotAssistantActions,
	ChatbotUserActions
} from '@/routes/(private)/chatbot/-components/messages/message-actions'
import { ChatbotMessageImage } from '@/routes/(private)/chatbot/-components/messages/message-image'
import { useThreadActions } from '@/routes/(private)/chatbot/-components/thread/use-thread-actions'
import { isOptimisticId } from '@/routes/(private)/chatbot/-lib/message-cache'

export function ChatbotMessageRow(props: {
	groupedWithPrevious: boolean
	message: ChatbotMessage
}) {
	if (props.message.role === 'user') {
		return (
			<UserMessage
				groupedWithPrevious={props.groupedWithPrevious}
				message={props.message}
			/>
		)
	}

	return (
		<AssistantMessage
			groupedWithPrevious={props.groupedWithPrevious}
			message={props.message}
		/>
	)
}

function UserMessage(props: {
	groupedWithPrevious: boolean
	message: ChatbotMessage
}) {
	return (
		<div
			className={cn(
				'px-3 md:px-4',
				props.groupedWithPrevious ? 'py-0.5' : 'py-1'
			)}
		>
			<ChatbotUserActions message={props.message}>
				<Message align='end'>
					<MessageContent>
						{props.message.images.length > 0 && (
							<div className='flex max-w-80 flex-wrap justify-end gap-2 self-end'>
								{props.message.images.map((image) => (
									<ChatbotMessageImage
										caption={props.message.content}
										conversationId={
											props.message.conversationId
										}
										image={image}
										key={image.id}
										messageId={props.message.id}
									/>
								))}
							</div>
						)}
						{props.message.content && (
							<Bubble align='end' variant='default'>
								<BubbleContent className='select-text whitespace-pre-wrap break-words leading-6'>
									{props.message.content}
								</BubbleContent>
							</Bubble>
						)}
					</MessageContent>
				</Message>
			</ChatbotUserActions>
		</div>
	)
}

function AssistantMessage(props: {
	groupedWithPrevious: boolean
	message: ChatbotMessage
}) {
	const translation = useTranslation()
	const threadActions = useThreadActions()
	const streamState = threadActions.streamState
	const streaming = streamState.status === 'streaming'
	const isStreaming = streaming && streamState.messageId === props.message.id
	const content = isStreaming ? streamState.text : props.message.content
	// Empty + a live stream means this reply (or its pre-frame placeholder) is still
	// generating; empty after the stream settled is a finished, empty turn — show its
	// actions so it stays retryable instead of spinning forever.
	const generating =
		content.length === 0 &&
		(isStreaming || (streaming && isOptimisticId(props.message.id)))

	return (
		<div
			className={cn(
				'px-3 md:px-4',
				props.groupedWithPrevious ? 'py-0.5' : 'py-1'
			)}
		>
			<Message align='start'>
				<MessageContent>
					<div className='w-full min-w-0 select-text py-1 text-foreground text-sm leading-6'>
						{content ? (
							<ChatbotMarkdown isAnimating={isStreaming}>
								{content}
							</ChatbotMarkdown>
						) : (
							generating && (
								<span className='inline-flex items-center gap-2 text-muted-foreground'>
									<Spinner className='size-4' />
									{translation.t('chatbot:thread.generating')}
								</span>
							)
						)}
					</div>
					{!(generating || isStreaming) && (
						<ChatbotAssistantActions message={props.message} />
					)}
				</MessageContent>
			</Message>
		</div>
	)
}
