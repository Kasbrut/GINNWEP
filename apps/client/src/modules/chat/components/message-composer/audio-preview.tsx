import { Button } from '@repo/ui/button'
import { Trash2 } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { AudioPlayer } from '@/modules/chat/components/audio-player'
import { MessageComposerSendButton } from '@/modules/chat/components/message-composer/send'
import type { ComposerAttachment } from '@/modules/chat/components/message-composer/uploads'

export function MessageComposerAudioPreview(props: {
	attachment: Extract<ComposerAttachment, { kind: 'audio' }>
	canSubmit: boolean
	isPending: boolean
	onRemove: () => void
}) {
	const translation = useTranslation()

	return (
		<>
			<div className='flex flex-col gap-2'>
				<AudioPlayer
					durationMs={
						props.attachment.probe.status === 'ready'
							? props.attachment.probe.durationMs
							: 0
					}
					src={props.attachment.upload.url}
					tone='neutral'
					waveform={
						props.attachment.probe.status === 'ready'
							? props.attachment.probe.waveform
							: []
					}
				/>
			</div>
			<div className='flex items-center gap-1 px-2 py-1.5'>
				<Button
					aria-label={translation.t('chat:composer.remove_media')}
					disabled={props.isPending}
					onClick={props.onRemove}
					size='icon-sm'
					type='button'
					variant='ghost'
				>
					<Trash2 className='text-destructive' />
				</Button>
				<MessageComposerSendButton
					canSubmit={props.canSubmit}
					editing={false}
					isPending={props.isPending}
				/>
			</div>
		</>
	)
}
