import { formatLocaleDate } from '@repo/ui/dates'
import { createFileRoute } from '@tanstack/react-router'
import { useTranslation } from '@/lib/i18n'
import { Porthole } from './-components/porthole'
import { ShipBow } from './-components/ship-bow'
import { GRANDCHILD_IDS, GRANDCHILDREN } from './-lib/grandchildren'
import { NOW } from './-lib/now'
import { useShiftStore } from './-stores/shift-store'

export const Route = createFileRoute('/(pina)/')({
	component: ChooseGrandchildPage
})

function ChooseGrandchildPage() {
	const { t } = useTranslation()

	return (
		<main className='flex min-h-full flex-col overflow-x-clip'>
			<header className='px-4 pt-3 text-center [@media(min-height:740px)]:pt-5'>
				<time className='text-sm' dateTime='2026-12-17T15:00'>
					{formatLocaleDate(NOW, 'PPPP, p')}
				</time>
				<h1 className='mx-auto my-1 max-w-[12em] text-balance font-poster-title text-[clamp(30px,9vw,60px)] leading-none [@media(min-height:740px)]:my-2'>
					{t('pina:choose.title')}
				</h1>
				<p className='mx-auto max-w-[21em] [@media(max-height:739px)]:hidden'>
					{t('pina:choose.intro')}
				</p>
			</header>
			<ShipBow />
			<Hull />
		</main>
	)
}

/** Two flat planes meeting at the bow, with a porthole per grandchild. */
function Hull() {
	const { t } = useTranslation()
	const navigate = Route.useNavigate()

	return (
		<section
			aria-labelledby='on-duty'
			className='relative left-1/2 w-[max(112vw,720px)] -translate-x-1/2 border-poster-foam border-t-14 bg-[linear-gradient(90deg,var(--color-poster-hull)_50%,var(--color-poster-hull-shade)_50%)] pt-4 pb-8 text-center text-poster-foam [clip-path:polygon(0_0,100%_0,78%_100%,22%_100%)]'
		>
			<h2
				className='font-poster-title text-[clamp(25px,7vw,36px)] leading-none'
				id='on-duty'
			>
				{t('pina:choose.question')}
			</h2>
			<ul className='mx-auto mt-4 grid w-[min(100vw,620px)] grid-cols-3 gap-2.5 px-3.5'>
				{GRANDCHILD_IDS.map((id) => (
					<li key={id}>
						<button
							className='group w-full cursor-pointer outline-none'
							onClick={async () => {
								useShiftStore.setState({ grandchildId: id })
								await navigate({ to: '/dose' })
							}}
							type='button'
						>
							<Porthole
								className='mx-auto mb-2 w-full max-w-[min(150px,17dvh)] transition-transform group-focus-visible:ring-4 group-focus-visible:ring-poster-sky motion-safe:group-hover:-rotate-4 motion-safe:group-hover:scale-105'
								grandchildId={id}
							/>
							<span className='block font-poster-title text-xl leading-tight'>
								{GRANDCHILDREN[id].name}
							</span>
							<span className='mt-1 block text-sm leading-tight'>
								{t(GRANDCHILDREN[id].lineKey)}
							</span>
						</button>
					</li>
				))}
			</ul>
		</section>
	)
}
