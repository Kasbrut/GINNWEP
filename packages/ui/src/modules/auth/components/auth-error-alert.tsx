import { CircleAlert, X } from 'lucide-react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '#ui/alert'
import { Button } from '#ui/button'

export function AuthErrorAlert(props: {
	title: string
	description?: string
	onClose: () => void
}) {
	return (
		<Alert variant='destructive'>
			<CircleAlert />
			<AlertTitle>{props.title}</AlertTitle>
			{props.description && (
				<AlertDescription>{props.description}</AlertDescription>
			)}
			<AlertAction>
				<Button
					onClick={props.onClose}
					size='icon-xs'
					type='button'
					variant='ghost'
				>
					<X />
				</Button>
			</AlertAction>
		</Alert>
	)
}
