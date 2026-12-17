import { Skeleton } from '@repo/ui/skeleton'
import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useTranslation } from '@/lib/i18n'
import { entitlementQueryOptions } from '@/modules/billing/query/query-options'

/**
 * Fail-closed access gate. Renders `children` ONLY when the feature resolves to
 * ACTIVE (the single granting state — it already covers in-grace dunning).
 * FINALIZING (a just-settled purchase still provisioning) renders an activating
 * placeholder while the entitlement short-polls FINALIZING→ACTIVE — never the
 * paywall, since access is inbound, not absent. Every other state (NONE /
 * PAST_DUE / CANCELED) and any loading/error renders the fallback. Never infer
 * access from anything but entitlement.
 */
export function EntitlementGate(props: {
	feature: string
	children: ReactNode
	fallback?: ReactNode
}) {
	const { t } = useTranslation()
	const entitlementQuery = useQuery(entitlementQueryOptions([props.feature]))

	if (entitlementQuery.isPending) {
		return <Skeleton className='h-24 w-full' />
	}

	const resolution = entitlementQuery.data?.find(
		(item) => item.featureKey === props.feature
	)

	if (resolution?.state === 'ACTIVE') {
		return <>{props.children}</>
	}

	if (resolution?.state === 'FINALIZING') {
		return (
			<div className='flex flex-col gap-2'>
				<Skeleton className='h-24 w-full' />
				<p className='text-muted-foreground text-sm'>
					{t('billing:paywall.finalizing')}
				</p>
			</div>
		)
	}

	return <>{props.fallback ?? <p>{t('billing:paywall.title')}</p>}</>
}
