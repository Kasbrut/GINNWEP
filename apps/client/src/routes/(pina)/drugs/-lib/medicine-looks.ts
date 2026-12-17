import bar from '@/assets/pina/pills/bar.svg'
import half from '@/assets/pina/pills/half.svg'
import leaf from '@/assets/pina/pills/leaf.svg'
import round from '@/assets/pina/pills/round.svg'
import smile from '@/assets/pina/pills/smile.svg'
import vee from '@/assets/pina/pills/vee.svg'
import type { TKey } from '@/lib/i18n'

/** The pill drawing and Grandma's remark that go with each medicine. */
export const MEDICINE_LOOKS = {
	cannabis: { image: leaf, noteKey: 'pina:drugs.notes.cannabis' },
	xanax: { image: bar, noteKey: 'pina:drugs.notes.xanax' },
	lexotan: { image: half, noteKey: 'pina:drugs.notes.lexotan' },
	valium: { image: vee, noteKey: 'pina:drugs.notes.valium' },
	ecstasy: { image: smile, noteKey: 'pina:drugs.notes.ecstasy' },
	generic: { image: round, noteKey: 'pina:drugs.notes.generic' }
} as const satisfies Record<string, { image: string; noteKey: TKey }>
