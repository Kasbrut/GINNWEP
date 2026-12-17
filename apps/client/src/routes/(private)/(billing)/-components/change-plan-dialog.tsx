import type { BillingSubscription } from '@repo/sdk/gen'
import {
	billingCreatePlanUpgrade,
	billingSchedulePlanDowngrade
} from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger
} from '@repo/ui/dialog'
import { Skeleton } from '@repo/ui/skeleton'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type ReactElement, type ReactNode, useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { retryOnRateLimit } from '@/modules/billing/lib/backoff'
import {
	clearIdempotencyKey,
	getOrCreateIdempotencyKey,
	hashPayload
} from '@/modules/billing/lib/idempotency-key'
import { invalidateSubscription } from '@/modules/billing/lib/invalidate-subscription'
import { formatGross } from '@/modules/billing/lib/money'
import {
	previewPlanDowngradeQueryOptions,
	previewPlanUpgradeQueryOptions
} from '@/modules/billing/query/query-options'

/**
 * The shared plan-change flow: one dialog that previews and confirms both an
 * immediate upgrade (charged today, prorated) and a scheduled downgrade (applied
 * at the period boundary). Triggered inline from the pricing page and from the
 * subscription detail page — the change never leaves the surface you started on.
 * The preview + confirm live in a body that mounts only while the dialog is open
 * (Radix unmounts the content on close), so each open re-previews and closing
 * resets it. Upgrade vs downgrade is decided by the caller (target price vs the
 * pinned unit amount) because the two use distinct preview/commit endpoints.
 */
export function ChangePlanDialog(props: {
	sub: BillingSubscription
	targetPriceCode: string
	targetName: string
	isUpgrade: boolean
	trigger: ReactElement
}) {
	const [open, setOpen] = useState(false)

	return (
		<Dialog onOpenChange={setOpen} open={open}>
			<DialogTrigger render={props.trigger} />
			<DialogContent>
				{props.isUpgrade ? (
					<UpgradeBody
						onDone={() => setOpen(false)}
						sub={props.sub}
						targetName={props.targetName}
						targetPriceCode={props.targetPriceCode}
					/>
				) : (
					<DowngradeBody
						onDone={() => setOpen(false)}
						sub={props.sub}
						targetName={props.targetName}
						targetPriceCode={props.targetPriceCode}
					/>
				)}
			</DialogContent>
		</Dialog>
	)
}

// Immediate upgrade: idempotency-keyed + 429-safe. A non-`upgraded` outcome did
// NOT charge, so clear the key — replaying it would replay the failed outcome.
function UpgradeBody(props: {
	sub: BillingSubscription
	targetPriceCode: string
	targetName: string
	onDone: () => void
}) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()
	const preview = useQuery(
		previewPlanUpgradeQueryOptions(props.sub.id, props.targetPriceCode)
	)

	const upgrade = useMutation({
		mutationFn: (input: { expectedDueTodayTotalMinor: number }) => {
			const payload = {
				subscriptionId: props.sub.id,
				targetPriceCode: props.targetPriceCode,
				expectedDueTodayTotalMinor: input.expectedDueTodayTotalMinor
			}
			const idempotencyKey = getOrCreateIdempotencyKey(
				hashPayload(payload)
			)
			return retryOnRateLimit(() =>
				billingCreatePlanUpgrade({
					body: { ...payload, idempotencyKey }
				})
			)
		},
		onSuccess: (result, input) => {
			if (result.status !== 'upgraded') {
				clearIdempotencyKey(
					hashPayload({
						subscriptionId: props.sub.id,
						targetPriceCode: props.targetPriceCode,
						expectedDueTodayTotalMinor:
							input.expectedDueTodayTotalMinor
					})
				)
			}
			invalidateSubscription(queryClient, props.sub.id)
			if (result.status === 'upgraded') {
				toast.success(t('billing:subscriptions.detail.upgrade_success'))
				props.onDone()
			} else if (result.status === 'requires_action') {
				toast.error(
					t('billing:subscriptions.detail.upgrade_requires_action')
				)
			} else {
				toast.error(t('billing:subscriptions.detail.upgrade_failed'))
			}
		},
		onError: (error) => toast.error(formatError(error))
	})

	return (
		<>
			<DialogHeader>
				<DialogTitle>
					{t('billing:subscriptions.detail.upgrade_title', {
						name: props.targetName
					})}
				</DialogTitle>
			</DialogHeader>
			<ChangePreview error={preview.error} isPending={preview.isPending}>
				{preview.data && (
					<>
						<p className='text-sm'>
							{t(
								'billing:subscriptions.detail.upgrade_due_today',
								{
									total: formatGross(
										preview.data.dueTodayTotalMinor,
										preview.data.currency
									)
								}
							)}
						</p>
						<p className='text-muted-foreground text-sm'>
							{t(
								'billing:subscriptions.detail.upgrade_new_recurring',
								{
									total: formatGross(
										preview.data.newRecurringTotalMinor,
										preview.data.currency
									)
								}
							)}
						</p>
					</>
				)}
			</ChangePreview>
			<DialogFooter showCloseButton>
				<Button
					disabled={upgrade.isPending || !preview.data}
					onClick={() => {
						if (!preview.data) {
							return
						}
						upgrade.mutate({
							expectedDueTodayTotalMinor:
								preview.data.dueTodayTotalMinor
						})
					}}
				>
					{upgrade.isPending
						? t('billing:subscriptions.detail.upgrading')
						: t('billing:subscriptions.detail.upgrade_confirm')}
				</Button>
			</DialogFooter>
		</>
	)
}

// Scheduled downgrade: no charge today, the switch lands at the period boundary.
function DowngradeBody(props: {
	sub: BillingSubscription
	targetPriceCode: string
	targetName: string
	onDone: () => void
}) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()
	const preview = useQuery(
		previewPlanDowngradeQueryOptions(props.sub.id, props.targetPriceCode)
	)

	const scheduleDowngrade = useMutation({
		mutationFn: () =>
			billingSchedulePlanDowngrade({
				body: {
					subscriptionId: props.sub.id,
					targetPriceCode: props.targetPriceCode
				}
			}),
		onSuccess: () => {
			invalidateSubscription(queryClient, props.sub.id)
			props.onDone()
		},
		onError: (error) => toast.error(formatError(error))
	})

	return (
		<>
			<DialogHeader>
				<DialogTitle>
					{t('billing:subscriptions.detail.downgrade_to_title', {
						name: props.targetName
					})}
				</DialogTitle>
			</DialogHeader>
			<ChangePreview error={preview.error} isPending={preview.isPending}>
				{preview.data && (
					<p className='text-sm'>
						{t('billing:subscriptions.detail.downgrade_body', {
							date: new Date(
								preview.data.applyAt
							).toLocaleDateString(),
							total: formatGross(
								preview.data.newRecurringTotalMinor,
								preview.data.currency
							)
						})}
					</p>
				)}
			</ChangePreview>
			<DialogFooter showCloseButton>
				<Button
					disabled={scheduleDowngrade.isPending || !preview.data}
					onClick={() => scheduleDowngrade.mutate()}
				>
					{scheduleDowngrade.isPending
						? t('billing:subscriptions.detail.scheduling')
						: t('billing:subscriptions.detail.downgrade_confirm')}
				</Button>
			</DialogFooter>
		</>
	)
}

// Shared preview shell: skeleton while the quote loads, the error message if it
// fails, the derived lines once it lands.
function ChangePreview(props: {
	isPending: boolean
	error: unknown
	children: ReactNode
}) {
	if (props.isPending) {
		return <Skeleton className='h-16 w-full' />
	}
	if (props.error) {
		return (
			<p className='text-destructive text-sm'>
				{formatError(props.error)}
			</p>
		)
	}
	return <div className='flex flex-col gap-2'>{props.children}</div>
}
