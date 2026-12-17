import { Avatar, AvatarFallback, AvatarImage } from '@repo/ui/avatar'
import { Skeleton } from '@repo/ui/skeleton'
import { getInitials } from '@repo/ui/utils'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from '@/lib/i18n'
import { userDetailQueryOptions } from '@/routes/(private)/users/-query/query-options'

function UserIdentityHeader({ userId }: { userId: string }) {
	const { t } = useTranslation()
	const { data: user, isPending } = useQuery(userDetailQueryOptions(userId))

	if (isPending) {
		return (
			<div className='flex items-center gap-4 px-6 py-4'>
				<Skeleton className='size-10 rounded-full' />
				<Skeleton className='h-7 w-48' />
			</div>
		)
	}

	return (
		<div className='flex items-center gap-4 px-6 py-4'>
			<Avatar size='lg'>
				{user?.image?.url ? (
					<AvatarImage alt={user.name} src={user.image.url} />
				) : null}
				<AvatarFallback>
					{user ? getInitials(user.name) : '?'}
				</AvatarFallback>
			</Avatar>
			<h1 className='truncate font-semibold text-2xl tracking-tight'>
				{user?.name ?? t('admin-users:detail.unknown_user')}
			</h1>
		</div>
	)
}

export { UserIdentityHeader }
