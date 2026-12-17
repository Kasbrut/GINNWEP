import { z } from 'zod'
import { translateKey } from '@/lib/i18n'

/** Editable fiscal profile fields. All fields optional for partial saves. */
export const fiscalSchema = z.object({
	customerType: z.enum(['individual', 'business'], {
		error: () =>
			translateKey('billing:fiscal.errors.customer_type_required')
	}),
	country: z
		.string()
		.min(1, {
			error: () =>
				translateKey('billing:checkout.errors.country_required')
		})
		.nullable(),
	vatId: z.string().nullable().optional(),
	legalName: z.string().nullable().optional(),
	email: z
		.string()
		.email({
			error: () => translateKey('billing:fiscal.errors.email_invalid')
		})
		.nullable()
		.optional(),
	billingAddressLine1: z.string().nullable().optional(),
	billingAddressLine2: z.string().nullable().optional(),
	billingAddressCity: z.string().nullable().optional(),
	billingAddressPostalCode: z.string().nullable().optional(),
	billingAddressRegion: z.string().nullable().optional()
})

export type FiscalValues = z.infer<typeof fiscalSchema>
