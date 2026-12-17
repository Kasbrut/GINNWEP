import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@repo/ui/button'
import { AvatarUploadField } from '@repo/ui/components/avatar-upload-field'
import { ResponsiveSheetFooter } from '@repo/ui/components/responsive-dialog'
import { Field, FieldError, FieldLabel } from '@repo/ui/field'
import { Input } from '@repo/ui/input'
import { translateValidationIssue } from '@repo/ui/utils'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { useTranslation } from '@/lib/i18n'
import { useCreateConversation } from '@/modules/chat/components/conversation-actions'
import {
	type ContactPick,
	ContactSearchList
} from '@/modules/chat/components/conversation-list/contact-picker'
import { useOpenConversation } from '@/modules/chat/lib/conversation-navigation'
import {
	CREATE_GROUP_MEMBER_LIMIT,
	GROUP_CONVERSATION_DATA,
	presignGroupAvatar
} from '@/modules/chat/lib/conversation-rules'

export function GroupConversationForm(props: { onClose: () => void }) {
	const translation = useTranslation()
	const openConversation = useOpenConversation()
	const [imageAssetId, setImageAssetId] = useState<string | undefined>()
	const [imageUploading, setImageUploading] = useState(false)
	const form = useForm({
		resolver: zodResolver(
			z.object({
				name: z.string().trim().pipe(GROUP_CONVERSATION_DATA.name),
				members: z
					.array(z.custom<ContactPick>())
					.min(1)
					.max(CREATE_GROUP_MEMBER_LIMIT)
			}),
			{
				error: (issue) => {
					if (issue.path?.[0] === 'name') {
						return translateValidationIssue(
							issue,
							{
								too_big: translation.t(
									'chat:group.name_too_long'
								)
							},
							translation.t('chat:group.name_required')
						)
					}
					return translateValidationIssue(
						issue,
						{
							too_big: translation.t(
								'chat:people.members_limit',
								{ count: CREATE_GROUP_MEMBER_LIMIT }
							)
						},
						translation.t('chat:people.members_required')
					)
				}
			}
		),
		defaultValues: { members: [], name: '' }
	})
	const createConversation = useCreateConversation()

	return (
		<form
			className='flex min-h-0 flex-1 flex-col'
			onSubmit={form.handleSubmit((data) => {
				createConversation.mutate(
					{
						type: 'group',
						name: data.name,
						memberEmails: data.members.map(
							(member) => member.email
						),
						image: imageAssetId
					},
					{
						onSuccess: (conversation) => {
							openConversation(conversation.id, { replace: true })
							props.onClose()
						}
					}
				)
			})}
		>
			{/* px-3 to match ContactSearchList's own p-3 gutter below, so the name
			    input and the people search line up at the same width. */}
			<div className='flex shrink-0 flex-col gap-4 px-3 pt-4 pb-0'>
				<div className='flex justify-center py-1'>
					<AvatarUploadField
						disabled={createConversation.isPending}
						fallbackName={
							form.watch('name').trim() ||
							translation.t('chat:group.default_name')
						}
						onRemove={() => setImageAssetId(undefined)}
						onUploaded={setImageAssetId}
						onUploadingChange={setImageUploading}
						presign={presignGroupAvatar}
					/>
				</div>
				<Controller
					control={form.control}
					name='name'
					render={(controller) => (
						<Field
							className='gap-1'
							data-invalid={controller.fieldState.invalid}
						>
							<FieldLabel htmlFor='newGroupName'>
								{translation.t('chat:group.name_label')}
							</FieldLabel>
							<Input
								{...controller.field}
								aria-describedby={
									controller.fieldState.error
										? 'newGroupNameError'
										: undefined
								}
								aria-invalid={controller.fieldState.invalid}
								id='newGroupName'
								placeholder={translation.t(
									'chat:group.name_placeholder'
								)}
							/>
							{controller.fieldState.error && (
								<FieldError
									errors={[controller.fieldState.error]}
									id='newGroupNameError'
								/>
							)}
						</Field>
					)}
				/>
			</div>
			<Controller
				control={form.control}
				name='members'
				render={(controller) => (
					<Field
						className='min-h-0 flex-1 gap-1'
						data-invalid={controller.fieldState.invalid}
					>
						<ContactSearchList
							maxSelected={CREATE_GROUP_MEMBER_LIMIT}
							mode='multi'
							onValueChange={controller.field.onChange}
							searchInputRef={controller.field.ref}
							value={controller.field.value}
						/>
						{controller.fieldState.error && (
							<FieldError
								className='px-4'
								errors={[controller.fieldState.error]}
							/>
						)}
					</Field>
				)}
			/>
			<ResponsiveSheetFooter className='border-t'>
				<Button
					className='w-full'
					disabled={createConversation.isPending || imageUploading}
					type='submit'
				>
					{translation.t('chat:group.create_submit')}
				</Button>
			</ResponsiveSheetFooter>
		</form>
	)
}
