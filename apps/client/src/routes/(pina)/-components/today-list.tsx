import { Check, Clock, SkipForward } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { GRANDCHILDREN } from '@/routes/(pina)/-lib/grandchildren'
import { formatDuration, type Slot } from '@/routes/(pina)/-lib/schedule'
import { MEDICINE_LOOKS } from '@/routes/(pina)/drugs/-lib/medicine-looks'
import { LowStockBadge } from './low-stock-badge'

/** The rest of the day's plan, in time order, with what was already settled. */
export function TodayList(props: { slots: readonly Slot[] }) {
	const { t } = useTranslation()

	if (props.slots.length === 0) {
		return null
	}

	return (
		<section aria-labelledby='rest-of-day'>
			<h2
				className='mb-2 font-poster-title text-xl leading-none'
				id='rest-of-day'
			>
				{t('pina:today.rest_title')}
			</h2>
			<ul className='grid gap-2'>
				{props.slots.map((slot) => (
					<li key={slot.key}>
						<SlotRow slot={slot} />
					</li>
				))}
			</ul>
		</section>
	)
}

function SlotRow(props: { slot: Slot }) {
	const { t } = useTranslation()
	const { medicine, entry, lateBy } = props.slot

	return (
		<div className='flex items-center gap-3 rounded-2xl border-2 border-poster-ink bg-poster-foam/80 p-3'>
			{entry?.status === 'given' && (
				<Check
					aria-hidden='true'
					className='size-6 shrink-0 text-poster-go'
				/>
			)}
			{entry?.status === 'skipped' && (
				<SkipForward aria-hidden='true' className='size-6 shrink-0' />
			)}
			{!entry && <Clock aria-hidden='true' className='size-6 shrink-0' />}
			<div className='min-w-0 flex-1'>
				<p className='font-bold leading-tight'>
					{medicine.name}
					<span className='font-medium'>
						{' · '}
						{t('pina:today.dose_at', {
							dose: t(
								MEDICINE_LOOKS[medicine.look].unit.countKey,
								{
									count: medicine.dose
								}
							),
							time: props.slot.time
						})}
					</span>
				</p>
				<p className='text-sm'>
					{entry?.status === 'given' &&
						t('pina:today.given_by', {
							name: GRANDCHILDREN[entry.grandchildId].name,
							time: entry.at.slice(11)
						})}
					{entry?.status === 'skipped' &&
						t('pina:today.skipped_by', {
							name: GRANDCHILDREN[entry.grandchildId].name
						})}
					{!entry &&
						(lateBy > 0
							? t('pina:today.late_by', {
									duration: formatDuration(lateBy)
								})
							: t('pina:today.due_in', {
									duration: formatDuration(-lateBy)
								}))}
				</p>
				{entry?.note && (
					<p className='text-sm italic'>“{entry.note}”</p>
				)}
			</div>
			<LowStockBadge medicine={medicine} />
		</div>
	)
}
