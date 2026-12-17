import { Button } from '@repo/ui/button'
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemMedia,
	ItemTitle
} from '@repo/ui/item'
import { Label } from '@repo/ui/label'
import { Switch } from '@repo/ui/switch'
import { Bell, BellOff, RotateCcw } from 'lucide-react'
import { useOptimistic, useTransition } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { useWebPushSubscription } from '@/modules/web-push/hooks/use-web-push-subscription'
import type { WebPushStatus } from '@/modules/web-push/lib/utils'

export function NotificationToggle() {
	const { t } = useTranslation()
	const { status, subscribe, unsubscribe } = useWebPushSubscription()
	const [isPending, startTransition] = useTransition()
	const [isOn, setOptimisticChecked] = useOptimistic(
		status === 'subscribed' || status === 'subscribing'
	)

	const handleChange = (checked: boolean) => {
		startTransition(async () => {
			setOptimisticChecked(checked)
			if (checked) {
				await subscribe()
				return
			}
			try {
				await unsubscribe()
			} catch {
				toast.error(
					t('web-push:notification_toggle.errors.unsubscribe_failed')
				)
			}
		})
	}

	const handleRetry = () => {
		startTransition(async () => {
			await subscribe()
		})
	}

	const isBusy =
		isPending || status === 'subscribing' || status === 'unsubscribing'
	const hasRetry = isRetryableStatus(status)

	return (
		<Item className='flex-nowrap items-start' variant='outline'>
			<ItemMedia variant='icon'>
				{isOn ? (
					<Bell aria-hidden='true' />
				) : (
					<BellOff aria-hidden='true' />
				)}
			</ItemMedia>

			<ItemContent className='min-w-0'>
				<ItemTitle>
					<Label htmlFor='web-push-toggle'>
						{t('web-push:notification_toggle.label')}
					</Label>
				</ItemTitle>
				<ItemDescription>
					{t('web-push:notification_toggle.description')}
				</ItemDescription>
				<StatusLine status={status} />
				{hasRetry && (
					<Button
						disabled={isBusy}
						onClick={handleRetry}
						size='sm'
						type='button'
						variant='outline'
					>
						<RotateCcw data-icon='inline-start' />
						{t('web-push:notification_toggle.retry')}
					</Button>
				)}
			</ItemContent>
			<ItemActions>
				<Switch
					checked={isOn}
					disabled={
						isBusy ||
						status === 'unsupported' ||
						status === 'unavailable' ||
						status === 'denied' ||
						status === 'service-worker-unavailable'
					}
					id='web-push-toggle'
					onCheckedChange={handleChange}
				/>
			</ItemActions>
		</Item>
	)
}

function StatusLine({ status }: { status: WebPushStatus }) {
	const { t } = useTranslation()
	const message = STATUS_MESSAGE[status]
	if (!message) {
		return null
	}
	return <ItemDescription className='text-xs'>{t(message)}</ItemDescription>
}

function isRetryableStatus(status: WebPushStatus): boolean {
	return status === 'offline' || status === 'retryable-error'
}

// Map each status to the i18n key shown under the toggle.
// `subscribed` and `idle` don't show a status line — the switch already
// communicates the on/off state and the description above explains both.
const STATUS_MESSAGE = {
	unsupported: 'web-push:notification_toggle.status.unsupported',
	unavailable: 'web-push:notification_toggle.status.unavailable',
	denied: 'web-push:notification_toggle.status.denied',
	'service-worker-unavailable':
		'web-push:notification_toggle.status.service_worker_unavailable',
	offline: 'web-push:notification_toggle.status.offline',
	'retryable-error': 'web-push:notification_toggle.status.retryable_error',
	idle: null,
	subscribing: null,
	unsubscribing: 'web-push:notification_toggle.status.unsubscribing',
	subscribed: null
} as const satisfies Record<
	WebPushStatus,
	| 'web-push:notification_toggle.status.unsupported'
	| 'web-push:notification_toggle.status.unavailable'
	| 'web-push:notification_toggle.status.denied'
	| 'web-push:notification_toggle.status.service_worker_unavailable'
	| 'web-push:notification_toggle.status.offline'
	| 'web-push:notification_toggle.status.retryable_error'
	| 'web-push:notification_toggle.status.unsubscribing'
	| null
>
