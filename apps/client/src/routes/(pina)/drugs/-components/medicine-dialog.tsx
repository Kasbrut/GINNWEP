import {
	ResponsiveDialog,
	ResponsiveDialogContent,
	ResponsiveDialogDescription,
	ResponsiveDialogHeader,
	ResponsiveDialogTitle
} from '@repo/ui/components/responsive-dialog'
import { type ReactNode, useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import {
	type Medicine,
	useMedicineStore
} from '@/routes/(pina)/-stores/medicine-store'
import type { MedicineConfig } from '@/routes/(pina)/drugs/-lib/medicine-schema'
import { MedicineForm } from './medicine-form'

/** Adds a medicine, or edits the one it is given. */
export function MedicineDialog({
	medicine,
	trigger
}: {
	medicine?: Medicine
	trigger: (open: () => void) => ReactNode
}) {
	const { t } = useTranslation()
	const [isOpen, setIsOpen] = useState(false)

	const handleSave = (config: MedicineConfig) => {
		const { medicines } = useMedicineStore.getState()
		useMedicineStore.setState({
			medicines: medicine
				? medicines.map((item) =>
						item.id === medicine.id ? { ...item, ...config } : item
					)
				: [
						...medicines,
						{ ...config, id: `${Date.now()}`, look: 'generic' }
					]
		})
		setIsOpen(false)
		toast.success(
			medicine
				? t('pina:drugs.toast.updated', { name: config.name })
				: t('pina:drugs.toast.added', { name: config.name })
		)
	}

	const handleRemove = (removed: Medicine) => {
		const { medicines } = useMedicineStore.getState()
		const index = medicines.findIndex((item) => item.id === removed.id)
		useMedicineStore.setState({
			medicines: medicines.filter((item) => item.id !== removed.id)
		})
		toast(t('pina:drugs.toast.removed', { name: removed.name }), {
			action: {
				label: t('pina:drugs.toast.undo'),
				onClick: () => {
					const current = useMedicineStore.getState().medicines
					// A reset may already have brought it back.
					if (current.some((item) => item.id === removed.id)) {
						return
					}
					useMedicineStore.setState({
						medicines: current.toSpliced(index, 0, removed)
					})
				}
			}
		})
	}

	return (
		<>
			{trigger(() => setIsOpen(true))}
			<ResponsiveDialog onOpenChange={setIsOpen} open={isOpen}>
				<ResponsiveDialogContent className='poster-surface max-h-[92dvh] bg-poster-foam font-poster text-poster-ink'>
					<ResponsiveDialogHeader>
						<ResponsiveDialogTitle className='break-words font-normal font-poster-title text-2xl text-poster-ink leading-tight'>
							{medicine
								? t('pina:drugs.form.edit_title', {
										name: medicine.name
									})
								: t('pina:drugs.form.add_title')}
						</ResponsiveDialogTitle>
						<ResponsiveDialogDescription className='text-base text-poster-ink'>
							{t('pina:drugs.form.description')}
						</ResponsiveDialogDescription>
					</ResponsiveDialogHeader>
					<MedicineForm
						medicine={medicine}
						onRemove={medicine && (() => handleRemove(medicine))}
						onSave={handleSave}
					/>
				</ResponsiveDialogContent>
			</ResponsiveDialog>
		</>
	)
}
