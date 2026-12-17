import { Button } from '@repo/ui/button'
import { Spinner } from '@repo/ui/spinner'
import { Check, SendHorizontal } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

export function MessageComposerSendButton(props: {
	canSubmit: boolean
	editing: boolean
	isPending: boolean
}) {
	const translation = useTranslation()

	return (
		<Button
			aria-label={translation.t(
				props.editing ? 'chat:composer.save_edit' : 'chat:composer.send'
			)}
			className='ml-auto'
			disabled={!props.canSubmit}
			size='icon-sm'
			type='submit'
			variant='default'
		>
			{props.isPending && <Spinner />}
			{!props.isPending && props.editing && <Check />}
			{!(props.isPending || props.editing) && <SendHorizontal />}
		</Button>
	)
}
