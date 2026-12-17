import { createFileRoute } from '@tanstack/react-router'
import { EmailSection } from './-components/email-section'
import { PasskeysSection } from './-components/passkeys-section'
import { PasswordSection } from './-components/password-section'
import { SessionsSection } from './-components/sessions-section'
import { SocialSection } from './-components/social-section'
import { TwoFactorSection } from './-components/two-factor-section'

export const Route = createFileRoute('/(private)/profile/security/')({
	staticData: {
		breadcrumb: 'profile:nav.security'
	},
	component: AdminProfileSecurity
})

function AdminProfileSecurity() {
	return (
		<div className='flex w-full flex-col gap-8 p-8'>
			<EmailSection />
			<PasswordSection />
			<TwoFactorSection />
			<PasskeysSection />
			<SocialSection />
			<SessionsSection />
		</div>
	)
}
