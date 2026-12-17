import { useState } from 'react'
import nonna from '@/assets/pina/nonna.svg'
import { type TKey, useTranslation } from '@/lib/i18n'

/** Nonna Pina on the bow. The hands behind her answer when tapped. */
export function ShipBow() {
	const { t } = useTranslation()
	const [taps, setTaps] = useState(0)

	return (
		<div className='relative mt-auto max-h-[min(430px,75vw)] min-h-[165px] flex-1'>
			<div className='absolute bottom-0 left-1/2 aspect-4/3 h-full -translate-x-1/2'>
				<img
					alt={t('pina:nonna_alt')}
					className='size-full'
					height={300}
					src={nonna}
					width={400}
				/>
				<button
					aria-label={t('pina:hands.label')}
					className='absolute top-[66%] left-[31%] h-[21%] w-[38%] rounded-full outline-none focus-visible:ring-4 focus-visible:ring-poster-ink'
					onClick={() => setTaps(taps + 1)}
					type='button'
				/>
			</div>
			<div
				aria-hidden='true'
				className='pointer-events-none absolute inset-x-0 bottom-0 h-9 border-poster-foam border-t-6 bg-[repeating-linear-gradient(90deg,var(--color-poster-foam)_0_6px,transparent_6px_72px)]'
			>
				<div className='mt-3 h-1.5 bg-poster-foam' />
			</div>
			<output className='absolute bottom-5 left-1/2 block w-max max-w-[90vw] -translate-x-1/2 rounded-2xl bg-poster-foam px-4 py-2.5 text-center shadow-[0_4px_0_var(--color-poster-ink)] empty:hidden'>
				{taps > 0 && t(HANDS_KEYS[(taps - 1) % HANDS_KEYS.length])}
			</output>
		</div>
	)
}

const HANDS_KEYS = [
	'pina:hands.who',
	'pina:hands.nobody',
	'pina:hands.wind'
] as const satisfies readonly TKey[]
