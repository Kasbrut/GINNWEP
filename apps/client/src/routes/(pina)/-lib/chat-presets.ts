import type { TKey } from '@/lib/i18n'

/** Ready-made questions, each with the answer another grandchild sends back. */
export const CHAT_PRESETS = [
	{
		id: 'xanax',
		ask: 'pina:chat.presets.xanax.ask',
		reply: 'pina:chat.presets.xanax.reply'
	},
	{
		id: 'kevin',
		ask: 'pina:chat.presets.kevin.ask',
		reply: 'pina:chat.presets.kevin.reply'
	},
	{
		id: 'valium',
		ask: 'pina:chat.presets.valium.ask',
		reply: 'pina:chat.presets.valium.reply'
	},
	{
		id: 'stock',
		ask: 'pina:chat.presets.stock.ask',
		reply: 'pina:chat.presets.stock.reply'
	},
	{
		id: 'swap',
		ask: 'pina:chat.presets.swap.ask',
		reply: 'pina:chat.presets.swap.reply'
	},
	{
		id: 'sleeping',
		ask: 'pina:chat.presets.sleeping.ask',
		reply: 'pina:chat.presets.sleeping.reply'
	}
] as const satisfies readonly { id: string; ask: TKey; reply: TKey }[]

export type PresetId = (typeof CHAT_PRESETS)[number]['id']

/** Answers to a message typed by hand, taken in turn. */
export const CHAT_QUIPS = [
	'pina:chat.quips.kevin',
	'pina:chat.quips.paolo',
	'pina:chat.quips.doctor',
	'pina:chat.quips.she'
] as const satisfies readonly TKey[]
