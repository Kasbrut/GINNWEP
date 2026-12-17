import { RichTextEditor } from '@repo/ui/components/rich-text-editor/rich-text-editor'
import { Field, FieldLabel } from '@repo/ui/field'
import { raise } from '@repo/ui/utils'
import { useSearch } from '@tanstack/react-router'
import type { KeyboardEvent } from 'react'
import { type TKey, useTranslation } from '@/lib/i18n'
import { MessageComposerAudioPreview } from '@/modules/chat/components/message-composer/audio-preview'
import { MessageComposerDraftError } from '@/modules/chat/components/message-composer/draft-error'
import { useMessageComposerDraftUploads } from '@/modules/chat/components/message-composer/draft-uploads'
import { MessageComposerMediaPreview } from '@/modules/chat/components/message-composer/media-preview'
import { useMessageComposerTarget } from '@/modules/chat/components/message-composer/target'
import { ReplyEditBanner } from '@/modules/chat/components/message-composer/target-banner'
import { useComposerTextEditor } from '@/modules/chat/components/message-composer/text-editor'
import { MessageComposerToolbar } from '@/modules/chat/components/message-composer/toolbar'
import { VoiceRecorder } from '@/modules/chat/components/message-composer/voice-recorder'
import { useMessageComposerWorkflow } from '@/modules/chat/components/message-composer/workflow'
import { useThreadSelectionContext } from '@/modules/chat/components/messages/selection'

export function MessageComposer() {
	const translation = useTranslation()
	const search = useSearch({ from: '/(private)/chat' })
	const conversationId =
		search.conversationId ?? raise('Chat conversation id is not selected')
	const selection = useThreadSelectionContext()
	const replyEditTarget = useMessageComposerTarget()
	const draftUploads = useMessageComposerDraftUploads()
	const editor = useComposerTextEditor({
		selectionActive: selection.active
	})
	const workflow = useMessageComposerWorkflow({
		conversationId,
		draftUploads,
		editor,
		replyEditTarget
	})

	function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		if (event.key === 'Escape' && replyEditTarget.target !== null) {
			event.preventDefault()
			replyEditTarget.clear()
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
		workflow.submit()
	}

	return (
		<form
			className='w-full'
			hidden={selection.active}
			onSubmit={(event) => {
				event.preventDefault()
				workflow.submit()
			}}
		>
			<Field className='gap-2'>
				<FieldLabel className='sr-only'>
					{translation.t('chat:composer.message_label')}
				</FieldLabel>
				{/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: Escape-to-cancel for recording mode, where the text editor (and its key handler) is unmounted; the buttons inside remain the tab stops. */}
				{/* biome-ignore lint/a11y/noStaticElementInteractions: same - the handler only listens for bubbled Escape, the div is not a tab stop. */}
				<div
					className='flex flex-col overflow-hidden rounded-md border border-input bg-background shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30'
					onKeyDown={(event) => {
						if (event.key === 'Escape' && workflow.recording) {
							event.preventDefault()
							workflow.setRecording(false)
						}
					}}
				>
					<ReplyEditBanner
						isPending={workflow.isPending}
						onCancel={replyEditTarget.clear}
						target={replyEditTarget.target}
					/>
					{workflow.recording && (
						<VoiceRecorder
							onCancel={() => workflow.setRecording(false)}
							onFinish={(file, durationMs) => {
								draftUploads.setAudioFile(file, durationMs)
								workflow.setRecording(false)
							}}
						/>
					)}
					{!workflow.recording && draftUploads.audio && (
						<div className='min-h-12 px-3 pt-2 pb-1'>
							<MessageComposerAudioPreview
								attachment={draftUploads.audio}
								canSubmit={workflow.canSubmit}
								isPending={workflow.isPending}
								onRemove={() => {
									if (draftUploads.audio) {
										draftUploads.removeAttachments([
											draftUploads.audio.id
										])
									}
								}}
							/>
							<MessageComposerDraftError
								disabled={workflow.isPending}
								message={workflow.draftError}
								onRetry={workflow.retryDraft}
							/>
						</div>
					)}
					{!(workflow.recording || draftUploads.audio) && (
						<>
							<RichTextEditor
								aria-label={translation.t(
									'chat:composer.message_label'
								)}
								className='rounded-none border-0 bg-transparent shadow-none dark:bg-transparent'
								contentClassName='min-h-12 select-text px-3 py-3'
								disabled={workflow.isPending}
								editableContainerClassName='min-h-12 max-h-40'
								mode='inline'
								onChange={editor.updateTextState}
								onKeyDown={handleKeyDown}
								placeholder={translation.t(
									(workflow.hasMedia ||
									(workflow.editTarget !== null &&
										workflow.editTarget.type !== 'text')
										? 'chat:composer.caption_placeholder'
										: 'chat:composer.placeholder') satisfies TKey
								)}
								ref={editor.ref}
							/>
							{workflow.hasMedia && (
								<MessageComposerMediaPreview
									isPending={workflow.isPending}
									media={draftUploads.media}
									onRemove={draftUploads.removeAttachments}
								/>
							)}
							<MessageComposerDraftError
								disabled={workflow.isPending}
								message={workflow.draftError}
								onRetry={workflow.retryDraft}
							/>
							<MessageComposerToolbar
								addFiles={draftUploads.addFiles}
								canStartAudio={
									!workflow.isPending &&
									editor.textState.empty &&
									draftUploads.attachments.length === 0 &&
									workflow.editTarget === null
								}
								canSubmit={workflow.canSubmit}
								editing={workflow.editTarget !== null}
								isPending={workflow.isPending}
								startRecording={workflow.startRecording}
							/>
						</>
					)}
				</div>
			</Field>
			<output aria-live='polite' className='sr-only'>
				{workflow.recording &&
					translation.t('chat:composer.recording_announcement')}
			</output>
		</form>
	)
}
