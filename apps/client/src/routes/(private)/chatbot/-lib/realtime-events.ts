import { zChatbotMessageImage } from '@repo/sdk/zod'
import { z } from 'zod'

/** Personal channel (`personal:chatbot_<userId>`): conversation-list lifecycle events. */
const personalEventSchema = z.discriminatedUnion('type', [
	z.object({
		type: z.literal('conversation:created'),
		id: z.string(),
		title: z.string().nullable(),
		createdAt: z.string(),
		updatedAt: z.string()
	}),
	z.object({
		type: z.literal('conversation:renamed'),
		id: z.string(),
		title: z.string().nullable()
	}),
	z.object({
		type: z.literal('conversation:updated'),
		id: z.string(),
		lastMessageId: z.string(),
		lastMessageAt: z.string()
	}),
	z.object({
		type: z.literal('conversation:deleted'),
		id: z.string()
	})
])

/** Conversation channel (`conversation:<id>`): message lifecycle events for the open thread. */
const conversationEventSchema = z.discriminatedUnion('type', [
	z.object({
		type: z.literal('message:created'),
		id: z.string(),
		conversationId: z.string(),
		role: z.enum(['user', 'assistant', 'system']),
		content: z.string(),
		createdAt: z.string(),
		images: z.array(zChatbotMessageImage)
	}),
	z.object({
		type: z.literal('message:deleted'),
		id: z.string(),
		conversationId: z.string()
	})
])

export function parsePersonalEvent(data: unknown) {
	return personalEventSchema.safeParse(normalizeEnvelope(data)).data ?? null
}

export function parseConversationEvent(data: unknown) {
	return (
		conversationEventSchema.safeParse(normalizeEnvelope(data)).data ?? null
	)
}

/** Publications arrive as `{ type, ...payload }` or `{ type, data: { ...payload } }`; flatten both before matching. */
function normalizeEnvelope(raw: unknown) {
	if (typeof raw !== 'object' || raw === null) {
		return raw
	}
	const type =
		'type' in raw && typeof raw.type === 'string' ? raw.type : undefined
	const payload =
		'data' in raw && typeof raw.data === 'object' && raw.data !== null
			? raw.data
			: raw
	return { ...payload, type }
}
