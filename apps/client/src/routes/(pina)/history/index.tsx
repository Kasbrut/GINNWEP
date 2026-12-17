import { Button } from '@repo/ui/button'
import { formatLocaleDate } from '@repo/ui/dates'
import { cn } from '@repo/ui/utils'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { differenceInMinutes } from 'date-fns'
import { EyeOff, Glasses } from 'lucide-react'
import { useState } from 'react'
import { type TKey, useTranslation } from '@/lib/i18n'
import { GRANDCHILDREN } from '@/routes/(pina)/-lib/grandchildren'
import {
	type DoseEntry,
	useDoseStore
} from '@/routes/(pina)/-stores/dose-store'
import { useShiftStore } from '@/routes/(pina)/-stores/shift-store'
import { MEDICINE_LOOKS } from '@/routes/(pina)/drugs/-lib/medicine-looks'

export const Route = createFileRoute('/(pina)/history/')({
	beforeLoad: () => {
		if (!useShiftStore.getState().grandchildId) {
			throw redirect({ to: '/' })
		}
	},
	component: HistoryPage
})

/** Opens on the version for the doctor. The rest takes the shady button. */
function HistoryPage() {
	const { t } = useTranslation()
	const [isShady, setIsShady] = useState(false)
	const entries = useDoseStore((state) => state.entries)
		.filter((entry) => (entry.look === 'ecstasy') === isShady)
		.sort((a, b) => b.at.localeCompare(a.at))
	const days = [...new Set(entries.map((entry) => entry.at.slice(0, 10)))]

	return (
		<main
			className={cn(
				'min-h-full px-4 pt-5 pb-12',
				isShady && 'bg-poster-ink text-poster-foam'
			)}
		>
			<div className='mx-auto flex max-w-xl flex-col gap-5'>
				<header className='text-center'>
					<h1 className='text-balance font-poster-title text-[clamp(30px,9vw,48px)] leading-none'>
						{isShady
							? t('pina:history.shady_title')
							: t('pina:history.title')}
					</h1>
					<p className='mx-auto mt-3 max-w-[24em] text-balance'>
						{isShady
							? t('pina:history.shady_intro')
							: t('pina:history.intro')}
					</p>
				</header>
				{days.length === 0 && (
					<p className='rounded-3xl border-4 border-current border-dashed px-5 py-10 text-center'>
						{isShady
							? t('pina:history.shady_empty')
							: t('pina:history.empty')}
					</p>
				)}
				{days.map((day) => (
					<section key={day}>
						<h2 className='mb-2 font-bold text-lg first-letter:uppercase'>
							{formatLocaleDate(`${day}T00:00`, 'EEEE d MMMM')}
						</h2>
						<ul className='divide-y-2 divide-poster-ink/10 rounded-3xl bg-poster-foam px-4 text-poster-ink shadow-[0_5px_0_var(--color-poster-ink)]'>
							{entries
								.filter((entry) => entry.at.startsWith(day))
								.map((entry) => (
									<HistoryRow entry={entry} key={entry.id} />
								))}
						</ul>
					</section>
				))}
				{isShady ? (
					<Button
						className='h-14 rounded-full bg-poster-sky text-lg text-poster-ink hover:bg-poster-sky/80 focus-visible:ring-poster-foam'
						onClick={() => setIsShady(false)}
					>
						<EyeOff aria-hidden='true' className='size-6' />
						{t('pina:history.shady_close')}
					</Button>
				) : (
					<Button
						aria-label={t('pina:history.shady_open')}
						className='size-12 rotate-12 self-end rounded-full bg-poster-ink text-poster-sky hover:rotate-0 hover:bg-poster-ink focus-visible:ring-poster-ink'
						onClick={() => setIsShady(true)}
						size='icon'
					>
						<Glasses aria-hidden='true' className='size-6' />
					</Button>
				)}
			</div>
		</main>
	)
}

function HistoryRow({ entry }: { entry: DoseEntry }) {
	const { t } = useTranslation()
	const isLate =
		entry.status === 'given' &&
		entry.dueAt !== null &&
		differenceInMinutes(entry.at, entry.dueAt) > LATE_MINUTES

	return (
		<li className='flex items-center gap-3 py-3'>
			<img
				alt=''
				className='size-10 shrink-0'
				height={40}
				src={MEDICINE_LOOKS[entry.look].image}
				width={40}
			/>
			<div className='min-w-0 flex-1 leading-snug'>
				<h3 className='break-words font-bold'>{entry.name}</h3>
				<p className='text-sm'>
					{t(MEDICINE_LOOKS[entry.look].unit.countKey, {
						count: entry.dose
					})}
					{entry.status !== 'missed' &&
						` · ${GRANDCHILDREN[entry.grandchildId].name}`}
				</p>
				{isLate && entry.dueAt && (
					<p className='text-poster-hull-shade text-sm'>
						{t('pina:history.late', {
							time: formatLocaleDate(entry.dueAt, 'HH:mm')
						})}
					</p>
				)}
			</div>
			<div className='shrink-0 text-right'>
				<time
					className='block font-bold tabular-nums'
					dateTime={entry.at}
				>
					{formatLocaleDate(entry.at, 'HH:mm')}
				</time>
				<span
					className={cn(
						'mt-0.5 inline-block rounded-full px-2.5 py-0.5 font-bold text-sm',
						STATUS[entry.status].className
					)}
				>
					{t(STATUS[entry.status].labelKey)}
				</span>
			</div>
		</li>
	)
}

const LATE_MINUTES = 15

const STATUS = {
	given: { labelKey: 'pina:history.given', className: 'bg-poster-glass' },
	skipped: { labelKey: 'pina:history.skipped', className: 'bg-poster-sky' },
	missed: {
		labelKey: 'pina:history.missed',
		className: 'bg-poster-hull-shade text-poster-foam'
	}
} as const satisfies Record<
	DoseEntry['status'],
	{ className: string; labelKey: TKey }
>
