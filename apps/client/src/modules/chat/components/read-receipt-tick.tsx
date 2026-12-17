import type { ChatMessage } from '@repo/sdk/gen'
import { cn } from '@repo/ui/utils'
import { Check, CheckCheck } from 'lucide-react'
import { type TKey, useTranslation } from '@/lib/i18n'

type ReadReceiptStatus = ChatMessage['readReceiptStatus'] | 'sending'

/**
 * `read` uses a fixed mid blue so it reads clearly on both the own message's primary-filled
 * bubble (dark in light theme, near-white in dark theme) and the neutral list surface;
 * pending/sent ticks stay dim, and `onPrimary` keeps them legible over the primary fill.
 */
export function ReadReceiptTick(props: {
	className?: string
	status: ReadReceiptStatus | null
	tone?: 'default' | 'on-primary'
}) {
	const translation = useTranslation()

	if (props.status === null) {
		return null
	}

	const label = translation.t(READ_RECEIPT_STATUS_LABEL_KEYS[props.status])
	const Icon = props.status === 'sending' ? Check : CheckCheck

	return (
		<span
			aria-label={label}
			className={cn(
				'inline-flex',
				tickColor(props.status, props.tone === 'on-primary'),
				props.className
			)}
			role='img'
			title={label}
		>
			<Icon className='size-3.5' />
		</span>
	)
}

function tickColor(status: ReadReceiptStatus, onPrimary: boolean) {
	if (status === 'read') {
		return 'text-[#3b82f6]'
	}

	return onPrimary ? 'text-primary-foreground/60' : 'text-muted-foreground'
}

const READ_RECEIPT_STATUS_LABEL_KEYS = {
	read: 'chat:thread.read',
	sending: 'chat:thread.sending',
	sent: 'chat:thread.sent'
} as const satisfies Record<ReadReceiptStatus, TKey>
