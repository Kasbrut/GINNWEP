import { Button } from '@repo/ui/button'
import { cn } from '@repo/ui/utils'
import { PartyPopper } from 'lucide-react'
import { useEffect, useState } from 'react'
import { type TKey, useTranslation } from '@/lib/i18n'
import {
	GRANDCHILDREN,
	type GrandchildId
} from '@/routes/(pina)/-lib/grandchildren'
import { POSTER_BUTTON } from '@/routes/(pina)/-lib/poster-styles'
import { formatDuration, type Slot } from '@/routes/(pina)/-lib/schedule'
import {
	isSettled,
	type SettledEntry,
	useDoseStore
} from '@/routes/(pina)/-stores/dose-store'
import type { Medicine } from '@/routes/(pina)/-stores/medicine-store'
import { MEDICINE_LOOKS } from '@/routes/(pina)/drugs/-lib/medicine-looks'
import { GiveDoseDialog, SkipDoseDialog } from './dose-dialogs'
import { LowStockBadge } from './low-stock-badge'

/** The one dose that needs a hand now, or the all-clear when none is left. */
export function NextDoseCard(props: {
	grandchildId: GrandchildId
	slot: Slot | undefined
}) {
	const entries = useDoseStore((state) => state.entries)
	const [seen, setSeen] = useState(props.slot)
	const [settled, setSettled] = useState<Slot>()

	// When the card moves on, keep the dose it just settled in view for a moment.
	if (props.slot?.key !== seen?.key) {
		setSettled(seen)
		setSeen(props.slot)
	}

	useEffect(() => {
		if (!settled) {
			return
		}

		const timer = setTimeout(() => setSettled(undefined), 2600)

		return () => clearTimeout(timer)
	}, [settled])

	// Undoing a dose moves the card back too, but then nothing was settled.
	const settledEntry = settled
		? entries.find(
				(entry): entry is SettledEntry =>
					isSettled(entry) &&
					entry.medicineId === settled.medicine.id &&
					entry.dueAt === settled.dueAt
			)
		: undefined

	return (
		<div className='grid gap-3'>
			{settled && settledEntry && (
				<SettledBanner entry={settledEntry} slot={settled} />
			)}
			{props.slot ? (
				<PendingDose
					grandchildId={props.grandchildId}
					key={props.slot.key}
					slot={props.slot}
				/>
			) : (
				<AllDone />
			)}
		</div>
	)
}

function SettledBanner(props: { entry: SettledEntry; slot: Slot }) {
	const { t } = useTranslation()
	const isGiven = props.entry.status === 'given'

	return (
		<output
			className={cn(
				'fade-in slide-in-from-top-2 block animate-in rounded-2xl border-3 border-poster-ink px-4 py-2.5 duration-300',
				isGiven
					? 'bg-poster-go text-poster-foam'
					: 'bg-poster-glass text-poster-ink'
			)}
		>
			<span className='font-poster-title text-lg leading-tight'>
				{props.slot.medicine.name}
			</span>
			<span className='block text-sm'>
				{isGiven
					? t('pina:today.given_by', {
							name: GRANDCHILDREN[props.entry.grandchildId].name,
							time: props.entry.at.slice(11)
						})
					: t('pina:today.skipped_by', {
							name: GRANDCHILDREN[props.entry.grandchildId].name
						})}
			</span>
		</output>
	)
}

function PendingDose(props: { grandchildId: GrandchildId; slot: Slot }) {
	const { t } = useTranslation()
	const [dialog, setDialog] = useState<'give' | 'skip' | null>(null)
	const { medicine, lateBy } = props.slot
	const isLate = lateBy > 0

	return (
		<section
			aria-labelledby='next-dose'
			className='fade-in slide-in-from-right-8 animate-in rounded-3xl border-4 border-poster-ink bg-poster-foam p-5 shadow-[0_6px_0_var(--color-poster-ink)] duration-500'
		>
			<p className='font-bold text-sm uppercase tracking-wide'>
				{t('pina:today.next')}
			</p>
			<h2
				className='mt-1 text-balance font-poster-title text-[clamp(32px,10vw,48px)] leading-none'
				id='next-dose'
			>
				{medicine.name}
			</h2>
			<p className='mt-2 text-lg'>
				{t('pina:today.dose_at', {
					dose: t(MEDICINE_LOOKS[medicine.look].unit.countKey, {
						count: medicine.dose
					}),
					time: props.slot.time
				})}
			</p>
			<div className='mt-3 flex flex-wrap items-center gap-2'>
				<p
					className={
						isLate
							? 'rounded-full bg-poster-hull px-3 py-1 font-bold text-poster-foam text-sm'
							: 'rounded-full bg-poster-glass px-3 py-1 font-bold text-sm'
					}
				>
					{isLate
						? t('pina:today.late_by', {
								duration: formatDuration(lateBy)
							})
						: t('pina:today.due_in', {
								duration: formatDuration(-lateBy)
							})}
				</p>
				<LowStockBadge medicine={medicine} />
			</div>
			{isLate && (
				<p className='mt-3 text-sm italic'>
					{t('pina:today.late_quip')}
				</p>
			)}
			<div className='mt-5 flex gap-2.5'>
				<Button
					className={cn(
						POSTER_BUTTON,
						'flex-[3] bg-poster-go text-poster-foam'
					)}
					onClick={() => setDialog('give')}
				>
					{t(GIVE_KEYS[medicine.look] ?? 'pina:today.give')}
				</Button>
				<Button
					className={cn(
						POSTER_BUTTON,
						'flex-[2] bg-poster-foam text-poster-ink'
					)}
					onClick={() => setDialog('skip')}
				>
					{t('pina:today.skip')}
				</Button>
			</div>
			<GiveDoseDialog
				grandchildId={props.grandchildId}
				isOpen={dialog === 'give'}
				onClose={() => setDialog(null)}
				slot={props.slot}
			/>
			<SkipDoseDialog
				grandchildId={props.grandchildId}
				isOpen={dialog === 'skip'}
				onClose={() => setDialog(null)}
				slot={props.slot}
			/>
		</section>
	)
}

function AllDone() {
	const { t } = useTranslation()

	return (
		<section
			aria-labelledby='all-done'
			className='rounded-3xl border-4 border-poster-ink bg-poster-foam p-5 text-center shadow-[0_6px_0_var(--color-poster-ink)]'
		>
			<PartyPopper aria-hidden='true' className='mx-auto size-10' />
			<h2
				className='mt-2 text-balance font-poster-title text-[clamp(28px,8vw,40px)] leading-none'
				id='all-done'
			>
				{t('pina:today.all_done_title')}
			</h2>
			<p className='mt-2'>{t('pina:today.all_done_body')}</p>
		</section>
	)
}

/** Each medicine gives its own button, still saying plainly that the dose was given. */
const GIVE_KEYS: Partial<Record<Medicine['look'], TKey>> = {
	cannabis: 'pina:today.give_cannabis',
	xanax: 'pina:today.give_xanax',
	lexotan: 'pina:today.give_lexotan',
	valium: 'pina:today.give_valium',
	ecstasy: 'pina:today.give_ecstasy'
}
