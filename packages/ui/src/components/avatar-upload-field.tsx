import { useTranslation } from '@repo/i18n'
import { ImagePlus, Trash2 } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { UserAvatar } from '#components/user-avatar'
import { type PresignFn, useUpload } from '#hooks/use-upload'
import { cn } from '#lib/utils'
import { Button } from '#ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger
} from '#ui/dropdown-menu'
import { Spinner } from '#ui/spinner'

export function AvatarUploadField(props: {
	className?: string
	disabled?: boolean
	fallbackName: string
	imageUrl?: string | null
	onRemove: () => void
	onUploadingChange?: (uploading: boolean) => void
	onUploaded: (assetId: string) => void
	presign: PresignFn
	renderAvatar?: (avatar: React.ReactElement) => React.ReactNode
}) {
	const { t } = useTranslation()
	const inputRef = useRef<HTMLInputElement>(null)
	// `imageUrl` at pick time; a later change means the server accepted the
	// upload and the local preview can be released.
	const pickedImageUrlRef = useRef(props.imageUrl)
	const { files, upload, remove } = useUpload({
		presign: props.presign,
		onComplete: ({ successful, failed }) => {
			for (const file of successful) {
				props.onUploaded(file.backendId)
			}

			for (const file of failed) {
				toast.error(t('shared:avatar.upload_error'))
				remove(file.id)
			}
		}
	})
	// `handleFilePick` removes the previous file before adding, so at most one
	// upload exists and it can be derived instead of mirrored in state.
	const [activeUploadId, activeUpload] = Object.entries(files)[0] ?? []
	const isUploading = activeUpload?.status === 'uploading'
	const avatarUrl = activeUpload?.url ?? props.imageUrl

	useEffect(() => {
		props.onUploadingChange?.(isUploading)
	}, [isUploading, props.onUploadingChange])

	useEffect(() => {
		if (
			activeUploadId &&
			activeUpload?.status === 'done' &&
			props.imageUrl !== pickedImageUrlRef.current
		) {
			remove(activeUploadId)
		}
	}, [activeUpload, activeUploadId, props.imageUrl, remove])

	function handleFilePick(event: React.ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0]
		event.target.value = ''

		if (!file) {
			return
		}

		if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
			toast.error(t('shared:avatar.invalid_type'))
			return
		}

		if (file.size > 5 * 1024 * 1024) {
			toast.error(t('shared:avatar.too_large'))
			return
		}

		// Remove first: Uppy rejects re-adding a file it already holds, and a
		// re-pick of the same avatar must restart the upload.
		if (activeUploadId) {
			remove(activeUploadId)
		}
		pickedImageUrlRef.current = props.imageUrl
		upload(file)
	}

	const avatar = (
		<UserAvatar
			className={cn('size-20 text-xl', props.className)}
			image={avatarUrl ? { url: avatarUrl } : null}
			name={props.fallbackName}
		/>
	)

	return (
		<div className='relative'>
			{props.renderAvatar?.(avatar) ?? avatar}
			{isUploading && (
				<div className='absolute inset-0 flex items-center justify-center rounded-full bg-background/80'>
					<Spinner />
				</div>
			)}
			{avatarUrl ? (
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<Button
								aria-label={t('shared:avatar.change_photo')}
								className='absolute -right-1 -bottom-1 rounded-full shadow-sm'
								disabled={props.disabled || isUploading}
								size='icon-sm'
								type='button'
								variant='secondary'
							>
								<ImagePlus />
							</Button>
						}
					/>
					<DropdownMenuContent align='start'>
						<DropdownMenuItem
							onClick={() => inputRef.current?.click()}
						>
							<ImagePlus />
							{t('shared:avatar.change_photo')}
						</DropdownMenuItem>
						<DropdownMenuItem
							onClick={() => {
								if (activeUploadId) {
									remove(activeUploadId)
								}
								props.onRemove()
							}}
							variant='destructive'
						>
							<Trash2 />
							{t('shared:avatar.remove_photo')}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			) : (
				<Button
					aria-label={t('shared:avatar.add_photo')}
					className='absolute -right-1 -bottom-1 rounded-full shadow-sm'
					disabled={props.disabled || isUploading}
					onClick={() => inputRef.current?.click()}
					size='icon-sm'
					type='button'
					variant='secondary'
				>
					<ImagePlus />
				</Button>
			)}
			<input
				accept='image/jpeg,image/png,image/webp'
				className='hidden'
				onChange={handleFilePick}
				ref={inputRef}
				type='file'
			/>
		</div>
	)
}
