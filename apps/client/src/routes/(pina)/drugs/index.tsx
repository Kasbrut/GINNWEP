import { Button } from '@repo/ui/button'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { useMedicineStore } from '@/routes/(pina)/-stores/medicine-store'
import { useShiftStore } from '@/routes/(pina)/-stores/shift-store'
import { MedicineCard } from './-components/medicine-card'
import { MedicineDialog } from './-components/medicine-dialog'

export const Route = createFileRoute('/(pina)/drugs/')({
	beforeLoad: () => {
		if (!useShiftStore.getState().grandchildId) {
			throw redirect({ to: '/' })
		}
	},
	component: DrugsPage
})

function DrugsPage() {
	const { t } = useTranslation()
	const medicines = useMedicineStore((state) => state.medicines)

	return (
		<main className='mx-auto flex max-w-xl flex-col gap-4 px-4 pt-5 pb-12'>
			<header className='text-center'>
				<h1 className='text-balance font-poster-title text-[clamp(30px,9vw,48px)] leading-none'>
					{t('pina:drugs.title')}
				</h1>
				<p className='mx-auto mt-3 max-w-[24em] text-balance'>
					{t('pina:drugs.intro')}
				</p>
			</header>
			{medicines.length > 0 ? (
				<ul className='flex flex-col gap-4'>
					{medicines.map((medicine) => (
						<MedicineCard key={medicine.id} medicine={medicine} />
					))}
				</ul>
			) : (
				<div className='rounded-3xl border-4 border-poster-ink border-dashed px-5 py-10 text-center'>
					<h2 className='font-poster-title text-2xl'>
						{t('pina:drugs.empty_title')}
					</h2>
					<p className='mt-2'>{t('pina:drugs.empty_text')}</p>
				</div>
			)}
			<MedicineDialog
				trigger={(open) => (
					<Button
						className='h-14 rounded-full bg-poster-hull text-lg text-poster-foam shadow-[0_4px_0_var(--color-poster-ink)] hover:bg-poster-hull-shade focus-visible:ring-poster-ink'
						onClick={open}
					>
						<Plus aria-hidden='true' className='size-6' />
						{t('pina:drugs.add')}
					</Button>
				)}
			/>
		</main>
	)
}
