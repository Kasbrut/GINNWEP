import type { ReactNode } from 'react'
import { Button } from '#ui/button'
import { Spinner } from '#ui/spinner'

// One social sign-in button. Screens render one per enabled provider, so the
// provider set, labels and SDK dispatch stay per-app while the look is shared.
export function SocialSignInButton(props: {
	icon: ReactNode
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
			{props.pending ? <Spinner /> : props.icon}
			{props.label}
		</Button>
	)
}
