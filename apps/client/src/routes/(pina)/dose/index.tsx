import { ButtonLink } from '@repo/ui/components/button-link'
import { formatLocaleDate } from '@repo/ui/dates'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { useTranslation } from '@/lib/i18n'
import { NextDoseCard } from '@/routes/(pina)/-components/next-dose-card'
import { Porthole } from '@/routes/(pina)/-components/porthole'
import { TodayList } from '@/routes/(pina)/-components/today-list'
import { GRANDCHILDREN } from '@/routes/(pina)/-lib/grandchildren'
import { toLocalIso, useNow } from '@/routes/(pina)/-lib/now'
import { buildSlots } from '@/routes/(pina)/-lib/schedule'
import { useDoseStore } from '@/routes/(pina)/-stores/dose-store'
import { useMedicineStore } from '@/routes/(pina)/-stores/medicine-store'
import { useShiftStore } from '@/routes/(pina)/-stores/shift-store'

export const Route = createFileRoute('/(pina)/dose/')({
	beforeLoad: () => {
		if (!useShiftStore.getState().grandchildId) {
			throw redirect({ to: '/' })
		}
	},
	component: TodayPage
})

function TodayPage() {
	const { t } = useTranslation()
	const grandchildId = useShiftStore((state) => state.grandchildId)
	const entries = useDoseStore((state) => state.entries)
	const medicines = useMedicineStore((state) => state.medicines)
	const now = useNow()

	// The reset clears the shift just before it navigates away.
	if (!grandchildId) {
		return null
	}

	const slots = buildSlots(medicines, entries, now)
	const next = slots.find((slot) => !slot.entry)

	return (
		<main className='min-h-full bg-poster-teal px-4 pt-5 pb-8 motion-safe:animate-porthole'>
			<div className='mx-auto grid w-full max-w-md gap-5'>
				<header className='flex items-center gap-3'>
					<Porthole
						className='size-16 shrink-0 border-6'
						grandchildId={grandchildId}
					/>
					<div className='min-w-0'>
						<time
							className='block text-sm'
							dateTime={toLocalIso(now)}
						>
							{formatLocaleDate(now, 'PPPP, p')}
						</time>
						<h1 className='text-balance font-poster-title text-[clamp(26px,7.5vw,36px)] leading-none'>
							{t('pina:dose.title', {
								name: GRANDCHILDREN[grandchildId].name
							})}
						</h1>
					</div>
				</header>
				<NextDoseCard grandchildId={grandchildId} slot={next} />
				<TodayList slots={slots.filter((slot) => slot !== next)} />
				<ButtonLink
					className='h-12 justify-self-center text-base text-poster-ink underline'
					to='/'
					variant='link'
				>
					{t('pina:dose.change_grandchild')}
				</ButtonLink>
			</div>
		</main>
	)
}
