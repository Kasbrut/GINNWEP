import type { BackofficeSocialAccount } from '@repo/sdk/gen'
import { backofficeAuthUnlinkSocialAccount } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { DetailSection } from '@repo/ui/components/detail-section'
import { Skeleton } from '@repo/ui/skeleton'
import { Spinner } from '@repo/ui/spinner'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AtSign } from 'lucide-react'
import { toast } from 'sonner'
import { PROVIDER_ICONS } from '@/components/provider-icons'
import { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'
import { socialAccountsQueryOptions } from '@/routes/(private)/profile/-query/query-options'
import { SetRow } from './set-row'

type SocialProvider = BackofficeSocialAccount['provider']

function SocialSection() {
	const { t } = useTranslation()
	const queryClient = useQueryClient()

	const accountsQuery = useQuery(socialAccountsQueryOptions())

	const unlink = useMutation({
		mutationFn: (provider: SocialProvider) =>
			backofficeAuthUnlinkSocialAccount({ body: { provider } }),
		onSuccess: async () => {
			toast.success(
				t('profile:security.access.linked_accounts.disconnected')
			)
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.auth.accounts()
			})
		},
		onError: (error) => {
			toast.error(formatError(error))
		}
	})

	function renderBody() {
		if (accountsQuery.isPending) {
			return <Skeleton className='h-14 w-full' />
		}
		if (accountsQuery.isError) {
			return (
				<p className='text-muted-foreground text-sm'>
					{t('profile:security.access.linked_accounts.error')}
				</p>
			)
		}
		const accounts = accountsQuery.data ?? []
		if (accounts.length === 0) {
			return (
				<p className='text-muted-foreground text-sm'>
					{t('profile:security.access.linked_accounts.empty')}
				</p>
			)
		}
		return (
			<div>
				{accounts.map((account) => (
					<SetRow
						control={
							<Button
								disabled={unlink.isPending}
								onClick={() => unlink.mutate(account.provider)}
								size='xs'
								type='button'
								variant='outline'
							>
								{unlink.isPending &&
								unlink.variables === account.provider ? (
									<Spinner />
								) : null}
								{t(
									'profile:security.access.linked_accounts.disconnect'
								)}
							</Button>
						}
						key={account.id}
						title={
							<>
								<span className='[&_svg]:size-4'>
									{PROVIDER_ICONS[account.provider]}
								</span>
								<span className='capitalize'>
									{account.provider}
								</span>
							</>
						}
					/>
				))}
			</div>
		)
	}

	return (
		<DetailSection
			icon={AtSign}
			title={t('profile:security.access.linked_accounts.title')}
		>
			{renderBody()}
		</DetailSection>
	)
}

export { SocialSection }
