import { authSignOut, type UsersGetMeResponse } from '@repo/sdk/gen'
import {
	Alert,
	AlertAction,
	AlertDescription,
	AlertTitle
} from '@repo/ui/alert'
import { Button } from '@repo/ui/button'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { LogOut, ShieldAlert } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

// Starter placeholder — restyle per project; this is not a final design.
// Durable part to keep: the detection (`session.creationSource === 'impersonate'`
// in the private layout) and the exit action (sign-out + clear). The visual form
// is yours to replace.
// Best practice for the real indicator: persistent and high-salience (top of the
// shell), warning color, show the impersonated identity and an always-visible
// exit; consider a countdown for the session TTL (~15 min) with a pre-expiry
// warning, since the session otherwise just drops to a 401 -> login on expiry.
function ImpersonationBanner(props: { user: UsersGetMeResponse['data'] }) {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const queryClient = useQueryClient()

	const userLabel = props.user.name || props.user.email || props.user.id

	return (
		<div className='pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4'>
			<Alert
				className='pointer-events-auto max-w-2xl'
				variant='destructive'
			>
				<ShieldAlert />
				<AlertTitle>{t('impersonation:banner_title')}</AlertTitle>
				<AlertDescription>
					{t('impersonation:banner_description', {
						user: userLabel
					})}
				</AlertDescription>
				<AlertAction className='top-1/2 -translate-y-1/2'>
					<Button
						onClick={async () => {
							await authSignOut({ body: {} })
							// Clear before navigating — see handleLogout in nav-user.
							queryClient.clear()
							await navigate({ to: '/login' })
						}}
						size='sm'
						variant='destructive'
					>
						<LogOut />
						{t('impersonation:exit')}
					</Button>
				</AlertAction>
			</Alert>
		</div>
	)
}

export { ImpersonationBanner }
