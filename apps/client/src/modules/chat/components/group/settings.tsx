import { zodResolver } from '@hookform/resolvers/zod'
import {
	type ChatUpdateConversationData,
	chatUpdateConversation
} from '@repo/sdk/gen'
import { zChatUpdateConversationData } from '@repo/sdk/zod'
import { Button } from '@repo/ui/button'
import { AvatarUploadField } from '@repo/ui/components/avatar-upload-field'
import { Field, FieldError, FieldLabel } from '@repo/ui/field'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput
} from '@repo/ui/input-group'
import { Check, Pencil, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { useTranslation } from '@/lib/i18n'
import {
	ChatImageViewer,
	useConversationImageFreshUrl
} from '@/modules/chat/components/image-viewer'
import { useConversationWriteMutation } from '@/modules/chat/lib/cache'
import { useSelectedConversation } from '@/modules/chat/lib/conversation-navigation'
import { presignGroupAvatar } from '@/modules/chat/lib/conversation-rules'
import { getConversationDisplay } from '@/modules/chat/lib/labels'

export function GroupNameSettings() {
	const translation = useTranslation()
	const conversation = useSelectedConversation().conversation
	const display = getConversationDisplay(conversation)
	const [isEditingName, setIsEditingName] = useState(false)
	const nameTriggerRef = useRef<HTMLButtonElement>(null)
	const restoreNameTriggerFocusRef = useRef(false)
	const nameForm = useForm({
		resolver: zodResolver(
			z.object({
				name: z
					.string()
					.trim()
					.pipe(
						zChatUpdateConversationData.shape.body.shape.data.shape.name.unwrap()
					)
			}),
			{
				error: (issue) =>
					issue.code === 'too_big'
						? translation.t('chat:group.name_too_long')
						: translation.t('chat:group.name_required')
			}
		),
		defaultValues: { name: conversation.name ?? '' }
	})
	const updateConversation = useUpdateConversation(conversation.id)

	function cancelNameEdit() {
		nameForm.reset({ name: conversation.name ?? '' })
		restoreNameTriggerFocusRef.current = true
		setIsEditingName(false)
	}

	useEffect(() => {
		if (!(restoreNameTriggerFocusRef.current && !isEditingName)) {
			return
		}
		restoreNameTriggerFocusRef.current = false
		nameTriggerRef.current?.focus()
	}, [isEditingName])

	if (!isEditingName) {
		return (
			<Button
				aria-label={translation.t('chat:group.name_label')}
				className='flex h-auto min-w-0 max-w-full items-center gap-2 px-2 py-1'
				onClick={() => setIsEditingName(true)}
				ref={nameTriggerRef}
				type='button'
				variant='ghost'
			>
				<span className='truncate font-semibold text-base'>
					{display.name}
				</span>
				<Pencil className='size-3.5 shrink-0 text-muted-foreground' />
			</Button>
		)
	}

	return (
		<form
			className='w-full max-w-xs'
			onSubmit={nameForm.handleSubmit((data) => {
				const name = data.name
				if (name === conversation.name) {
					cancelNameEdit()
					return
				}
				updateConversation.mutate(
					{ name },
					{
						onSuccess: () => {
							restoreNameTriggerFocusRef.current = true
							setIsEditingName(false)
						}
					}
				)
			})}
		>
			<Controller
				control={nameForm.control}
				name='name'
				render={(controller) => (
					<Field
						className='gap-1'
						data-invalid={controller.fieldState.invalid}
					>
						<FieldLabel className='sr-only' htmlFor='groupName'>
							{translation.t('chat:group.name_label')}
						</FieldLabel>
						<InputGroup>
							<InputGroupInput
								{...controller.field}
								aria-describedby={
									controller.fieldState.error
										? 'groupNameError'
										: undefined
								}
								aria-invalid={controller.fieldState.invalid}
								autoFocus
								disabled={updateConversation.isPending}
								id='groupName'
								onKeyDown={(event) => {
									if (event.key === 'Escape') {
										event.preventDefault()
										cancelNameEdit()
									}
								}}
								placeholder={translation.t(
									'chat:group.name_placeholder'
								)}
							/>
							<InputGroupAddon align='inline-end'>
								<InputGroupButton
									aria-label={translation.t('common:cancel')}
									disabled={updateConversation.isPending}
									onClick={cancelNameEdit}
									size='icon-xs'
									type='button'
								>
									<X />
								</InputGroupButton>
								<InputGroupButton
									aria-label={translation.t(
										'chat:group.save_name'
									)}
									disabled={updateConversation.isPending}
									size='icon-xs'
									type='submit'
									variant='default'
								>
									<Check />
								</InputGroupButton>
							</InputGroupAddon>
						</InputGroup>
						{controller.fieldState.error && (
							<FieldError
								errors={[controller.fieldState.error]}
								id='groupNameError'
							/>
						)}
					</Field>
				)}
			/>
		</form>
	)
}

export function GroupAvatarSettings() {
	const translation = useTranslation()
	const conversation = useSelectedConversation().conversation
	const getFreshUrl = useConversationImageFreshUrl(conversation.id)
	const display = getConversationDisplay(conversation)
	const updateConversation = useUpdateConversation(conversation.id)
	const [uploading, setUploading] = useState(false)
	const image = conversation.image

	return (
		<AvatarUploadField
			disabled={updateConversation.isPending || uploading}
			fallbackName={display.name}
			imageUrl={image?.variants?.thumbnail ?? image?.url}
			onRemove={() =>
				updateConversation.mutate({
					image: null
				})
			}
			onUploaded={(assetId) => {
				updateConversation.mutate({ image: assetId })
			}}
			onUploadingChange={setUploading}
			presign={presignGroupAvatar}
			renderAvatar={
				image
					? (avatar) => (
							<ChatImageViewer
								getFreshUrl={getFreshUrl}
								image={image}
								title={display.name}
								trigger={
									<button
										aria-label={translation.t(
											'chat:viewer.view_image',
											{ name: display.name }
										)}
										className='block rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
										type='button'
									>
										{avatar}
									</button>
								}
							/>
						)
					: undefined
			}
		/>
	)
}

function useUpdateConversation(conversationId: string) {
	return useConversationWriteMutation(
		(input: Omit<ChatUpdateConversationData['body']['data'], 'id'>) =>
			chatUpdateConversation({
				body: { data: { id: conversationId, ...input } }
			})
	)
}
