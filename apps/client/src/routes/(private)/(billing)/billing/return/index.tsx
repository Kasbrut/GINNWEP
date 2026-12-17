import type { BillingOrder } from '@repo/sdk/gen'
import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui/card'
import { ButtonLink } from '@repo/ui/components/button-link'
import { Skeleton } from '@repo/ui/skeleton'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { z } from 'zod'
import { type TKey, useTranslation } from '@/lib/i18n'
import { orderQueryOptions } from '@/modules/billing/query/query-options'

export const Route = createFileRoute('/(private)/(billing)/billing/return/')({
	// Stripe returns the buyer with `?order=<ref>&order_id=<ulid>` (or
	// `?setup=<ref>` for add-payment-method). `order_id` is the pollable ULID;
	// `order` is the human ref for display. This path is pinned by the BE's
	// `returnBaseUrl` env — it must stay exactly `/billing/return`.
	validateSearch: z.object({
		order: z.string().optional(),
		order_id: z.string().optional(),
		setup: z.string().optional()
	}),
	component: ReturnPage
})

// The outcomes the return page can show: the order-status union rendered
// straight through, plus three UI-only states that have no order (setup return /
// no order id / unknown). No status→state remap — the order status IS the copy key.
type ReturnState = BillingOrder['status'] | 'setup' | 'missing' | 'failed'

// Copy per outcome. Some keys are shared on purpose: 'pending' shows the
// finalizing message, and refunded/canceled/disputed all show the frozen one.
const RETURN_COPY: Record<ReturnState, { title: TKey; body: TKey }> = {
	setup: {
		title: 'billing:return.setup_title',
		body: 'billing:return.setup_body'
	},
	missing: {
		title: 'billing:return.missing_title',
		body: 'billing:return.missing_body'
	},
	pending: {
		title: 'billing:return.finalizing_title',
		body: 'billing:return.finalizing_body'
	},
	paid: {
		title: 'billing:return.paid_title',
		body: 'billing:return.paid_body'
	},
	expired: {
		title: 'billing:return.expired_title',
		body: 'billing:return.expired_body'
	},
	refunded: {
		title: 'billing:return.frozen_title',
		body: 'billing:return.frozen_body'
	},
	canceled: {
		title: 'billing:return.frozen_title',
		body: 'billing:return.frozen_body'
	},
	disputed: {
		title: 'billing:return.frozen_title',
		body: 'billing:return.frozen_body'
	},
	failed: {
		title: 'billing:return.failed_title',
		body: 'billing:return.failed_body'
	}
}

// Page owns its own flow: a redirect is never proof of payment, so read the
// order ULID straight from the return URL (`order_id`), poll it until terminal,
// and reduce the whole outcome to a single state discriminant. The poll-while-
// pending behavior lives in the `orderQueryOptions` factory.
function ReturnPage() {
	const { t } = useTranslation()
	const { order_id: orderId, setup } = Route.useSearch()
	const orderQuery = useQuery(
		orderQueryOptions(setup ? null : (orderId ?? null))
	)
	const status = orderQuery.data?.status

	let state: ReturnState = 'failed'
	if (setup) {
		state = 'setup'
	} else if (!orderId) {
		state = 'missing'
	} else if (orderQuery.isPending) {
		state = 'pending'
	} else if (status) {
		state = status
	}
	const copy = RETURN_COPY[state]

	return (
		<ReturnCard body={t(copy.body)} title={t(copy.title)}>
			{state === 'pending' && <Skeleton className='h-4 w-2/3' />}
			{state === 'setup' && (
				<ButtonLink to='/billing' variant='outline'>
					{t('billing:return.go_to_payment_methods')}
				</ButtonLink>
			)}
		</ReturnCard>
	)
}

function ReturnCard(props: {
	title: string
	body: string
	children?: ReactNode
}) {
	const { t } = useTranslation()

	return (
		<main className='min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-6'>
			<Card className='mx-auto w-full max-w-xl'>
				<CardHeader>
					<CardTitle>{props.title}</CardTitle>
				</CardHeader>
				<CardContent className='flex flex-col items-start gap-4'>
					<p className='text-muted-foreground'>{props.body}</p>
					{props.children}
					<ButtonLink to='/billing' variant='outline'>
						{t('billing:return.back_to_features')}
					</ButtonLink>
				</CardContent>
			</Card>
		</main>
	)
}
