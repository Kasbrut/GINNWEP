import { billingAddPaymentMethod } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@repo/ui/card'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@repo/ui/empty'
import { formatError } from '@repo/ui/utils'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { CreditCardIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { PaymentMethodCard } from '@/modules/billing/components/payment-method-card'
import { redirectToHostedPage } from '@/modules/billing/lib/hosted-redirect'
import { paymentMethodsQueryOptions } from '@/modules/billing/query/query-options'

/** The "Card details" section of the billing settings page: saved cards + add. */
export function PaymentMethodsCard() {
	const { t } = useTranslation()
	const methodsQuery = useSuspenseQuery(paymentMethodsQueryOptions())
	const methods = methodsQuery.data

	// Adding a card mints a hosted setup session and redirects to it; the saved
	// card materializes on return once Stripe confirms out of band, so the list
	// just refetches (no access granted here).
	const addPaymentMethod = useMutation({
		mutationFn: () =>
			billingAddPaymentMethod({
				body: { data: { setAsDefault: false } }
			}).then((response) => response.data),
		onSuccess: (result) => {
			if (result.session.url) {
				redirectToHostedPage(result.session.url)
			}
		},
		onError: (error) => toast.error(formatError(error))
	})

	return (
		<Card>
			<CardHeader>
				<CardTitle>{t('billing:payment_methods.title')}</CardTitle>
				<CardDescription>
					{t('billing:settings.payment_methods_description')}
				</CardDescription>
				<CardAction>
					<Button
						disabled={addPaymentMethod.isPending}
						onClick={() => addPaymentMethod.mutate()}
					>
						{addPaymentMethod.isPending
							? t('billing:payment_methods.adding')
							: t('billing:payment_methods.add')}
					</Button>
				</CardAction>
			</CardHeader>
			<CardContent className='flex flex-col gap-3'>
				{methods.length === 0 && (
					<Empty>
						<EmptyHeader>
							<EmptyMedia variant='icon'>
								<CreditCardIcon />
							</EmptyMedia>
							<EmptyTitle>
								{t('billing:payment_methods.empty')}
							</EmptyTitle>
						</EmptyHeader>
					</Empty>
				)}
				{methods.map((method) => (
					<PaymentMethodCard key={method.id} method={method} />
				))}
			</CardContent>
		</Card>
	)
}
