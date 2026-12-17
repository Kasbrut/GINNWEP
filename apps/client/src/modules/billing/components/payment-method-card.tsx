import {
	type BillingPaymentMethod,
	billingDeletePaymentMethod,
	billingSetDefaultPaymentMethod
} from '@repo/sdk/gen'
import { Badge } from '@repo/ui/badge'
import { Button } from '@repo/ui/button'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger
} from '@repo/ui/dialog'
import { formatError, getErrorCode } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { CardBrandIcon } from '@/modules/billing/components/card-brand-icon'
import {
	PAYMENT_METHOD_STATUS_LABEL,
	PAYMENT_METHOD_STATUS_VARIANT
} from '@/modules/billing/lib/status-variant'
import { makeQueryKeys } from '@/query/query-keys'

// Delete lives in the dialog content (mounted only when open), so its mutation +
// the "in use → offer to disable renewals" state are scoped here, not drilled in.
function DeleteDialogContent(props: { method: BillingPaymentMethod }) {
	const { t } = useTranslation()
	const { method } = props
	const queryClient = useQueryClient()
	const [inUse, setInUse] = useState(false)

	const remove = useMutation({
		mutationFn: (input: { id: string; disableActiveRenewals?: boolean }) =>
			billingDeletePaymentMethod({ body: input }),
		onSuccess: () =>
			queryClient.invalidateQueries({
				queryKey: makeQueryKeys.billing.paymentMethods()
			}),
		onError: (error) => {
			// A card bound to an active subscription can't be removed until the
			// buyer opts to disable its renewals — an expected branch, so switch to
			// the in-use confirm instead of toasting an error. It lives at the
			// useMutation level so it isn't dropped on an unmount or a double submit.
			if (getErrorCode(error) === 'billing_payment_method_in_use') {
				setInUse(true)
				return
			}
			toast.error(formatError(error))
		}
	})

	const handleDelete = () => {
		remove.mutate({
			id: method.id,
			disableActiveRenewals: inUse ? true : undefined
		})
	}

	const deleteLabel = () => {
		if (remove.isPending) {
			return t('billing:payment_methods.deleting')
		}
		if (inUse) {
			return t('billing:payment_methods.delete_confirm_disable_renewals')
		}
		return t('billing:payment_methods.delete_confirm')
	}

	return (
		<>
			<DialogHeader>
				<DialogTitle>
					{t('billing:payment_methods.delete_title')}
				</DialogTitle>
				<DialogDescription>
					{inUse
						? t('billing:payment_methods.delete_body_in_use')
						: t('billing:payment_methods.delete_body')}
				</DialogDescription>
			</DialogHeader>
			<DialogFooter showCloseButton>
				<Button
					disabled={remove.isPending}
					onClick={handleDelete}
					variant='destructive'
				>
					{deleteLabel()}
				</Button>
			</DialogFooter>
		</>
	)
}

// Prefer the provider's display label; else "Brand ···· 1234"; else the raw type.
export function paymentMethodLabel(method: BillingPaymentMethod) {
	if (method.displayLabel) {
		return method.displayLabel
	}
	if (method.brand && method.last4) {
		return `${method.brand} ···· ${method.last4}`
	}
	return method.methodType
}

export function PaymentMethodCard(props: { method: BillingPaymentMethod }) {
	const { t } = useTranslation()
	const { method } = props
	const queryClient = useQueryClient()

	const setDefault = useMutation({
		mutationFn: (id: string) =>
			billingSetDefaultPaymentMethod({ body: { data: { id } } }),
		onSuccess: () =>
			queryClient.invalidateQueries({
				queryKey: makeQueryKeys.billing.paymentMethods()
			}),
		onError: (error) => toast.error(formatError(error))
	})

	const label = paymentMethodLabel(method)

	return (
		<div className='flex items-center justify-between gap-4 rounded-lg border border-border p-4'>
			<div className='flex items-center gap-3'>
				<CardBrandIcon brand={method.brand} />
				<div className='flex flex-col gap-1'>
					<div className='flex items-center gap-2'>
						<span className='font-medium'>{label}</span>
						{method.isDefault && (
							<Badge variant='default'>
								{t('billing:payment_methods.default_badge')}
							</Badge>
						)}
						<Badge
							variant={
								PAYMENT_METHOD_STATUS_VARIANT[method.status]
							}
						>
							{t(PAYMENT_METHOD_STATUS_LABEL[method.status])}
						</Badge>
					</div>
					{method.expMonth && method.expYear && (
						<span className='text-muted-foreground text-sm'>
							{t('billing:payment_methods.exp', {
								month: method.expMonth,
								year: method.expYear
							})}
						</span>
					)}
				</div>
			</div>
			<div className='flex items-center gap-2'>
				{!method.isDefault && method.status === 'active' && (
					<Button
						disabled={setDefault.isPending}
						onClick={() => setDefault.mutate(method.id)}
						size='sm'
						variant='outline'
					>
						{setDefault.isPending
							? t('billing:payment_methods.setting_default')
							: t('billing:payment_methods.set_default')}
					</Button>
				)}
				<Dialog>
					<DialogTrigger
						render={<Button size='sm' variant='destructive' />}
					>
						{t('billing:payment_methods.delete')}
					</DialogTrigger>
					<DialogContent>
						<DeleteDialogContent method={method} />
					</DialogContent>
				</Dialog>
			</div>
		</div>
	)
}
