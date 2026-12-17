import { Button } from '@repo/ui/button'
import type { FileUploadState } from '@repo/ui/hooks/use-upload'
import { Progress } from '@repo/ui/progress'
import { ImageOff, RefreshCcw, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from '@/lib/i18n'

export function ChatbotAttachmentStrip(props: {
	attachments: { id: string; upload: FileUploadState }[]
	disabled: boolean
	onRemoveAttachment: (id: string) => void
	onRetryAttachment: (id: string) => void
}) {
	const translation = useTranslation()

	if (props.attachments.length === 0) {
		return null
	}

	return (
		<div className='flex flex-col gap-2 px-2 pb-2'>
			<div className='flex gap-2 overflow-x-auto pt-3 pr-3'>
				{props.attachments.map((attachment) => (
					<Thumbnail
						key={attachment.id}
						onRemove={() => props.onRemoveAttachment(attachment.id)}
						removeDisabled={props.disabled}
						removeLabel={translation.t(
							'chatbot:composer.remove_image'
						)}
					>
						{attachment.upload.status === 'error' ? (
							<FallbackIcon />
						) : (
							<img
								alt=''
								className='absolute inset-0 size-full object-contain'
								height={320}
								src={attachment.upload.url}
								width={480}
							/>
						)}
						{attachment.upload.status === 'uploading' && (
							<div className='absolute inset-x-0 bottom-0 bg-background/80 p-0.5'>
								<Progress value={attachment.upload.progress} />
							</div>
						)}
						{attachment.upload.status === 'error' && (
							<div className='absolute inset-0 flex items-center justify-center bg-background/80'>
								<Button
									aria-label={translation.t(
										'chatbot:composer.retry_upload'
									)}
									className='size-7 rounded-full'
									disabled={props.disabled}
									onClick={() =>
										props.onRetryAttachment(attachment.id)
									}
									size='icon-xs'
									type='button'
									variant='secondary'
								>
									<RefreshCcw />
								</Button>
							</div>
						)}
					</Thumbnail>
				))}
			</div>
		</div>
	)
}

function Thumbnail(props: {
	children: ReactNode
	onRemove: () => void
	removeDisabled: boolean
	removeLabel: string
}) {
	return (
		<div className='relative shrink-0'>
			<div className='relative size-16 overflow-hidden rounded-md border border-border bg-muted'>
				{props.children}
			</div>
			<Button
				aria-label={props.removeLabel}
				className='absolute -top-1.5 -right-1.5 size-5 rounded-full bg-foreground text-background shadow-md hover:bg-foreground/90'
				disabled={props.removeDisabled}
				onClick={props.onRemove}
				size='icon-xs'
				type='button'
				variant='secondary'
			>
				<X />
			</Button>
		</div>
	)
}

function FallbackIcon() {
	return (
		<div className='flex size-full items-center justify-center text-muted-foreground'>
			<ImageOff className='size-5' />
		</div>
	)
}
