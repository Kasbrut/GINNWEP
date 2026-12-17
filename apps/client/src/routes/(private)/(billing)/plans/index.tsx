import { createFileRoute } from '@tanstack/react-router'
import { useTranslation } from '@/lib/i18n'
import { PackagesSection } from './-components/packages-section'
import { PlansSection } from './-components/plans-section'

export const Route = createFileRoute('/(private)/(billing)/plans/')({
	validateSearch: (search) => ({
		interval:
			typeof search.interval === 'string' ? search.interval : undefined
	}),
	component: PlansPage
})

// Deliberate deviation from the loader+suspense standard: the page paints its
// shell immediately, each section streams in under skeletons, and a failed
// read renders an in-page retry state instead of the route boundary.
function PlansPage() {
	const { t } = useTranslation()

	return (
		<main className='min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6'>
			<div className='mx-auto flex w-full max-w-5xl flex-col gap-12'>
				<section className='flex flex-col items-center gap-8'>
					<div className='flex max-w-2xl flex-col items-center gap-5'>
						<h1 className='text-center font-semibold text-5xl tracking-tight'>
							{t('billing:catalog.plans_heading')}
						</h1>
						<p className='text-center text-lg text-muted-foreground leading-8'>
							{t('billing:catalog.plans_description')}
						</p>
					</div>
					<PlansSection />
				</section>
				<section className='flex flex-col gap-6'>
					<h2 className='text-center font-medium text-lg'>
						{t('billing:catalog.products_title')}
					</h2>
					<PackagesSection />
				</section>
			</div>
		</main>
	)
}
