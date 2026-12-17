import { ASSET_SCOPE_CONFIG } from '@repo/sdk/asset-constants'
import type { ChatSendMessageData } from '@repo/sdk/gen'
import type { FileUploadState } from '@repo/ui/hooks/use-upload'
import { getAudioWaveform, getMediaDurationMs } from '@repo/ui/media'
import { formatError } from '@repo/ui/utils'

type Probe<Result> =
	| { status: 'error'; message: string }
	| { status: 'pending' }
	| ({ status: 'ready' } & Result)

export type ChatSendMessagePayload = Extract<
	Required<ChatSendMessageData['body']>['data'],
	{ type: 'audio' } | { type: 'image' } | { type: 'video' }
>

export type ComposerAttachmentState =
	| { kind: 'image' }
	| { kind: 'video'; probe: Probe<{ durationMs: number }> }
	| {
			kind: 'audio'
			probe: Probe<{ durationMs: number; waveform: number[] }>
	  }

export type ComposerAttachment = ComposerAttachmentState & {
	id: string
	send:
		| { status: 'error'; message: string; payload: ChatSendMessagePayload }
		| { status: 'idle' }
		| { status: 'sending' }
	upload: FileUploadState
}

export type ReadyComposerAttachment = ComposerAttachment & {
	upload: Extract<FileUploadState, { status: 'done' }>
} & (
		| { kind: 'image' }
		| { kind: 'video'; probe: { status: 'ready'; durationMs: number } }
		| {
				kind: 'audio'
				probe: {
					status: 'ready'
					durationMs: number
					waveform: number[]
				}
		  }
	)

export const MEDIA_UPLOAD_SCOPE_BY_KIND = {
	audio: 'chat_audio',
	image: 'chat_image',
	video: 'chat_video'
} as const

export const MAX_MEDIA_BYTES_BY_KIND = {
	image: ASSET_SCOPE_CONFIG.chat_image.maxSizeBytes,
	video: ASSET_SCOPE_CONFIG.chat_video.maxSizeBytes
} as const
export const MAX_AUDIO_BYTES = ASSET_SCOPE_CONFIG.chat_audio.maxSizeBytes

export const CHAT_ATTACHMENT_ACCEPT = (['image', 'video'] as const)
	.flatMap(
		(kind) =>
			ASSET_SCOPE_CONFIG[MEDIA_UPLOAD_SCOPE_BY_KIND[kind]]
				.allowedMimeTypes
	)
	.join(',')

export function getChatMediaKind(file: { type: string }) {
	if (
		ASSET_SCOPE_CONFIG.chat_image.allowedMimeTypes.some(
			(type) => type === file.type
		)
	) {
		return 'image'
	}
	if (
		ASSET_SCOPE_CONFIG.chat_video.allowedMimeTypes.some(
			(type) => type === file.type
		)
	) {
		return 'video'
	}
	return null
}

export function isReadyAttachment(
	attachment: ComposerAttachment
): attachment is ReadyComposerAttachment {
	return (
		attachment.upload.status === 'done' &&
		(attachment.kind === 'image' || attachment.probe.status === 'ready')
	)
}

export function probeVideo(file: File) {
	return getMediaDurationMs(file, 'video')
		.then((durationMs) => ({ durationMs, status: 'ready' as const }))
		.catch((error: unknown) => ({
			message: formatError(error),
			status: 'error' as const
		}))
}

export async function probeAudio(file: File, fallbackDurationMs?: number) {
	try {
		// Decode the waveform once; MediaRecorder blobs often lack seekable
		// duration, so reuse this waveform on the fallback path instead of decoding again.
		const waveform = await getAudioWaveform(file)
		try {
			const durationMs = await getMediaDurationMs(file, 'audio')
			return {
				durationMs,
				status: 'ready' as const,
				waveform
			}
		} catch (durationError) {
			if (fallbackDurationMs === undefined) {
				return {
					message: formatError(durationError),
					status: 'error' as const
				}
			}
			return {
				durationMs: fallbackDurationMs,
				status: 'ready' as const,
				waveform
			}
		}
	} catch (waveformError) {
		return {
			message: formatError(waveformError),
			status: 'error' as const
		}
	}
}
