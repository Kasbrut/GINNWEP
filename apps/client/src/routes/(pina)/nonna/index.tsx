import { Button } from '@repo/ui/button'
import { ButtonLink } from '@repo/ui/components/button-link'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { useState } from 'react'
import nonna from '@/assets/pina/nonna.svg'
import { type TKey, useTranslation } from '@/lib/i18n'
import { NextDoseCard } from '@/routes/(pina)/-components/next-dose-card'
import {
	GRANDCHILDREN,
	type GrandchildId
} from '@/routes/(pina)/-lib/grandchildren'
import { useNow } from '@/routes/(pina)/-lib/now'
import { buildSlots } from '@/routes/(pina)/-lib/schedule'
import { useDoseStore } from '@/routes/(pina)/-stores/dose-store'
import { useMedicineStore } from '@/routes/(pina)/-stores/medicine-store'
import { useShiftStore } from '@/routes/(pina)/-stores/shift-store'
import { AsNeededList } from './-components/as-needed-list'
import { TakenToday } from './-components/taken-today'

export const Route = createFileRoute('/(pina)/nonna/')({
	beforeLoad: () => {
		if (!useShiftStore.getState().grandchildId) {
			throw redirect({ to: '/' })
		}
	},
	component: AskGrandmaPage
})

type Question = 'boyfriend' | 'next' | 'other' | 'taken'

/** Ask Grandma: each question gets her answer, then the facts. */
function AskGrandmaPage() {
	const { t } = useTranslation()
	const grandchildId = useShiftStore((state) => state.grandchildId)
	const [question, setQuestion] = useState<Question>('next')

	// The reset clears the shift just before it navigates away.
	if (!grandchildId) {
		return null
	}

	return (
		<main className='min-h-full bg-poster-teal px-4 pt-4 pb-12 motion-safe:animate-porthole'>
			<div className='mx-auto flex max-w-xl flex-col gap-4'>
				<div className='flex items-center justify-between gap-2'>
					<h1 className='font-poster-title text-2xl leading-tight'>
						{t('pina:ask.title', {
							name: GRANDCHILDREN[grandchildId].name
						})}
					</h1>
					<ButtonLink
						className='h-11 px-1 text-poster-ink underline'
						to='/'
						variant='link'
					>
						{t('pina:ask.change_grandchild')}
					</ButtonLink>
				</div>
				<div className='flex flex-col items-center'>
					<img
						alt={t('pina:nonna_alt')}
						className='h-44 rounded-t-3xl bg-poster-sky'
						height={300}
						src={nonna}
						width={400}
					/>
					<p
						aria-live='polite'
						className='relative w-full text-balance rounded-3xl bg-poster-foam px-5 py-4 text-center font-bold text-lg leading-snug shadow-[0_5px_0_var(--color-poster-ink)]'
					>
						{t(QUESTIONS[question].answerKey)}
					</p>
				</div>
				<fieldset className='grid grid-cols-2 gap-2'>
					<legend className='mb-2 font-bold'>
						{t('pina:ask.prompt')}
					</legend>
					{QUESTION_IDS.map((id) => (
						<Button
							aria-pressed={question === id}
							className='h-auto min-h-13 whitespace-normal rounded-2xl bg-poster-ink px-3 py-2 text-base text-poster-foam leading-tight hover:bg-poster-ink/85 focus-visible:ring-poster-foam aria-pressed:bg-poster-sky aria-pressed:text-poster-ink'
							key={id}
							onClick={() => setQuestion(id)}
						>
							{t(QUESTIONS[id].questionKey)}
						</Button>
					))}
				</fieldset>
				{question === 'next' && (
					<NextDose grandchildId={grandchildId} />
				)}
				{question === 'other' && (
					<AsNeededList grandchildId={grandchildId} />
				)}
				{question === 'taken' && <TakenToday />}
			</div>
		</main>
	)
}

function NextDose({ grandchildId }: { grandchildId: GrandchildId }) {
	const entries = useDoseStore((state) => state.entries)
	const medicines = useMedicineStore((state) => state.medicines)
	const slots = buildSlots(medicines, entries, useNow())

	return (
		<NextDoseCard
			grandchildId={grandchildId}
			slot={slots.find((slot) => !slot.entry)}
		/>
	)
}

const QUESTION_IDS = [
	'next',
	'other',
	'taken',
	'boyfriend'
] as const satisfies readonly Question[]

const QUESTIONS = {
	next: {
		questionKey: 'pina:ask.next.question',
		answerKey: 'pina:ask.next.answer'
	},
	other: {
		questionKey: 'pina:ask.other.question',
		answerKey: 'pina:ask.other.answer'
	},
	taken: {
		questionKey: 'pina:ask.taken.question',
		answerKey: 'pina:ask.taken.answer'
	},
	boyfriend: {
		questionKey: 'pina:ask.boyfriend.question',
		answerKey: 'pina:ask.boyfriend.answer'
	}
} as const satisfies Record<Question, { answerKey: TKey; questionKey: TKey }>
