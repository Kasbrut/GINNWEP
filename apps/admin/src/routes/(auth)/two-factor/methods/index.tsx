import {
	backofficeAuthGeneratePasskeyStepUpOptions,
	backofficeAuthVerifyTwoFactorPasskey
} from '@repo/sdk/gen'
import {
	AuthCard,
	AuthCardBody,
	AuthCardHeader
} from '@repo/ui/modules/auth/components/auth-card'
import { usePasskeySupport } from '@repo/ui/modules/auth/hooks/use-passkey-support'
import { reportPasskeyError } from '@repo/ui/modules/auth/lib/passkey-errors'
import { getPasskeyAssertion } from '@repo/ui/modules/auth/lib/webauthn'
import { Spinner } from '@repo/ui/spinner'
import {
	useMutation,
	useQueryClient,
	useSuspenseQuery
} from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import type { LucideProps } from 'lucide-react'
import {
	ChevronRight,
	Fingerprint,
	KeySquare,
	Mail,
	ShieldCheck,
	Smartphone
} from 'lucide-react'
import type { ComponentType } from 'react'
import { useTranslation } from '@/lib/i18n'
import {
	adminSessionQueryOptions,
	fetchFreshSession
} from '@/query/query-options'

export const Route = createFileRoute('/(auth)/two-factor/methods/')({
	component: AdminTwoFactorMethods
})

function AdminTwoFactorMethods() {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const queryClient = useQueryClient()
	const { redirect: redirectTo } = Route.useSearch()
	const passkeySupported = usePasskeySupport()

	// The layout guard ensured a pending challenge; the null case only occurs
	// for an instant after a successful verify, while the navigation away is
	// still in flight.
	const { data: session } = useSuspenseQuery(adminSessionQueryOptions())
	const mfa = session.sessionType === 'mfa_pending' ? session.mfa : null

	const verifyPasskey = useMutation({
		mutationFn: async (input: { mfaToken: string }) => {
			const challenge = await backofficeAuthGeneratePasskeyStepUpOptions({
				body: {}
			})
			const assertion = await getPasskeyAssertion(challenge.options)
			await backofficeAuthVerifyTwoFactorPasskey({
				body: {
					mfaToken: input.mfaToken,
					response: assertion,
					passkeyToken: challenge.passkeyToken
				}
			})
		},
		onSuccess: async () => {
			await fetchFreshSession(queryClient)
			await navigate({ to: redirectTo ?? '/' })
		},
		onError: (error) => reportPasskeyError(error)
	})

	if (!mfa) {
		return null
	}

	const available = new Set(mfa.methods.map((method) => method.type))

	return (
		<AuthCard>
			<AuthCardHeader
				description={t('auth:two_factor.methods.description')}
				icon={<ShieldCheck className='size-8' />}
				title={t('auth:two_factor.methods.title')}
			/>
			<AuthCardBody>
				<div className='flex flex-col gap-2'>
					{available.has('totp') && (
						<MethodItem
							description={t(
								'auth:two_factor.methods.totp_description'
							)}
							icon={Smartphone}
							title={t('auth:two_factor.methods.totp_title')}
							to='/two-factor'
						/>
					)}
					{available.has('passkey') && passkeySupported === true && (
						<PasskeyMethodItem
							onSelect={() =>
								verifyPasskey.mutate({ mfaToken: mfa.mfaToken })
							}
							pending={verifyPasskey.isPending}
						/>
					)}
					{available.has('email_otp') && (
						<MethodItem
							description={t(
								'auth:two_factor.methods.email_description'
							)}
							icon={Mail}
							title={t('auth:two_factor.methods.email_title')}
							to='/two-factor/email'
						/>
					)}
					{available.has('recovery_code') && (
						<MethodItem
							description={t(
								'auth:two_factor.methods.recovery_description'
							)}
							icon={KeySquare}
							title={t('auth:two_factor.methods.recovery_title')}
							to='/two-factor/recovery'
						/>
					)}
				</div>
			</AuthCardBody>
		</AuthCard>
	)
}

function MethodItem(props: {
	icon: ComponentType<LucideProps>
	title: string
	description: string
	to: '/two-factor' | '/two-factor/email' | '/two-factor/recovery'
}) {
	return (
		<Link
			className='flex items-center gap-3 rounded-lg border p-4 transition-colors hover:bg-accent'
			search={(previous) => previous}
			to={props.to}
		>
			<props.icon className='size-5 text-muted-foreground' />
			<div className='flex-1'>
				<div className='font-medium text-sm'>{props.title}</div>
				<div className='text-muted-foreground text-sm'>
					{props.description}
				</div>
			</div>
			<ChevronRight className='size-4 text-muted-foreground' />
		</Link>
	)
}

// The passkey method has no code to type: selecting it starts the WebAuthn
// ceremony right away, so the item is a button, not a navigation link.
function PasskeyMethodItem(props: { pending: boolean; onSelect: () => void }) {
	const { t } = useTranslation()

	return (
		<button
			className='flex w-full items-center gap-3 rounded-lg border p-4 text-left transition-colors hover:bg-accent'
			disabled={props.pending}
			onClick={props.onSelect}
			type='button'
		>
			<Fingerprint className='size-5 text-muted-foreground' />
			<div className='flex-1'>
				<div className='font-medium text-sm'>
					{t('auth:two_factor.methods.passkey_title')}
				</div>
				<div className='text-muted-foreground text-sm'>
					{t('auth:two_factor.methods.passkey_description')}
				</div>
			</div>
			{props.pending ? (
				<Spinner className='size-4 text-muted-foreground' />
			) : (
				<ChevronRight className='size-4 text-muted-foreground' />
			)}
		</button>
	)
}
