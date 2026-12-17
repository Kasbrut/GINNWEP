import { Button } from '@repo/ui/button'
import { RefreshCcw } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

export function MessageComposerDraftError(props: {
	disabled: boolean
	message: string | null
	onRetry: () => void
}) {
	const translation = useTranslation()

	if (!props.message) {
		return null
	}

	return (
		<div className='flex items-center justify-between gap-2 px-2 pb-2 text-destructive text-xs'>
			<span className='line-clamp-1'>{props.message}</span>
			<Button
				aria-label={translation.t('chat:composer.retry_send')}
				disabled={props.disabled}
				onClick={props.onRetry}
				size='icon-xs'
				type='button'
				variant='secondary'
			>
				<RefreshCcw />
			</Button>
		</div>
	)
}
