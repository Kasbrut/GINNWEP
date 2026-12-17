import { format } from 'date-fns'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { CHAT_QUIPS, type PresetId } from '@/routes/(pina)/-lib/chat-presets'
import {
	GRANDCHILD_IDS,
	type GrandchildId
} from '@/routes/(pina)/-lib/grandchildren'
import { getNow } from '@/routes/(pina)/-lib/now'

export interface ChatMessage {
	/** What was said: a preset question, its answer, or something the app noticed. */
	body:
		| { kind: 'ask'; presetId: PresetId }
		| { kind: 'reply'; presetId: PresetId }
		| { kind: 'text'; text: string }
		| { kind: 'quip'; index: number }
		| {
				kind: 'event'
				event: 'given' | 'skipped' | 'undone'
				medicine: string
		  }
	by: GrandchildId
	/** "HH:mm" on the day of NOW. */
	at: string
	id: number
}

interface ChatState {
	/** How many messages each grandchild has seen. */
	lastRead: Record<GrandchildId, number>
	messages: readonly ChatMessage[]
}

const SEED_MESSAGES = [
	{
		id: 1,
		by: 'anna',
		at: '08:05',
		body: { kind: 'event', event: 'given', medicine: 'Cannabis' }
	}
] as const satisfies readonly ChatMessage[]

/** The grandchildren's shared chat. Stands in for the backend, and resets to the seed. */
export const useChatStore = create(
	persist<ChatState>(
		() => ({
			messages: SEED_MESSAGES,
			lastRead: { anna: 1, luca: 0, paolo: 0 }
		}),
		{ name: 'pina-chat' }
	)
)

/** Who is "typing" right now; never saved, a reload just stops the dots. */
export const useTypingStore = create<{ who: GrandchildId | null }>(() => ({
	who: null
}))

/** Adds a message; ids only grow, so the newest message always has the biggest. */
function append(message: Omit<ChatMessage, 'id' | 'at'>) {
	useChatStore.setState((state) => ({
		messages: [
			...state.messages,
			{
				...message,
				id: state.messages.length + 1,
				at: format(getNow(), 'HH:mm')
			}
		]
	}))
}

/** What the app noticed about a dose, told to every grandchild. */
export function postDoseEvent(
	by: GrandchildId,
	event: 'given' | 'skipped' | 'undone',
	medicine: string
) {
	append({ by, body: { kind: 'event', event, medicine } })
}

/** Sends a preset question; the next grandchild in line answers shortly after. */
export function askPreset(by: GrandchildId, presetId: PresetId) {
	append({ by, body: { kind: 'ask', presetId } })
	replyLater(by, { kind: 'reply', presetId })
}

/** Sends what was typed; someone always has a comment. */
export function sendText(by: GrandchildId, text: string) {
	append({ by, body: { kind: 'text', text } })
	replyLater(by, {
		kind: 'quip',
		index: useChatStore.getState().messages.length % CHAT_QUIPS.length
	})
}

function replyLater(by: GrandchildId, body: ChatMessage['body']) {
	const replier = GRANDCHILD_IDS.filter((id) => id !== by)[
		useChatStore.getState().messages.length % 2
	]

	if (replier) {
		useTypingStore.setState({ who: replier })
		setTimeout(() => {
			useTypingStore.setState({ who: null })
			append({ by: replier, body })
		}, 1800)
	}
}

export function markRead(grandchildId: GrandchildId, seen: number) {
	useChatStore.setState((state) => ({
		lastRead: { ...state.lastRead, [grandchildId]: seen }
	}))
}
