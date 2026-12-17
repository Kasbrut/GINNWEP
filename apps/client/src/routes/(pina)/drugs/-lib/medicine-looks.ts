import bar from '@/assets/pina/pills/bar.svg'
import half from '@/assets/pina/pills/half.svg'
import leaf from '@/assets/pina/pills/leaf.svg'
import round from '@/assets/pina/pills/round.svg'
import smile from '@/assets/pina/pills/smile.svg'
import vee from '@/assets/pina/pills/vee.svg'
import type { TKey } from '@/lib/i18n'

const TABLETS = {
	doseKey: 'pina:drugs.dose',
	stockKey: 'pina:drugs.stock',
	doseLabelKey: 'pina:drugs.form.dose',
	stockLabelKey: 'pina:drugs.form.stock',
	countKey: 'pina:history.tablets'
} as const satisfies Record<string, TKey>

const JOINTS = {
	doseKey: 'pina:drugs.dose_joints',
	stockKey: 'pina:drugs.stock_joints',
	doseLabelKey: 'pina:drugs.form.dose_joints',
	stockLabelKey: 'pina:drugs.form.stock_joints',
	countKey: 'pina:history.joints'
} as const satisfies Record<keyof typeof TABLETS, TKey>

/** The drawing, the unit it is counted in and Grandma's remark that go with each medicine. */
export const MEDICINE_LOOKS = {
	cannabis: {
		image: leaf,
		noteKey: 'pina:drugs.notes.cannabis',
		unit: JOINTS
	},
	xanax: { image: bar, noteKey: 'pina:drugs.notes.xanax', unit: TABLETS },
	lexotan: {
		image: half,
		noteKey: 'pina:drugs.notes.lexotan',
		unit: TABLETS
	},
	valium: { image: vee, noteKey: 'pina:drugs.notes.valium', unit: TABLETS },
	ecstasy: {
		image: smile,
		noteKey: 'pina:drugs.notes.ecstasy',
		unit: TABLETS
	},
	generic: {
		image: round,
		noteKey: 'pina:drugs.notes.generic',
		unit: TABLETS
	}
} as const satisfies Record<
	string,
	{ image: string; noteKey: TKey; unit: typeof JOINTS | typeof TABLETS }
>
