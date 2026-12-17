import { z } from 'zod'
import i18n from '@/lib/i18n'

// Shared by every screen that sets a fresh password (reset-password,
// accept-invite): same rule, one schema.
export const SetPasswordSchema = z
	.object({
		newPassword: z
			.string()
			.min(8, { error: () => i18n.t('common:password_min') }),
		confirmPassword: z
			.string()
			.min(8, { error: () => i18n.t('common:password_min') })
	})
	.refine((data) => data.newPassword === data.confirmPassword, {
		error: () => i18n.t('auth:validation.passwords_mismatch'),
		path: ['confirmPassword']
	})
