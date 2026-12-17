import { authAdoptImpersonationSession } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { ButtonLink } from '@repo/ui/components/button-link'
import {
	AuthCard,
	AuthCardHeader
} from '@repo/ui/modules/auth/components/auth-card'
import { AuthPageShell } from '@repo/ui/modules/auth/components/auth-page-shell'
import { Spinner } from '@repo/ui/spinner'
import { useMutation } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { CircleAlert, UserRoundCheck } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useTranslation } from '@/lib/i18n'

export const Route = createFileRoute('/impersonate/')({
	ssr: false,
	component: Impersonate
})

function Impersonate() {
	const { t } = useTranslation()
	const token = useRef(readImpersonationToken()).current
	const adoption = useMutation({
		mutationFn: (handoffToken: string) =>
			authAdoptImpersonationSession({
				body: { token: handoffToken }
			}),
		onSuccess: () => {
			window.location.replace('/')
		}
	})
	const adoptSession = adoption.mutate

	useEffect(() => {
		if (token) {
			adoptSession(token)
		}
	}, [adoptSession, token])

	if (!token || adoption.isError) {
		return (
			<AuthPageShell>
				<AuthCard>
					<AuthCardHeader
						description={t('impersonation:landing.invalid')}
						icon={<CircleAlert className='size-8' />}
						title={t('impersonation:landing.error_title')}
					/>
					<div className='flex flex-wrap justify-center gap-2'>
						{token ? (
							<Button
								onClick={() => adoptSession(token)}
								variant='outline'
							>
								{t('common:app_fallbacks.try_again')}
							</Button>
						) : null}
						<ButtonLink to='/login' variant='link'>
							{t('impersonation:landing.back_to_login')}
						</ButtonLink>
					</div>
				</AuthCard>
			</AuthPageShell>
		)
	}

	return (
		<AuthPageShell>
			<AuthCard>
				<AuthCardHeader
					description={t('impersonation:landing.loading')}
					icon={<UserRoundCheck className='size-8' />}
					title={t('impersonation:landing.loading_title')}
				/>
				<div className='flex justify-center'>
					<Spinner className='size-6' />
				</div>
			</AuthCard>
		</AuthPageShell>
	)
}

function readImpersonationToken() {
	const hash = window.location.hash
	return hash ? new URLSearchParams(hash.slice(1)).get('token') || null : null
}
