import {
	backofficeAuthStartAppleSignInRedirect,
	backofficeAuthStartGoogleSignInRedirect
} from '@repo/sdk/gen'
import { SocialSignInButton } from '@repo/ui/modules/auth/components/social-sign-in-button'
import { formatError } from '@repo/ui/utils'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { toast } from 'sonner'
import { PROVIDER_ICONS } from '@/components/provider-icons'
import { useTranslation } from '@/lib/i18n'
import { socialProvidersQueryOptions } from '../../-query/query-options'

const route = getRouteApi('/(auth)/login/')

// Social section of the login screen: one button and one mutation per enabled
// provider. Collapses to nothing when the backend has no provider configured.
export function SocialSignIn() {
	const { t } = useTranslation()
	const { redirect } = route.useSearch()
	const { data: providers } = useSuspenseQuery(socialProvidersQueryOptions())

	const body = { callback: redirect ?? '/', errorCallback: '/login' }

	const startGoogle = useMutation({
		mutationFn: () => backofficeAuthStartGoogleSignInRedirect({ body }),
		onSuccess: (response) => {
			window.location.href = response.url
		},
		onError: (error) => toast.error(formatError(error))
	})

	const startApple = useMutation({
		mutationFn: () => backofficeAuthStartAppleSignInRedirect({ body }),
		onSuccess: (response) => {
			window.location.href = response.url
		},
		onError: (error) => toast.error(formatError(error))
	})

	const social = new Set(providers.map((entry) => entry.provider))
	if (social.size === 0) {
		return null
	}

	return (
		<>
			{social.has('google') && (
				<SocialSignInButton
					icon={PROVIDER_ICONS.google}
					label={t('auth:login.login_with_google')}
					onSelect={() => startGoogle.mutate()}
					pending={startGoogle.isPending}
				/>
			)}
			{social.has('apple') && (
				<SocialSignInButton
					icon={PROVIDER_ICONS.apple}
					label={t('auth:login.login_with_apple')}
					onSelect={() => startApple.mutate()}
					pending={startApple.isPending}
				/>
			)}
		</>
	)
}
