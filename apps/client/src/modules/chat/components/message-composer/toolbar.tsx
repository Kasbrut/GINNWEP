import { Button } from '@repo/ui/button'
import { Mic, Plus } from 'lucide-react'
import { useRef } from 'react'
import { useTranslation } from '@/lib/i18n'
import { MessageComposerSendButton } from '@/modules/chat/components/message-composer/send'
import { CHAT_ATTACHMENT_ACCEPT } from '@/modules/chat/components/message-composer/uploads'

export function MessageComposerToolbar(props: {
	addFiles: (files: FileList | null) => void
	canStartAudio: boolean
	canSubmit: boolean
	editing: boolean
	isPending: boolean
	startRecording: () => void
}) {
	const translation = useTranslation()
	const fileInputRef = useRef<HTMLInputElement>(null)

	return (
		<div className='flex items-center gap-1 px-2 py-1.5'>
			{!props.editing && (
				<>
					<Button
						aria-label={translation.t('chat:composer.attach_media')}
						disabled={props.isPending}
						onClick={() => fileInputRef.current?.click()}
						size='icon-sm'
						type='button'
						variant='ghost'
					>
						<Plus />
					</Button>
					<Button
						aria-label={translation.t('chat:composer.record_audio')}
						disabled={!props.canStartAudio}
						onClick={props.startRecording}
						size='icon-sm'
						type='button'
						variant='ghost'
					>
						<Mic />
					</Button>
				</>
			)}
			<MessageComposerSendButton
				canSubmit={props.canSubmit}
				editing={props.editing}
				isPending={props.isPending}
			/>
			<input
				accept={CHAT_ATTACHMENT_ACCEPT}
				className='hidden'
				multiple
				onChange={(event) => {
					props.addFiles(event.target.files)
					event.target.value = ''
				}}
				ref={fileInputRef}
				type='file'
			/>
		</div>
	)
}
