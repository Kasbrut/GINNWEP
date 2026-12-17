import type { ChatbotMessage } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuTrigger
} from '@repo/ui/context-menu'
import { Copy, Pencil, RefreshCcw } from 'lucide-react'
import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { type TFunction, useTranslation } from '@/lib/i18n'
import { useThreadActions } from '@/routes/(private)/chatbot/-components/thread/use-thread-actions'

/** Wraps a user bubble with a copy/edit context menu; edit availability is the server's `canEdit`. */
export function ChatbotUserActions(props: {
	children: ReactNode
	message: ChatbotMessage
}) {
	const translation = useTranslation()
	const threadActions = useThreadActions()
	const canCopy = props.message.content.length > 0

	if (!(canCopy || props.message.canEdit)) {
		return props.children
	}

	return (
		<ContextMenu>
			<ContextMenuTrigger render={<div className='contents' />}>
				{props.children}
			</ContextMenuTrigger>
			<ContextMenuContent align='end' className='w-52'>
				{canCopy && (
					<ContextMenuItem
						onClick={() =>
							copyMessage(props.message.content, translation.t)
						}
					>
						<Copy />
						<span className='min-w-0 truncate'>
							{translation.t('chatbot:thread.copy')}
						</span>
					</ContextMenuItem>
				)}
				{props.message.canEdit && (
					<ContextMenuItem
						onClick={() => threadActions.enterEdit(props.message)}
					>
						<Pencil />
						<span className='min-w-0 truncate'>
							{translation.t('chatbot:thread.edit')}
						</span>
					</ContextMenuItem>
				)}
			</ContextMenuContent>
		</ContextMenu>
	)
}

/** Inline copy/retry bar under an assistant reply; retry availability is the server's `canRetry`. */
export function ChatbotAssistantActions(props: { message: ChatbotMessage }) {
	const translation = useTranslation()
	const threadActions = useThreadActions()

	return (
		<div className='mt-2 flex items-center gap-1 text-muted-foreground'>
			<Button
				aria-label={translation.t('chatbot:thread.copy')}
				onClick={() =>
					copyMessage(props.message.content, translation.t)
				}
				size='icon-sm'
				type='button'
				variant='ghost'
			>
				<Copy />
			</Button>
			{props.message.canRetry && (
				<Button
					aria-label={translation.t('chatbot:thread.retry')}
					onClick={threadActions.retryMessage}
					size='icon-sm'
					type='button'
					variant='ghost'
				>
					<RefreshCcw />
				</Button>
			)}
		</div>
	)
}

async function copyMessage(content: string, t: TFunction) {
	try {
		await navigator.clipboard.writeText(content)
		toast.success(t('chatbot:thread.copy_success'))
	} catch {
		toast.error(t('chatbot:thread.copy_error'))
	}
}
