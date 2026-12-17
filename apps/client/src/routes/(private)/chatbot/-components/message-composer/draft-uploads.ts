import { AssetScope } from '@repo/sdk/asset-constants'
import { assetsCreateAssets } from '@repo/sdk/gen'
import { useUpload } from '@repo/ui/hooks/use-upload'
import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import {
	CHATBOT_IMAGE_FORMAT_LABEL,
	CHATBOT_IMAGE_MAX_BYTES,
	CHATBOT_IMAGE_MAX_COUNT,
	CHATBOT_IMAGE_MAX_MEGABYTES,
	isChatbotImage
} from '@/routes/(private)/chatbot/-components/message-composer/uploads'

export function useChatbotDraftUploads(conversationId: string) {
	const translation = useTranslation()
	const uploadManager = useUpload({
		concurrency: 3,
		presign: async (file) => {
			const response = await assetsCreateAssets({
				body: {
					data: {
						fileName: file.name,
						mimeType: file.type,
						scope: AssetScope.ChatbotImage,
						sizeInBytes: file.size
					}
				}
			})
			return { backendId: response.data.id, upload: response.data.upload }
		}
	})
	const attachments = Object.entries(uploadManager.files).map(
		([id, upload]) => ({ id, upload })
	)

	/** Blob urls minted for optimistic messages, revoked on conversation teardown. */
	const retiredUrlsRef = useRef<string[]>([])
	const latestRef = useRef({ attachments, remove: uploadManager.remove })
	useEffect(() => {
		latestRef.current = { attachments, remove: uploadManager.remove }
	})

	/**
	 * Optimistic thumbnails for the message just sent. `clear()` revokes each
	 * upload's own blob url, so mint independent urls from the underlying files
	 * that outlive it; they show until the persisted signed URLs land via the
	 * settled realtime message, then are revoked when the conversation unmounts.
	 */
	function takeStableImages() {
		return attachments.flatMap((attachment) => {
			if (attachment.upload.status !== 'done') {
				return []
			}
			// The upload's own blob url is revoked by clear()/remove() right after this,
			// so mint an independent url from the file. Without the file there is no
			// stable url to hand out, so skip the preview and let the persisted signed
			// url arrive via realtime rather than render a soon-to-be-revoked blob.
			const file = uploadManager.getFile(attachment.id)
			if (!file) {
				return []
			}
			const url = URL.createObjectURL(file)
			retiredUrlsRef.current.push(url)
			return [
				{
					id: attachment.upload.backendId,
					image: {
						url,
						blurhash: null,
						width: null,
						height: null,
						variants: null
					}
				}
			]
		})
	}

	/** Staged images are conversation-scoped: leaving the conversation discards them so they cannot attach to another thread. */
	// biome-ignore lint/correctness/useExhaustiveDependencies: conversation id gates the cleanup, not the effect body.
	useEffect(
		() => () => {
			for (const attachment of latestRef.current.attachments) {
				latestRef.current.remove(attachment.id)
			}
			for (const url of retiredUrlsRef.current) {
				URL.revokeObjectURL(url)
			}
			retiredUrlsRef.current = []
		},
		[conversationId]
	)

	function addFiles(files: FileList | null) {
		if (!files) {
			return
		}

		let remaining = CHATBOT_IMAGE_MAX_COUNT - attachments.length
		for (const file of Array.from(files)) {
			if (!isChatbotImage(file) || file.size > CHATBOT_IMAGE_MAX_BYTES) {
				toast.error(
					translation.t('chatbot:composer.invalid_image', {
						formats: CHATBOT_IMAGE_FORMAT_LABEL,
						size: CHATBOT_IMAGE_MAX_MEGABYTES
					})
				)
				continue
			}
			if (remaining <= 0) {
				toast.error(
					translation.t('chatbot:composer.image_limit', {
						count: CHATBOT_IMAGE_MAX_COUNT
					})
				)
				break
			}
			if (uploadManager.upload(file) !== null) {
				remaining -= 1
			}
		}
	}

	function clear() {
		for (const attachment of attachments) {
			uploadManager.remove(attachment.id)
		}
	}

	return {
		addFiles,
		attachments,
		clear,
		remove: uploadManager.remove,
		retry: uploadManager.retry,
		takeStableImages
	}
}
