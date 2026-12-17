import type { RichTextEntity } from '@repo/ui/components/rich-text-editor/value'
import type {
	ChatSendMessagePayload,
	ReadyComposerAttachment
} from '@/modules/chat/components/message-composer/uploads'

export function buildAttachmentPayload(
	conversationId: string,
	item: ReadyComposerAttachment,
	options: {
		caption?: { content: string; entities: RichTextEntity[] | undefined }
		replyId?: string
	}
) {
	const clientMessageId = crypto.randomUUID()

	if (item.kind === 'audio') {
		return {
			assetId: item.upload.backendId,
			clientMessageId,
			conversationId,
			durationMs: item.probe.durationMs,
			repliedToMessageId: options.replyId,
			type: 'audio',
			waveform: item.probe.waveform
		} satisfies ChatSendMessagePayload
	}

	if (item.kind === 'video') {
		return {
			assetId: item.upload.backendId,
			clientMessageId,
			content: options.caption?.content || undefined,
			conversationId,
			durationMs: item.probe.durationMs,
			entities: options.caption?.entities,
			repliedToMessageId: options.replyId,
			type: 'video'
		} satisfies ChatSendMessagePayload
	}

	return {
		assetId: item.upload.backendId,
		clientMessageId,
		content: options.caption?.content || undefined,
		conversationId,
		entities: options.caption?.entities,
		repliedToMessageId: options.replyId,
		type: 'image'
	} satisfies ChatSendMessagePayload
}
