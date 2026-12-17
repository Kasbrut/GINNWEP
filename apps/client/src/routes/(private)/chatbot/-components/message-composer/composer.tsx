import { Button } from '@repo/ui/button'
import { Field, FieldLabel } from '@repo/ui/field'
import { Textarea } from '@repo/ui/textarea'
import { useQuery } from '@tanstack/react-query'
import { Check, ImagePlus, SendHorizontal, Square, X } from 'lucide-react'
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from '@/lib/i18n'
import { ChatbotAttachmentStrip } from '@/routes/(private)/chatbot/-components/message-composer/attachment-strip'
import { useChatbotDraftUploads } from '@/routes/(private)/chatbot/-components/message-composer/draft-uploads'
import { CHATBOT_IMAGE_ACCEPT } from '@/routes/(private)/chatbot/-components/message-composer/uploads'
import { useThreadActions } from '@/routes/(private)/chatbot/-components/thread/use-thread-actions'
import { conversationQueryOptions } from '@/routes/(private)/chatbot/-query/query-options'

export function ChatbotComposer(props: { conversationId: string }) {
	const translation = useTranslation()
	const threadActions = useThreadActions()
	const draftUploads = useChatbotDraftUploads(props.conversationId)
	const textareaId = useId()
	const textareaRef = useRef<HTMLTextAreaElement>(null)
	const fileInputRef = useRef<HTMLInputElement>(null)
	const [drafts, setDrafts] = useState<Record<string, string>>({})
	const [editText, setEditText] = useState('')
	const [syncedEditId, setSyncedEditId] = useState<string | null>(null)

	// Sending writes optimistically into the detail cache; while it is still empty
	// those writes no-op, so hold submit until the conversation history has loaded.
	const conversationReady =
		useQuery({
			...conversationQueryOptions(props.conversationId),
			select: () => true
		}).data === true

	const editTarget = threadActions.editTarget
	const editing = editTarget !== null
	const streaming = threadActions.streamState.status === 'streaming'
	const value = editing ? editText : (drafts[props.conversationId] ?? '')

	// Reseed the editable copy whenever the edit target changes (enter, switch,
	// cancel) — render-phase reset instead of an effect.
	if (syncedEditId !== (editTarget?.messageId ?? null)) {
		setSyncedEditId(editTarget?.messageId ?? null)
		setEditText(editTarget?.content ?? '')
	}

	// Entering (or switching) an edit moves focus into the composer with the caret
	// at the end, so the edited text is immediately editable without a manual click.
	useEffect(() => {
		if (!editTarget) {
			return
		}
		const textarea = textareaRef.current
		if (textarea) {
			textarea.focus()
			textarea.setSelectionRange(
				textarea.value.length,
				textarea.value.length
			)
		}
	}, [editTarget])

	// Images are draft-only: editing changes just the text and keeps the message's
	// original images (the backend has no per-image edit), so uploads never take
	// part in an edit.
	const readyAssetIds = draftUploads.attachments.flatMap((attachment) =>
		attachment.upload.status === 'done' ? [attachment.upload.backendId] : []
	)
	const uploadsBusy = draftUploads.attachments.some(
		(attachment) =>
			attachment.upload.status === 'uploading' ||
			attachment.upload.status === 'error'
	)

	const contentReady = value.trim().length > 0
	const canSubmit =
		conversationReady &&
		(editing
			? contentReady
			: !uploadsBusy && (contentReady || readyAssetIds.length > 0))

	function updateValue(next: string) {
		if (editing) {
			setEditText(next)
			return
		}
		setDrafts((current) => ({ ...current, [props.conversationId]: next }))
	}

	function submit() {
		if (streaming || !canSubmit) {
			return
		}
		const content = value.trim()
		if (editing) {
			threadActions.editMessage({ content })
			threadActions.cancelEdit()
			return
		}
		threadActions.sendMessage({
			content,
			imageAssetIds: readyAssetIds,
			images: draftUploads.takeStableImages()
		})
		setDrafts((current) => ({ ...current, [props.conversationId]: '' }))
		draftUploads.clear()
	}

	function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
		if (event.key === 'Escape' && editing) {
			event.preventDefault()
			threadActions.cancelEdit()
			return
		}
		if (
			event.key !== 'Enter' ||
			event.shiftKey ||
			event.nativeEvent.isComposing
		) {
			return
		}
		event.preventDefault()
		submit()
	}

	return (
		<form
			className='w-full'
			onSubmit={(event) => {
				event.preventDefault()
				submit()
			}}
		>
			<Field className='gap-0'>
				<FieldLabel className='sr-only' htmlFor={textareaId}>
					{translation.t('chatbot:composer.placeholder')}
				</FieldLabel>
				<div className='flex flex-col overflow-hidden rounded-md border border-input bg-background shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30'>
					{editing && (
						<div className='flex min-w-0 items-center gap-2 border-b px-3 py-2 text-muted-foreground text-sm'>
							<span className='shrink-0 font-medium text-foreground'>
								{translation.t('chatbot:composer.edit_label')}
							</span>
							<Button
								aria-label={translation.t(
									'chatbot:composer.cancel_edit'
								)}
								className='ml-auto shrink-0'
								onClick={threadActions.cancelEdit}
								size='icon-xs'
								type='button'
								variant='ghost'
							>
								<X />
							</Button>
						</div>
					)}
					<Textarea
						className='max-h-40 min-h-12 resize-none rounded-none border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent'
						id={textareaId}
						onChange={(event) => updateValue(event.target.value)}
						onKeyDown={handleKeyDown}
						placeholder={translation.t(
							'chatbot:composer.placeholder'
						)}
						ref={textareaRef}
						value={value}
					/>
					{!editing && (
						<ChatbotAttachmentStrip
							attachments={draftUploads.attachments}
							disabled={streaming}
							onRemoveAttachment={draftUploads.remove}
							onRetryAttachment={draftUploads.retry}
						/>
					)}
					<div className='flex items-center gap-1 px-2 py-1.5'>
						{!editing && (
							<Button
								aria-label={translation.t(
									'chatbot:composer.attach_images'
								)}
								onClick={() => fileInputRef.current?.click()}
								size='icon-sm'
								type='button'
								variant='ghost'
							>
								<ImagePlus />
							</Button>
						)}
						<ComposerSubmit
							canSubmit={canSubmit}
							editing={editing}
							onStop={threadActions.stopStreaming}
							streaming={streaming}
						/>
						<input
							accept={CHATBOT_IMAGE_ACCEPT}
							className='hidden'
							multiple
							onChange={(event) => {
								draftUploads.addFiles(event.target.files)
								event.target.value = ''
							}}
							ref={fileInputRef}
							type='file'
						/>
					</div>
				</div>
			</Field>
		</form>
	)
}

function ComposerSubmit(props: {
	canSubmit: boolean
	editing: boolean
	onStop: () => void
	streaming: boolean
}) {
	const translation = useTranslation()

	if (props.streaming) {
		return (
			<Button
				aria-label={translation.t('chatbot:composer.stop')}
				className='ml-auto'
				onClick={props.onStop}
				size='icon-sm'
				type='button'
				variant='secondary'
			>
				<Square />
			</Button>
		)
	}

	return (
		<Button
			aria-label={translation.t(
				props.editing
					? 'chatbot:composer.save_edit'
					: 'chatbot:composer.send'
			)}
			className='ml-auto'
			disabled={!props.canSubmit}
			size='icon-sm'
			type='submit'
			variant='default'
		>
			{props.editing ? <Check /> : <SendHorizontal />}
		</Button>
	)
}
