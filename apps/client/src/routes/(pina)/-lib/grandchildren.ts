import annaPortrait from '@/assets/pina/anna.svg'
import lucaPortrait from '@/assets/pina/luca.svg'
import paoloPortrait from '@/assets/pina/paolo.svg'
import type { TKey } from '@/lib/i18n'

export const GRANDCHILDREN = {
	anna: {
		name: 'Anna',
		portrait: annaPortrait,
		lineKey: 'pina:grandchildren.anna'
	},
	luca: {
		name: 'Luca',
		portrait: lucaPortrait,
		lineKey: 'pina:grandchildren.luca'
	},
	paolo: {
		name: 'Paolo',
		portrait: paoloPortrait,
		lineKey: 'pina:grandchildren.paolo'
	}
} as const satisfies Record<
	string,
	{ name: string; portrait: string; lineKey: TKey }
>

export type GrandchildId = keyof typeof GRANDCHILDREN

export const GRANDCHILD_IDS = [
	'anna',
	'luca',
	'paolo'
] as const satisfies readonly GrandchildId[]
