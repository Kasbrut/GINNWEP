import { ASSET_SCOPE_CONFIG, AssetScope } from '@repo/sdk/asset-constants'
import { zChatbotSendMessageData } from '@repo/sdk/zod'
import { raise, zodArrayMaxLength } from '@repo/ui/utils'

const chatbotImageConfig = ASSET_SCOPE_CONFIG[AssetScope.ChatbotImage]

/** Human labels for the accepted types; an unmapped type falls back to its raw mime. */
const IMAGE_MIME_LABELS: Record<string, string> = {
	'image/jpeg': 'JPG',
	'image/png': 'PNG',
	'image/webp': 'WebP'
}

export const CHATBOT_IMAGE_MAX_BYTES = chatbotImageConfig.maxSizeBytes
export const CHATBOT_IMAGE_ACCEPT =
	chatbotImageConfig.allowedMimeTypes.join(',')
export const CHATBOT_IMAGE_MAX_COUNT =
	zodArrayMaxLength(
		zChatbotSendMessageData.shape.body.shape.data.shape.imageAssetIds
	) ?? raise('Chatbot SDK schema is missing the image attachment limit')

/** Limit surfaced in the invalid-image message; derived from the scope config so the copy tracks the enforced size. */
export const CHATBOT_IMAGE_MAX_MEGABYTES = Math.round(
	CHATBOT_IMAGE_MAX_BYTES / 1024 / 1024
)
/** Accepted-type labels for the invalid-image message, derived from the scope config. */
export const CHATBOT_IMAGE_FORMAT_LABEL = chatbotImageConfig.allowedMimeTypes
	.map((type) => IMAGE_MIME_LABELS[type] ?? type)
	.join(', ')

export function isChatbotImage(file: { type: string }) {
	return chatbotImageConfig.allowedMimeTypes.some(
		(type) => type === file.type
	)
}
