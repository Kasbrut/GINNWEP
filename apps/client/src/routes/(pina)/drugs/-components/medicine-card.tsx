import { Button } from '@repo/ui/button'
import { formatLocaleDate } from '@repo/ui/dates'
import { cn } from '@repo/ui/utils'
import { addDays } from 'date-fns'
import { CalendarDays, Clock, Pencil, Pill } from 'lucide-react'
import { type TFunction, useTranslation } from '@/lib/i18n'
import type { Medicine } from '@/routes/(pina)/-stores/medicine-store'
import { MEDICINE_LOOKS } from '@/routes/(pina)/drugs/-lib/medicine-looks'
import { MedicineDialog } from './medicine-dialog'

export function MedicineCard({ medicine }: { medicine: Medicine }) {
	const { t } = useTranslation()
	const look = MEDICINE_LOOKS[medicine.look]

	return (
		<li className='rounded-3xl bg-poster-foam p-4 shadow-[0_5px_0_var(--color-poster-ink)]'>
			<div className='flex items-center gap-3'>
				<img
					alt=''
					className='size-16 shrink-0'
					height={64}
					src={look.image}
					width={64}
				/>
				<div className='min-w-0 flex-1'>
					<h2 className='break-words font-poster-title text-2xl leading-tight'>
						{medicine.name}
					</h2>
					<p className='text-sm leading-snug'>{t(look.noteKey)}</p>
				</div>
				<MedicineDialog
					medicine={medicine}
					trigger={(open) => (
						<Button
							aria-label={t('pina:drugs.edit', {
								name: medicine.name
							})}
							className='size-12 self-start rounded-full bg-poster-sky text-poster-ink hover:bg-poster-sky/70 focus-visible:ring-poster-ink'
							onClick={open}
							size='icon'
						>
							<Pencil aria-hidden='true' className='size-5' />
						</Button>
					)}
				/>
			</div>
			<ul className='mt-3 flex flex-col gap-1.5 [&>li]:flex [&>li]:gap-2 [&_svg]:mt-0.5 [&_svg]:size-5 [&_svg]:shrink-0'>
				<li>
					<Clock aria-hidden='true' />
					{describeFrequency(medicine, t)}
				</li>
				<li>
					<Pill aria-hidden='true' />
					{t(look.unit.doseKey, { count: medicine.dose })}
				</li>
				<li>
					<CalendarDays aria-hidden='true' />
					{describeDuration(medicine, t)}
				</li>
			</ul>
			<Stock medicine={medicine} />
		</li>
	)
}

function Stock({ medicine }: { medicine: Medicine }) {
	const { t } = useTranslation()
	const isOut = medicine.stock < medicine.dose
	const daysLeft = Math.floor(medicine.stock / getDailyUse(medicine))
	const isLow = daysLeft <= LOW_STOCK_DAYS

	return (
		<div
			className={cn(
				'mt-3 flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5',
				isOut || isLow
					? 'bg-poster-hull-shade text-poster-foam'
					: 'bg-poster-glass'
			)}
		>
			<p className='leading-snug'>
				<strong className='block'>
					{t(MEDICINE_LOOKS[medicine.look].unit.stockKey, {
						count: medicine.stock
					})}
				</strong>
				{!isOut && daysLeft > 0 && (
					<span className='text-sm'>
						{t('pina:drugs.lasts', { count: daysLeft })}
					</span>
				)}
			</p>
			{(isOut || isLow) && (
				<span className='shrink-0 rounded-full bg-poster-sky px-3 py-1 font-bold text-poster-ink text-sm'>
					{isOut ? t('pina:drugs.out') : t('pina:drugs.low')}
				</span>
			)}
		</div>
	)
}

const LOW_STOCK_DAYS = 3

/** As-needed medicines count at their daily maximum, the worst case. */
function getDailyUse({ dose, frequency }: Medicine) {
	switch (frequency.type) {
		case 'fixed':
			return dose * frequency.times.length
		case 'interval':
			return (dose * 24) / frequency.hours
		default:
			return dose * frequency.maxPerDay
	}
}

function describeFrequency({ frequency, startsOn }: Medicine, t: TFunction) {
	switch (frequency.type) {
		case 'fixed':
			return t('pina:drugs.frequency.fixed', {
				times: frequency.times
					.map(({ time }) => time)
					.sort()
					.join(', ')
			})
		case 'interval':
			return t('pina:drugs.frequency.interval', {
				count: frequency.hours,
				date: formatDay(toDate(startsOn)),
				time: frequency.firstTime
			})
		default:
			return t('pina:drugs.frequency.as_needed', {
				count: frequency.maxPerDay
			})
	}
}

function describeDuration({ duration, startsOn }: Medicine, t: TFunction) {
	if (duration.type === 'ongoing') {
		return t('pina:drugs.duration.ongoing')
	}
	const from = toDate(startsOn)
	return t('pina:drugs.duration.days', {
		count: duration.days,
		from: formatDay(from),
		to: formatDay(addDays(from, duration.days - 1))
	})
}

function toDate(day: string) {
	return new Date(`${day}T00:00:00`)
}

function formatDay(date: Date) {
	return formatLocaleDate(date, 'd MMM')
}
