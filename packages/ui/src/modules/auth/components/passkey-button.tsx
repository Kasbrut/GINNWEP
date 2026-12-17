import { Fingerprint } from 'lucide-react'
import { Button } from '#ui/button'
import { Spinner } from '#ui/spinner'

// Passkey trigger button; the WebAuthn ceremony and SDK dispatch stay
// per-app while the look is shared.
export function PasskeyButton(props: {
	label: string
	pending: boolean
	onSelect: () => void
}) {
	return (
		<Button
			disabled={props.pending}
			onClick={props.onSelect}
			type='button'
			variant='outline'
		>
			{props.pending ? <Spinner /> : <Fingerprint />}
			{props.label}
		</Button>
	)
}
