import i18n from '@repo/i18n'
import { toast } from 'sonner'
import { formatError } from '#lib/utils'

/** Maps WebAuthn ceremony DOMExceptions to user-facing toasts; anything else
 * falls through to the backend error formatter. */
export function reportPasskeyError(error: unknown) {
	if (!(error instanceof Error)) {
		toast.error(formatError(error))
		return
	}
	const names = [
		error.name,
		error.cause instanceof Error ? error.cause.name : ''
	]
	if (names.includes('NotAllowedError') || names.includes('AbortError')) {
		toast(i18n.t('shared:passkey.cancelled'))
		return
	}
	if (error.name === 'SecurityError') {
		toast.error(i18n.t('shared:passkey.security'))
	} else if (error.name === 'InvalidStateError') {
		toast.error(i18n.t('shared:passkey.already_registered'))
	} else if (error.name === 'NotSupportedError') {
		toast.error(i18n.t('shared:passkey.not_supported'))
	} else {
		toast.error(formatError(error))
	}
}
