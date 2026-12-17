import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui/card'
import { ButtonLink } from '@repo/ui/components/button-link'
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { useTranslation } from '@/lib/i18n'

export const Route = createFileRoute('/(private)/(billing)/billing/cancel/')({
	// The BE's hosted-checkout cancel URL points here with the same params as the
	// return URL (`?order=<ref>&order_id=<ulid>`). Nothing was charged: the
	// pending order expires on its own (checkout reaper), so the page only needs
	// to reassure and route the buyer onward — no polling. This path is pinned
	// by the BE's `cancelBaseUrl` env — it must stay exactly `/billing/cancel`.
	validateSearch: z.object({
		order: z.string().optional(),
		order_id: z.string().optional()
	}),
	component: CancelPage
})

function CancelPage() {
	const { t } = useTranslation()

	return (
		<main className='min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6'>
			<Card className='mx-auto w-full max-w-xl'>
				<CardHeader>
					<CardTitle>{t('billing:cancel.title')}</CardTitle>
				</CardHeader>
				<CardContent className='flex flex-col items-start gap-4'>
					<p className='text-muted-foreground'>
						{t('billing:cancel.body')}
					</p>
					<div className='flex flex-wrap gap-2'>
						<ButtonLink to='/plans'>
							{t('billing:cancel.back_to_plans')}
						</ButtonLink>
						<ButtonLink to='/billing/history' variant='outline'>
							{t('billing:cancel.view_orders')}
						</ButtonLink>
					</div>
				</CardContent>
			</Card>
		</main>
	)
}
