import {
	backofficeAuthGeneratePasskeySignInOptions,
	backofficeAuthSignInWithPasskey
} from '@repo/sdk/gen'
import { PasskeyButton } from '@repo/ui/modules/auth/components/passkey-button'
import { usePasskeySupport } from '@repo/ui/modules/auth/hooks/use-passkey-support'
import { reportPasskeyError } from '@repo/ui/modules/auth/lib/passkey-errors'
import { getPasskeyAssertion } from '@repo/ui/modules/auth/lib/webauthn'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { useTranslation } from '@/lib/i18n'
import { fetchFreshSession } from '@/query/query-options'

const route = getRouteApi('/(auth)/login/')

// Passkey sign-in trigger: fetches a challenge, runs the WebAuthn ceremony
// and exchanges the assertion for a session. Hidden until the browser is
// known to support WebAuthn.
export function PasskeySignIn() {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const queryClient = useQueryClient()
	const { redirect } = route.useSearch()
	const supported = usePasskeySupport()

	const signIn = useMutation({
		mutationFn: async () => {
			const challenge = await backofficeAuthGeneratePasskeySignInOptions({
				body: {}
			})
			const assertion = await getPasskeyAssertion(challenge.options)
			await backofficeAuthSignInWithPasskey({
				body: {
					response: assertion,
					passkeyToken: challenge.passkeyToken
				}
			})
		},
		onSuccess: async () => {
			await fetchFreshSession(queryClient)
			await navigate({ to: redirect ?? '/' })
		},
		onError: (error) => reportPasskeyError(error)
	})

	if (supported !== true) {
		return null
	}

	return (
		<PasskeyButton
			label={t('auth:login.login_with_passkey')}
			onSelect={() => signIn.mutate()}
			pending={signIn.isPending}
		/>
	)
}
