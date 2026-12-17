import { ButtonLink } from '@repo/ui/components/button-link'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { useTranslation } from '@/lib/i18n'
import { Porthole } from '@/routes/(pina)/-components/porthole'
import { GRANDCHILDREN } from '@/routes/(pina)/-lib/grandchildren'
import { useShiftStore } from '@/routes/(pina)/-stores/shift-store'

export const Route = createFileRoute('/(pina)/dose/')({
	beforeLoad: () => {
		if (!useShiftStore.getState().grandchildId) {
			throw redirect({ to: '/' })
		}
	},
	component: DosePage
})

function DosePage() {
	const { t } = useTranslation()
	const grandchildId = useShiftStore((state) => state.grandchildId)

	// The reset clears the shift just before it navigates away.
	if (!grandchildId) {
		return null
	}

	return (
		<main className='flex min-h-full flex-col items-center justify-center gap-4 bg-poster-teal px-5 pt-5 pb-10 text-center motion-safe:animate-porthole'>
			<Porthole
				className='w-[min(56vw,34dvh,260px)] border-12'
				grandchildId={grandchildId}
			/>
			<h1 className='text-balance font-poster-title text-[clamp(34px,10vw,56px)] leading-none'>
				{t('pina:dose.title', {
					name: GRANDCHILDREN[grandchildId].name
				})}
			</h1>
			<p className='max-w-[24em] text-lg'>{t('pina:dose.late')}</p>
			<ButtonLink
				className='h-12 text-base text-poster-ink underline'
				to='/'
				variant='link'
			>
				{t('pina:dose.change_grandchild')}
			</ButtonLink>
		</main>
	)
}
