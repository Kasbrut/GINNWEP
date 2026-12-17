import { Button } from '@repo/ui/button'
import { Progress } from '@repo/ui/progress'
import { Spinner } from '@repo/ui/spinner'
import { X } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import type { ComposerAttachment } from '@/modules/chat/components/message-composer/uploads'

export function MessageComposerMediaPreview(props: {
	isPending: boolean
	media: ComposerAttachment[]
	onRemove: (ids: string[]) => void
}) {
	const translation = useTranslation()

	return (
		<div className='flex flex-col gap-2 px-2 pb-2'>
			<div className='flex gap-2 overflow-x-auto pt-3 pr-3'>
				{props.media.map((attachment) => (
					<div className='relative shrink-0' key={attachment.id}>
						<div className='relative size-16 overflow-hidden rounded-md border border-border bg-muted'>
							{attachment.kind === 'image' && (
								<img
									alt=''
									className='absolute inset-0 size-full object-contain'
									height={320}
									src={attachment.upload.url}
									width={480}
								/>
							)}
							{attachment.kind === 'video' && (
								<video
									className='absolute inset-0 size-full bg-muted object-contain'
									muted
									preload='metadata'
									src={attachment.upload.url}
								>
									<track kind='captions' />
								</video>
							)}
							{attachment.upload.status === 'uploading' && (
								<div className='absolute inset-x-0 bottom-0 bg-background/80 p-0.5'>
									<Progress
										value={attachment.upload.progress}
									/>
								</div>
							)}
							{attachment.send.status === 'sending' && (
								<div className='absolute inset-0 flex items-center justify-center bg-background/80'>
									<Spinner />
								</div>
							)}
						</div>
						<Button
							aria-label={translation.t(
								'chat:composer.remove_media_named',
								{ name: attachment.upload.name }
							)}
							className='absolute -top-1.5 -right-1.5 size-5 rounded-full bg-foreground text-background shadow-md hover:bg-foreground/90'
							disabled={props.isPending}
							onClick={() => props.onRemove([attachment.id])}
							size='icon-xs'
							type='button'
							variant='secondary'
						>
							<X />
						</Button>
					</div>
				))}
			</div>
		</div>
	)
}
