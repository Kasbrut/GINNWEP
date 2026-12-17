import { createFileRoute } from '@tanstack/react-router'
import { useTranslation } from '@/lib/i18n'
import {
	articlesQueryOptions,
	entitlementQueryOptions,
	fiscalProfileQueryOptions,
	paymentMethodsQueryOptions,
	plansQueryOptions,
	subscriptionsQueryOptions
} from '@/modules/billing/query/query-options'
import { BillingDetailsCard } from './-components/billing-details-card'
import { MyFeaturesCard } from './-components/my-features-card'
import { PaymentMethodsCard } from './-components/payment-methods-card'

export const Route = createFileRoute('/(private)/(billing)/billing/')({
	loader: ({ context }) =>
		Promise.all([
			context.queryClient.ensureQueryData(paymentMethodsQueryOptions()),
			context.queryClient.ensureQueryData(fiscalProfileQueryOptions()),
			context.queryClient.ensureQueryData(subscriptionsQueryOptions()),
			context.queryClient.ensureQueryData(entitlementQueryOptions()),
			context.queryClient.ensureQueryData(articlesQueryOptions()),
			context.queryClient.ensureQueryData(plansQueryOptions())
		]),
	component: BillingSettingsPage
})

// Billing settings landing (reference settings-block anatomy): payment methods
// and fiscal details as stacked section cards on one page — the SaaS-standard
// single billing surface. When a broader settings area exists, this page
// remounts under it unchanged.
function BillingSettingsPage() {
	const { t } = useTranslation()

	return (
		<main className='min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6'>
			<div className='mx-auto flex w-full max-w-3xl flex-col gap-6'>
				<div className='flex flex-col gap-2'>
					<h1 className='font-semibold text-3xl tracking-tight'>
						{t('billing:settings.title')}
					</h1>
					<p className='text-muted-foreground text-sm'>
						{t('billing:settings.description')}
					</p>
				</div>
				<MyFeaturesCard />
				<PaymentMethodsCard />
				<BillingDetailsCard />
			</div>
		</main>
	)
}
