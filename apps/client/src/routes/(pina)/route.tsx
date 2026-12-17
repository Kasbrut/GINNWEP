import { Button } from '@repo/ui/button'
import { createFileRoute, Outlet } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { MainMenu } from './-components/main-menu'
import { useMedicineStore } from './-stores/medicine-store'
import { useShiftStore } from './-stores/shift-store'

export const Route = createFileRoute('/(pina)')({
	// The whole feature reads its data from localStorage.
	ssr: false,
	component: PinaLayout
})

function PinaLayout() {
	return (
		<div className='flex h-dvh flex-col overflow-hidden bg-poster-sky font-medium font-poster text-poster-ink'>
			<div className='min-h-0 flex-1 overflow-y-auto overflow-x-hidden'>
				<Outlet />
			</div>
			<Sea />
		</div>
	)
}

/** Keeps the reset within reach on every page. */
function Sea() {
	const { t } = useTranslation()
	const navigate = Route.useNavigate()

	return (
		<footer className='relative bg-poster-sea pb-[env(safe-area-inset-bottom)] text-center text-poster-foam'>
			<svg
				aria-hidden='true'
				className='pointer-events-none absolute bottom-[calc(100%-1px)] -left-15 h-5 w-[calc(100%+120px)] fill-poster-sea motion-safe:animate-drift'
				preserveAspectRatio='none'
				viewBox='0 0 400 22'
			>
				<path d='M0 22V12q12.5-16 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0 25 0V22z' />
			</svg>
			<MainMenu />
			<Button
				className='h-12 text-base text-poster-foam underline focus-visible:ring-poster-foam'
				onClick={async () => {
					useMedicineStore.setState(
						useMedicineStore.getInitialState()
					)
					useShiftStore.setState(useShiftStore.getInitialState())
					await navigate({ to: '/' })
					toast.success(t('pina:reset.done'))
				}}
				variant='link'
			>
				{t('pina:reset.action')}
			</Button>
		</footer>
	)
}
