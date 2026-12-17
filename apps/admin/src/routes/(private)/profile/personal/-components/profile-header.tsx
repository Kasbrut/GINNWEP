import {
	backofficeAuthCreateAssets,
	backofficeAuthUpdateMe
} from '@repo/sdk/gen'
import { AvatarUploadField } from '@repo/ui/components/avatar-upload-field'
import type { PresignFn } from '@repo/ui/hooks/use-upload'
import { formatError } from '@repo/ui/utils'
import {
	useMutation,
	useQueryClient,
	useSuspenseQuery
} from '@tanstack/react-query'
import { toast } from 'sonner'
import { makeQueryKeys } from '@/query/query-keys'
import { meQueryOptions } from '@/query/query-options'

const presignAdminAvatar: PresignFn = async (file) => {
	const response = await backofficeAuthCreateAssets({
		body: {
			data: {
				fileName: file.name,
				mimeType: file.type,
				sizeInBytes: file.size,
				scope: 'admin_avatar'
			}
		}
	})
	const data = response.data
	return { upload: data.upload, backendId: data.id }
}

function ProfileHeader() {
	const queryClient = useQueryClient()
	const { data: me } = useSuspenseQuery(meQueryOptions())

	const name = me.name ?? ''
	const email = me.email ?? ''
	const image = me.image

	const updateAvatar = useMutation({
		mutationFn: (nextImage: string | null) =>
			backofficeAuthUpdateMe({
				body: { data: { image: nextImage } }
			}),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.admins.me()
			})
		},
		onError: (error) => {
			toast.error(formatError(error))
		}
	})

	return (
		<div className='flex items-center gap-4'>
			<AvatarUploadField
				className='size-16 text-lg'
				disabled={updateAvatar.isPending}
				fallbackName={name || email}
				imageUrl={image?.url}
				onRemove={() => updateAvatar.mutate(null)}
				onUploaded={(assetId) => updateAvatar.mutate(assetId)}
				presign={presignAdminAvatar}
			/>
			<div className='flex min-w-0 flex-col gap-0.5'>
				<h2 className='truncate font-semibold text-lg tracking-tight'>
					{name}
				</h2>
				<p className='truncate text-muted-foreground text-sm'>
					{email}
				</p>
			</div>
		</div>
	)
}

export { ProfileHeader }
