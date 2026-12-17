import { Link, useMatchRoute } from '@tanstack/react-router'
import {
	CalendarClock,
	MessageCircleQuestion,
	Pill,
	ScrollText
} from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { useShiftStore } from '@/routes/(pina)/-stores/shift-store'

/** Shown once someone is on duty. A new page only needs an entry in ITEMS. */
export function MainMenu() {
	const { t } = useTranslation()
	const matchRoute = useMatchRoute()
	const isOnDuty = useShiftStore((state) => state.grandchildId !== null)

	if (!isOnDuty || matchRoute({ to: '/' })) {
		return null
	}

	return (
		<nav aria-label={t('pina:menu.label')} className='px-3 pt-2'>
			<ul className='mx-auto flex max-w-xl gap-2'>
				{ITEMS.map(({ icon: Icon, labelKey, to }) => (
					<li className='flex-1' key={to}>
						<Link
							className='flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-sm outline-none transition-colors hover:bg-poster-foam/15 focus-visible:ring-4 focus-visible:ring-poster-foam aria-[current=page]:bg-poster-sky aria-[current=page]:font-bold aria-[current=page]:text-poster-ink'
							to={to}
						>
							<Icon aria-hidden='true' className='size-6' />
							{t(labelKey)}
						</Link>
					</li>
				))}
			</ul>
		</nav>
	)
}

const ITEMS = [
	{
		to: '/nonna',
		labelKey: 'pina:menu.nonna',
		icon: MessageCircleQuestion
	},
	{ to: '/dose', labelKey: 'pina:menu.dose', icon: CalendarClock },
	{ to: '/drugs', labelKey: 'pina:menu.drugs', icon: Pill },
	{ to: '/history', labelKey: 'pina:menu.history', icon: ScrollText }
] as const
