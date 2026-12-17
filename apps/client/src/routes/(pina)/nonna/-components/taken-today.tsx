import { format } from 'date-fns'
import { useTranslation } from '@/lib/i18n'
import { GRANDCHILDREN } from '@/routes/(pina)/-lib/grandchildren'
import { useNow } from '@/routes/(pina)/-lib/now'
import { useDoseStore } from '@/routes/(pina)/-stores/dose-store'
import { MEDICINE_LOOKS } from '@/routes/(pina)/drugs/-lib/medicine-looks'

export function TakenToday() {
	const { t } = useTranslation()
	const today = format(useNow(), 'yyyy-MM-dd')
	const entries = useDoseStore((state) => state.entries)
		.filter((entry) => entry.at.startsWith(today))
		.sort((a, b) => b.at.localeCompare(a.at))

	if (entries.length === 0) {
		return (
			<p className='rounded-3xl border-4 border-poster-ink border-dashed px-5 py-8 text-center'>
				{t('pina:ask.taken.empty')}
			</p>
		)
	}

	return (
		<ul className='divide-y-2 divide-poster-ink/10 rounded-3xl bg-poster-foam px-4 shadow-[0_5px_0_var(--color-poster-ink)]'>
			{entries.map((entry) => (
				<li className='flex items-center gap-3 py-3' key={entry.id}>
					<img
						alt=''
						className='size-10'
						height={40}
						src={MEDICINE_LOOKS[entry.look].image}
						width={40}
					/>
					<p className='min-w-0 flex-1 break-words leading-snug'>
						<strong className='block'>{entry.name}</strong>
						{entry.status === 'given' && t('pina:history.given')}
						{entry.status === 'skipped' &&
							t('pina:history.skipped')}
						{entry.status === 'missed' && t('pina:history.missed')}
						{entry.status !== 'missed' &&
							` · ${GRANDCHILDREN[entry.grandchildId].name}`}
					</p>
					<time
						className='font-bold tabular-nums'
						dateTime={entry.at}
					>
						{entry.at.slice(11)}
					</time>
				</li>
			))}
		</ul>
	)
}
