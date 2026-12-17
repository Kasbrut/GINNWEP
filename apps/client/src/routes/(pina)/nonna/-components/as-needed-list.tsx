import { Button } from '@repo/ui/button'
import { ButtonLink } from '@repo/ui/components/button-link'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import type { GrandchildId } from '@/routes/(pina)/-lib/grandchildren'
import { toLocalIso, useNow } from '@/routes/(pina)/-lib/now'
import {
	giveDose,
	undoDose,
	useDoseStore
} from '@/routes/(pina)/-stores/dose-store'
import {
	type Medicine,
	useMedicineStore
} from '@/routes/(pina)/-stores/medicine-store'
import { MEDICINE_LOOKS } from '@/routes/(pina)/drugs/-lib/medicine-looks'

/** Medicines without a schedule, each held to its daily maximum. */
export function AsNeededList({ grandchildId }: { grandchildId: GrandchildId }) {
	const { t } = useTranslation()
	const medicines = useMedicineStore((state) => state.medicines)
	const rows = medicines.flatMap((medicine) =>
		medicine.frequency.type === 'as_needed'
			? [{ maxPerDay: medicine.frequency.maxPerDay, medicine }]
			: []
	)

	if (rows.length === 0) {
		return (
			<p className='rounded-3xl border-4 border-poster-ink border-dashed px-5 py-8 text-center'>
				{t('pina:ask.other.empty')}
			</p>
		)
	}

	return (
		<ul className='flex flex-col gap-4'>
			{rows.map(({ maxPerDay, medicine }) => (
				<AsNeededCard
					grandchildId={grandchildId}
					key={medicine.id}
					maxPerDay={maxPerDay}
					medicine={medicine}
				/>
			))}
		</ul>
	)
}

function AsNeededCard({
	grandchildId,
	maxPerDay,
	medicine
}: {
	grandchildId: GrandchildId
	maxPerDay: number
	medicine: Medicine
}) {
	const { t } = useTranslation()
	const at = toLocalIso(useNow())
	const entries = useDoseStore((state) => state.entries)
	const look = MEDICINE_LOOKS[medicine.look]
	const givenToday = entries.filter(
		(entry) =>
			entry.medicineId === medicine.id &&
			entry.status === 'given' &&
			entry.at.slice(0, 10) === at.slice(0, 10)
	).length
	const dosesLeft = Math.max(0, maxPerDay - givenToday)
	const isOut = medicine.stock < medicine.dose

	return (
		<li className='rounded-3xl border-4 border-poster-ink bg-poster-foam p-4 shadow-[0_6px_0_var(--color-poster-ink)]'>
			<div className='flex items-center gap-3'>
				<img
					alt=''
					className='size-16 shrink-0'
					height={64}
					src={look.image}
					width={64}
				/>
				<div className='min-w-0 flex-1 leading-snug'>
					<h2 className='break-words font-poster-title text-2xl leading-tight'>
						{medicine.name}
					</h2>
					<p>{t(look.unit.countKey, { count: medicine.dose })}</p>
					<p className='font-bold'>
						{isOut && t('pina:ask.out')}
						{!isOut &&
							(dosesLeft > 0
								? t('pina:ask.left_today', { count: dosesLeft })
								: t('pina:ask.max_reached'))}
					</p>
				</div>
			</div>
			{isOut && (
				<ButtonLink
					className='mt-3 h-13 w-full rounded-full bg-poster-ink text-base text-poster-foam'
					to='/drugs'
				>
					{t('pina:ask.restock')}
				</ButtonLink>
			)}
			{!isOut && dosesLeft > 0 && (
				<Button
					className='mt-3 h-13 w-full rounded-full bg-poster-hull-shade text-base text-poster-foam hover:bg-poster-hull focus-visible:ring-poster-ink'
					onClick={() => {
						giveDose({ at, dueAt: null, grandchildId, medicine })
						toast.success(
							t('pina:give.done', { name: medicine.name }),
							{
								action: {
									label: t('pina:give.undo'),
									onClick: () =>
										undoDose(
											medicine.id,
											null,
											grandchildId
										)
								}
							}
						)
					}}
				>
					{t('pina:ask.give')}
				</Button>
			)}
		</li>
	)
}
