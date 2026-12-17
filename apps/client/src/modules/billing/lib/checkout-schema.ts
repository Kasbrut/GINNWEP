import { z } from 'zod'
import { translateKey } from '@/lib/i18n'

/** Buyer fiscal context the checkout collects; maps 1:1 to the SDK taxContext. */
export const checkoutFiscalSchema = z
	.object({
		customerType: z.enum(['individual', 'business']),
		country: z.string().min(1, {
			error: () =>
				translateKey('billing:checkout.errors.country_required')
		}),
		vatId: z.string().optional()
	})
	.refine(
		(value) => value.customerType !== 'business' || Boolean(value.vatId),
		{
			error: () => translateKey('billing:checkout.errors.vat_required'),
			path: ['vatId']
		}
	)

export type CheckoutFiscalValues = z.infer<typeof checkoutFiscalSchema>
