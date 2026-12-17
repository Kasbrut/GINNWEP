import { assetsCreateAssets } from '@repo/sdk/gen'
import { useUpload } from '@repo/ui/hooks/use-upload'
import { useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import {
	type ComposerAttachment,
	type ComposerAttachmentState,
	getChatMediaKind,
	MAX_AUDIO_BYTES,
	MAX_MEDIA_BYTES_BY_KIND,
	probeAudio,
	probeVideo
} from '@/modules/chat/components/message-composer/uploads'

export function useMessageComposerDraftUploads() {
	const translation = useTranslation()
	const [attachmentState, setAttachmentState] = useState<
		Record<
			string,
			ComposerAttachmentState & { send: ComposerAttachment['send'] }
		>
	>({})
	const uploadManager = useUpload({
		concurrency: 3,
		presign: async (file) => {
			const response = await assetsCreateAssets({
				body: {
					data: {
						fileName: file.name,
						mimeType: file.type,
						sizeInBytes: file.size,
						scope: uploadScope(file)
					}
				}
			})
			return {
				upload: response.data.upload,
				backendId: response.data.id
			}
		}
	})
	const attachments = Object.entries(uploadManager.files).flatMap(
		([id, upload]) => {
			const state = attachmentState[id]
			return state ? [{ id, upload, ...state }] : []
		}
	)
	const media = attachments.filter(
		(attachment) => attachment.kind !== 'audio'
	)
	const audio =
		attachments.find((attachment) => attachment.kind === 'audio') ?? null
	const uploading = attachments.some(
		(attachment) =>
			attachment.upload.status === 'uploading' ||
			(attachment.kind !== 'image' &&
				attachment.probe.status === 'pending')
	)
	const hasAttachmentError = attachments.some(
		(attachment) =>
			attachment.upload.status === 'error' ||
			(attachment.kind !== 'image' && attachment.probe.status === 'error')
	)
	const sending = attachments.some(
		(attachment) => attachment.send.status === 'sending'
	)

	function addFiles(files: FileList | null) {
		if (!files) {
			return
		}

		for (const file of Array.from(files)) {
			const kind = getChatMediaKind(file)

			if (!kind) {
				toast.error(translation.t('chat:composer.unsupported_media'))
				continue
			}

			if (file.size > MAX_MEDIA_BYTES_BY_KIND[kind]) {
				toast.error(translation.t('chat:composer.media_too_large'))
				continue
			}

			const id = uploadManager.upload(file)
			if (!id) {
				continue
			}

			setAttachmentState((current) => ({
				...current,
				[id]:
					kind === 'video'
						? {
								kind,
								probe: { status: 'pending' },
								send: { status: 'idle' }
							}
						: { kind, send: { status: 'idle' } }
			}))

			if (kind === 'video') {
				probeVideo(file).then((probe) => {
					setAttachmentState((current) =>
						current[id]?.kind === 'video'
							? { ...current, [id]: { ...current[id], probe } }
							: current
					)
				})
			}
		}
	}

	function setAudioFile(file: File, durationMs?: number) {
		if (file.size > MAX_AUDIO_BYTES) {
			toast.error(translation.t('chat:composer.media_too_large'))
			return
		}

		if (audio) {
			removeAttachments([audio.id])
		}

		const id = uploadManager.upload(file)
		if (!id) {
			return
		}

		setAttachmentState((current) => ({
			...current,
			[id]: {
				kind: 'audio',
				probe: { status: 'pending' },
				send: { status: 'idle' }
			}
		}))
		probeAudio(file, durationMs).then((probe) => {
			setAttachmentState((current) =>
				current[id]?.kind === 'audio'
					? { ...current, [id]: { ...current[id], probe } }
					: current
			)
		})
	}

	function removeAttachments(ids: string[]) {
		for (const id of ids) {
			uploadManager.remove(id)
		}
		setAttachmentState((current) => {
			const next = { ...current }
			for (const id of ids) {
				delete next[id]
			}
			return next
		})
	}

	function patchAttachmentSend(id: string, send: ComposerAttachment['send']) {
		setAttachmentState((current) =>
			current[id]
				? { ...current, [id]: { ...current[id], send } }
				: current
		)
	}

	function retryUpload(id: string) {
		const attachment = attachments.find((item) => item.id === id)
		if (!attachment) {
			return
		}

		patchAttachmentSend(id, { status: 'idle' })
		if (attachment.upload.status === 'error') {
			uploadManager.retry(id)
		}
		retryProbe(attachment, uploadManager.getFile(id))
	}

	function retryProbe(attachment: ComposerAttachment, file: File | null) {
		if (!file) {
			return
		}

		if (
			attachment.kind === 'video' &&
			attachment.probe.status === 'error'
		) {
			patchProbePending(attachment.id, 'video')
			probeVideo(file).then((probe) => {
				setAttachmentState((current) => {
					const currentAttachment = current[attachment.id]
					if (currentAttachment?.kind !== 'video') {
						return current
					}
					return {
						...current,
						[attachment.id]: {
							...currentAttachment,
							probe
						}
					}
				})
			})
		}

		if (
			attachment.kind === 'audio' &&
			attachment.probe.status === 'error'
		) {
			patchProbePending(attachment.id, 'audio')
			probeAudio(file).then((probe) => {
				setAttachmentState((current) => {
					const currentAttachment = current[attachment.id]
					if (currentAttachment?.kind !== 'audio') {
						return current
					}
					return {
						...current,
						[attachment.id]: {
							...currentAttachment,
							probe
						}
					}
				})
			})
		}
	}

	function patchProbePending(id: string, kind: 'audio' | 'video') {
		setAttachmentState((current) =>
			current[id]?.kind === kind
				? {
						...current,
						[id]: {
							...current[id],
							probe: { status: 'pending' }
						}
					}
				: current
		)
	}

	return {
		addFiles,
		attachments,
		audio,
		hasAttachmentError,
		media,
		patchAttachmentSend,
		removeAttachments,
		retryUpload,
		sending,
		setAudioFile,
		uploading
	}
}

function uploadScope(file: { type: string }) {
	// Recordings carry a codec-suffixed mime ('audio/webm;codecs=opus'), so
	// match by prefix instead of the scopes' exact mime lists.
	if (file.type.startsWith('audio/')) {
		return 'chat_audio'
	}
	return file.type.startsWith('video/') ? 'chat_video' : 'chat_image'
}
