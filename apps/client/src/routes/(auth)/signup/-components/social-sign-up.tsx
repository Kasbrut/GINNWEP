import {
	authStartAppleSignInRedirect,
	authStartGoogleSignInRedirect
} from '@repo/sdk/gen'
import { SocialSignInButton } from '@repo/ui/modules/auth/components/social-sign-in-button'
import { formatError } from '@repo/ui/utils'
import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PROVIDER_ICONS } from '@/components/provider-icons'
import { useTranslation } from '@/lib/i18n'
import { socialProvidersQueryOptions } from '../../-query/query-options'

// Social section of the signup screen: the OAuth round-trip both registers and
// signs in, so the buttons only differ from login in their labels.
export function SocialSignUp() {
	const { t } = useTranslation()
	const { data: providers } = useSuspenseQuery(socialProvidersQueryOptions())

	const body = { callback: '/', errorCallback: '/signup' }

	const startGoogle = useMutation({
		mutationFn: () => authStartGoogleSignInRedirect({ body }),
		onSuccess: (response) => {
			window.location.href = response.url
		},
		onError: (error) => toast.error(formatError(error))
	})

	const startApple = useMutation({
		mutationFn: () => authStartAppleSignInRedirect({ body }),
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
					label={t('auth:signup.signup_with_google')}
					onSelect={() => startGoogle.mutate()}
					pending={startGoogle.isPending}
				/>
			)}
			{social.has('apple') && (
				<SocialSignInButton
					icon={PROVIDER_ICONS.apple}
					label={t('auth:signup.signup_with_apple')}
					onSelect={() => startApple.mutate()}
					pending={startApple.isPending}
				/>
			)}
		</>
	)
}
