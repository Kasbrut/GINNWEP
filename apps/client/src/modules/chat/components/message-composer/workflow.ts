import type { ChatMessage } from '@repo/sdk/gen'
import type {
	RichTextEntity,
	RichTextValue
} from '@repo/ui/components/rich-text-editor/value'
import { getSupportedRecordingMimeType } from '@repo/ui/media'
import { formatError } from '@repo/ui/utils'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import {
	MAX_CAPTION_LENGTH,
	MAX_MESSAGE_LENGTH,
	useEditMessage,
	useSendMessage
} from '@/modules/chat/components/message-composer/mutations'
import { buildAttachmentPayload } from '@/modules/chat/components/message-composer/payload'
import type { MessageComposerTarget } from '@/modules/chat/components/message-composer/target'
import { getChatTextPayload } from '@/modules/chat/components/message-composer/text-editor'
import {
	type ComposerAttachment,
	isReadyAttachment,
	type ReadyComposerAttachment
} from '@/modules/chat/components/message-composer/uploads'
import { useReturnToLiveEdge } from '@/modules/chat/lib/conversation-navigation'

export function useMessageComposerWorkflow(input: {
	conversationId: string
	draftUploads: {
		attachments: ComposerAttachment[]
		audio: Extract<ComposerAttachment, { kind: 'audio' }> | null
		hasAttachmentError: boolean
		media: ComposerAttachment[]
		patchAttachmentSend: (
			id: string,
			send: ComposerAttachment['send']
		) => void
		removeAttachments: (ids: string[]) => void
		retryUpload: (id: string) => void
		sending: boolean
		uploading: boolean
	}
	editor: {
		focus: () => void
		getValue: () => RichTextValue
		resetText: () => void
		restoreSavedText: () => void
		saveCurrentText: () => void
		setEditText: (input: {
			content: string
			entities: RichTextEntity[] | null | undefined
		}) => void
		textState: { changed: boolean; empty: boolean }
	}
	replyEditTarget: {
		clear: () => void
		target: MessageComposerTarget
	}
}) {
	const translation = useTranslation()
	const recordingMode = useRecordingMode()
	const returnToLiveEdge = useReturnToLiveEdge()
	const sendMessage = useSendMessage()
	const editMessage = useEditMessage(input.conversationId)
	const editTarget =
		input.replyEditTarget.target?.mode === 'edit'
			? input.replyEditTarget.target.message
			: null
	const draftError = getDraftErrorMessage(input.draftUploads.attachments)
	const hasMedia = editTarget === null && input.draftUploads.media.length > 0
	const isPending = editMessage.isPending || input.draftUploads.sending
	const canSubmit = getCanSubmit({
		audio: input.draftUploads.audio,
		editTarget,
		hasAttachmentError: input.draftUploads.hasAttachmentError,
		isPending,
		media: input.draftUploads.media,
		textState: input.editor.textState,
		uploading: input.draftUploads.uploading
	})

	useReplyEditTargetSync({
		attachmentsCount: input.draftUploads.attachments.length,
		clearTarget: input.replyEditTarget.clear,
		focusEditor: input.editor.focus,
		restoreSavedText: input.editor.restoreSavedText,
		saveCurrentText: input.editor.saveCurrentText,
		setEditText: input.editor.setEditText,
		setRecording: recordingMode.setRecording,
		target: input.replyEditTarget.target
	})

	function submit() {
		if (
			editMessage.isPending ||
			input.draftUploads.sending ||
			input.draftUploads.uploading ||
			input.draftUploads.hasAttachmentError
		) {
			return
		}

		const richTextPayload = getChatTextPayload(input.editor.getValue())
		if (
			input.draftUploads.media.length > 0 &&
			richTextPayload.content.length > MAX_CAPTION_LENGTH
		) {
			toast.error(translation.t('chat:composer.caption_too_long'))
			return
		}
		if (richTextPayload.content.length > MAX_MESSAGE_LENGTH) {
			toast.error(translation.t('chat:composer.message_too_long'))
			return
		}

		if (editTarget) {
			submitEditMessage({
				editMessage,
				editTarget,
				onSuccess: input.replyEditTarget.clear,
				richTextPayload,
				textChanged: input.editor.textState.changed
			})
			return
		}

		submitNewMessage(richTextPayload)
	}

	function submitNewMessage(richTextPayload: {
		content: string
		entities: RichTextEntity[] | undefined
	}) {
		const replyId =
			input.replyEditTarget.target?.mode === 'reply'
				? input.replyEditTarget.target.message.id
				: undefined

		if (input.draftUploads.audio) {
			if (isReadyAttachment(input.draftUploads.audio)) {
				returnToLiveEdge()
				sendAttachment(input.draftUploads.audio, { replyId }).then(
					() => undefined
				)
				input.replyEditTarget.clear()
			}
			return
		}

		if (input.draftUploads.media.length > 0) {
			if (input.draftUploads.media.every(isReadyAttachment)) {
				returnToLiveEdge()
				sendMediaAttachments(replyId, richTextPayload)
				input.editor.resetText()
				input.replyEditTarget.clear()
			}
			return
		}

		if (richTextPayload.content.length === 0) {
			return
		}

		/**
		 * Return the reader to the live edge only once a message is actually
		 * dispatched — the new message lands past any anchored jump window, so
		 * clearing the anchor makes it visible (a no-op on the live edge). Firing
		 * before the readiness/empty guards would drop the anchor on an aborted
		 * send.
		 */
		returnToLiveEdge()
		input.editor.resetText()
		input.replyEditTarget.clear()
		sendMessage.mutate({
			clientMessageId: crypto.randomUUID(),
			content: richTextPayload.content,
			conversationId: input.conversationId,
			entities: richTextPayload.entities,
			repliedToMessageId: replyId,
			type: 'text'
		})
	}

	function retryDraft() {
		const failedUploads = input.draftUploads.attachments.filter(
			(attachment) =>
				attachment.upload.status === 'error' ||
				(attachment.kind !== 'image' &&
					attachment.probe.status === 'error')
		)
		for (const attachment of failedUploads) {
			input.draftUploads.retryUpload(attachment.id)
		}
		if (failedUploads.length === 0) {
			submit()
		}
	}

	async function sendAttachment(
		item: ReadyComposerAttachment,
		options: {
			caption?: {
				content: string
				entities: RichTextEntity[] | undefined
			}
			replyId?: string
		} = {}
	) {
		const payload =
			item.send.status === 'error'
				? item.send.payload
				: buildAttachmentPayload(input.conversationId, item, options)
		input.draftUploads.patchAttachmentSend(item.id, { status: 'sending' })
		try {
			await sendMessage.mutateAsync(payload)
			input.draftUploads.removeAttachments([item.id])
		} catch (error) {
			const message = formatError(error)
			input.draftUploads.patchAttachmentSend(item.id, {
				message,
				payload,
				status: 'error'
			})
		}
	}

	function sendMediaAttachments(
		replyId: string | undefined,
		richTextPayload: {
			content: string
			entities: RichTextEntity[] | undefined
		}
	) {
		const readyMedia = input.draftUploads.media.flatMap((item) =>
			isReadyAttachment(item) ? [item] : []
		)
		const caption =
			richTextPayload.content.length > 0 ? richTextPayload : undefined
		const captioned = caption ? readyMedia.at(-1) : undefined

		async function sendReadyMedia() {
			for (const [index, item] of readyMedia.entries()) {
				await sendAttachment(item, {
					caption: item.id === captioned?.id ? caption : undefined,
					replyId: index === 0 ? replyId : undefined
				})
			}
		}

		sendReadyMedia().then(() => undefined)
	}

	return {
		canSubmit,
		draftError,
		editTarget,
		hasMedia,
		isPending,
		recording: recordingMode.recording,
		retryDraft,
		setRecording: recordingMode.setRecording,
		startRecording: recordingMode.startRecording,
		submit
	}
}

function useRecordingMode() {
	const translation = useTranslation()
	const [recording, setRecording] = useState(false)

	function startRecording() {
		if (!getSupportedRecordingMimeType()) {
			toast.error(translation.t('chat:composer.recording_unavailable'))
			return
		}
		setRecording(true)
	}

	return { recording, setRecording, startRecording }
}

function submitEditMessage(input: {
	editMessage: {
		mutate: (
			value: {
				content: string
				entities: RichTextEntity[] | undefined
				id: string
			},
			options: { onSuccess: () => void }
		) => void
	}
	editTarget: ChatMessage
	onSuccess: () => void
	richTextPayload: {
		content: string
		entities: RichTextEntity[] | undefined
	}
	textChanged: boolean
}) {
	if (
		!input.textChanged ||
		(input.editTarget.type === 'text' &&
			input.richTextPayload.content.length === 0)
	) {
		return
	}
	input.editMessage.mutate(
		{
			content: input.richTextPayload.content,
			entities: input.richTextPayload.entities,
			id: input.editTarget.id
		},
		{ onSuccess: input.onSuccess }
	)
}

function useReplyEditTargetSync(input: {
	attachmentsCount: number
	clearTarget: () => void
	focusEditor: () => void
	restoreSavedText: () => void
	saveCurrentText: () => void
	setEditText: (input: {
		content: string
		entities: RichTextEntity[] | null | undefined
	}) => void
	setRecording: (recording: boolean) => void
	target: MessageComposerTarget
}) {
	const translation = useTranslation()
	const previousTargetRef = useRef<MessageComposerTarget>(null)
	const applyTargetChange = useEffectEvent(
		(
			nextTarget: MessageComposerTarget,
			previousTarget: MessageComposerTarget
		) => {
			if (nextTarget?.mode === 'edit') {
				if (input.attachmentsCount > 0) {
					toast.error(
						translation.t('chat:composer.finish_upload_first')
					)
					input.clearTarget()
					return
				}

				if (previousTarget?.mode !== 'edit') {
					input.saveCurrentText()
				}
				input.setRecording(false)
				input.setEditText(nextTarget.message)
				input.focusEditor()
				return
			}

			if (previousTarget?.mode === 'edit') {
				input.restoreSavedText()
				input.focusEditor()
				return
			}

			if (nextTarget?.mode === 'reply') {
				input.focusEditor()
			}
		}
	)

	useEffect(() => {
		const previousTarget = previousTargetRef.current
		previousTargetRef.current = input.target
		applyTargetChange(input.target, previousTarget)
	}, [input.target])
}

function getCanSubmit(input: {
	audio: Extract<ComposerAttachment, { kind: 'audio' }> | null
	editTarget: ChatMessage | null
	hasAttachmentError: boolean
	isPending: boolean
	media: ComposerAttachment[]
	textState: { changed: boolean; empty: boolean }
	uploading: boolean
}) {
	if (input.isPending || input.uploading || input.hasAttachmentError) {
		return false
	}

	if (input.editTarget) {
		return (
			input.textState.changed &&
			(input.editTarget.type !== 'text' || !input.textState.empty)
		)
	}

	if (input.audio) {
		return isReadyAttachment(input.audio)
	}

	if (input.media.length > 0) {
		return input.media.every(isReadyAttachment)
	}

	return !input.textState.empty
}

function getDraftErrorMessage(attachments: ComposerAttachment[]) {
	for (const attachment of attachments) {
		if (attachment.upload.status === 'error') {
			return formatError(attachment.upload.error)
		}
		if (attachment.send.status === 'error') {
			return attachment.send.message
		}
		if (
			attachment.kind !== 'image' &&
			attachment.probe.status === 'error'
		) {
			return attachment.probe.message
		}
	}
	return null
}
