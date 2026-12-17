import { useEffect, useEffectEvent, useState } from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import nonna from '@/assets/pina/nonna.svg'
import { useTranslation } from '@/lib/i18n'
import { daysOfStockLeft, LOW_STOCK_DAYS } from '@/routes/(pina)/-lib/schedule'
import { useDoseStore } from '@/routes/(pina)/-stores/dose-store'
import {
	type Medicine,
	useMedicineStore
} from '@/routes/(pina)/-stores/medicine-store'
import { MEDICINE_LOOKS } from '@/routes/(pina)/drugs/-lib/medicine-looks'

/** Plays on any page, each time a dose is added to the log as given. */
export function TitanicMoment() {
	const [medicineId, setMedicineId] = useState<string | null>(null)
	const medicine = useMedicineStore((state) =>
		state.medicines.find((item) => item.id === medicineId)
	)

	useEffect(
		() =>
			useDoseStore.subscribe(({ entries }, previous) => {
				const added = entries.at(-1)
				if (
					entries.length === previous.entries.length + 1 &&
					added?.status === 'given'
				) {
					setMedicineId(added.medicineId)
				}
			}),
		[]
	)

	return (
		medicine && (
			<Flight medicine={medicine} onEnd={() => setMedicineId(null)} />
		)
	)
}

/** Grandma at the bow swallows the dose; low stock is announced after the show. */
function Flight({
	medicine,
	onEnd
}: {
	medicine: Medicine
	onEnd: () => void
}) {
	const { t } = useTranslation()

	const finish = () => {
		const { dose, frequency, look, name, stock } = medicine
		const daysLeft =
			frequency.type === 'as_needed'
				? stock / (dose * frequency.maxPerDay)
				: daysOfStockLeft(medicine)

		if (daysLeft !== null && daysLeft <= LOW_STOCK_DAYS) {
			if (look === 'ecstasy') {
				toast(t('pina:ask.dealer.name'), {
					description: t('pina:ask.dealer.message', { count: stock }),
					duration: 8000
				})
			} else {
				toast.warning(
					t('pina:ask.low', {
						name,
						stock: t(MEDICINE_LOOKS[look].unit.countKey, {
							count: stock
						})
					}),
					{ duration: 8000 }
				)
			}
		}
		onEnd()
	}
	const finishLatest = useEffectEvent(finish)

	useEffect(() => {
		const timer = setTimeout(() => finishLatest(), 3200)
		return () => clearTimeout(timer)
	}, [])

	return createPortal(
		<button
			className='pointer-events-auto fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-poster-sky font-poster text-poster-ink motion-safe:animate-porthole'
			onClick={finish}
			type='button'
		>
			<span className='px-4 font-poster-title text-[clamp(34px,11vw,64px)] leading-none'>
				{t('pina:ask.titanic')}
			</span>
			<span className='relative mt-6 block aspect-4/3 w-[min(130vw,720px)] shrink-0'>
				<img
					alt=''
					className='size-full'
					height={300}
					src={nonna}
					width={400}
				/>
				<img
					alt=''
					className='absolute top-[39%] left-[46%] w-[8%] motion-safe:animate-swallow'
					height={64}
					src={MEDICINE_LOOKS[medicine.look].image}
					width={64}
				/>
			</span>
			<span className='absolute inset-x-0 bottom-0 bg-poster-sea pt-5 pb-8 text-poster-foam'>
				{t('pina:ask.tap_to_skip')}
			</span>
		</button>,
		document.body
	)
}
