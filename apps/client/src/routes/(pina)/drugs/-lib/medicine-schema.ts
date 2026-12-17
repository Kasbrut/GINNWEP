import { z } from 'zod'
import i18n from '@/lib/i18n'

const positive = z
	.number({ error: () => i18n.t('pina:drugs.errors.positive') })
	.int({ error: () => i18n.t('pina:drugs.errors.positive') })
	.min(1, { error: () => i18n.t('pina:drugs.errors.positive') })

const time = z
	.string()
	.min(1, { error: () => i18n.t('pina:drugs.errors.time') })

/** Everything a grandchild can configure. The first dose falls on `startsOn`. */
export const MedicineSchema = z.object({
	name: z
		.string()
		.trim()
		.min(1, { error: () => i18n.t('pina:drugs.errors.name') }),
	dose: positive,
	frequency: z.discriminatedUnion('type', [
		z.object({
			type: z.literal('fixed'),
			times: z.array(z.object({ time })).min(1)
		}),
		z.object({
			type: z.literal('interval'),
			hours: positive,
			firstTime: time
		}),
		z.object({ type: z.literal('as_needed'), maxPerDay: positive })
	]),
	startsOn: z
		.string()
		.min(1, { error: () => i18n.t('pina:drugs.errors.date') }),
	duration: z.discriminatedUnion('type', [
		z.object({ type: z.literal('ongoing') }),
		z.object({ type: z.literal('days'), days: positive })
	]),
	stock: z
		.number({ error: () => i18n.t('pina:drugs.errors.stock') })
		.int({ error: () => i18n.t('pina:drugs.errors.stock') })
		.min(0, { error: () => i18n.t('pina:drugs.errors.stock') })
})

export type MedicineConfig = z.infer<typeof MedicineSchema>
