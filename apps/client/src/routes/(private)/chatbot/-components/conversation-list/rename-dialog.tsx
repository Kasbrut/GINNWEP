import { zodResolver } from '@hookform/resolvers/zod'
import type { ChatbotConversation } from '@repo/sdk/gen'
import { zChatbotUpdateConversationData } from '@repo/sdk/zod'
import { Button } from '@repo/ui/button'
import {
	ResponsiveDialog,
	ResponsiveDialogContent,
	ResponsiveDialogFooter,
	ResponsiveDialogHeader,
	ResponsiveDialogTitle
} from '@repo/ui/components/responsive-dialog'
import { Field, FieldError, FieldLabel } from '@repo/ui/field'
import { Input } from '@repo/ui/input'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { useTranslation } from '@/lib/i18n'
import { useRenameConversation } from '@/routes/(private)/chatbot/-components/conversation-list/mutations'

export function ConversationRenameDialog(props: {
	conversation: ChatbotConversation
	onClose: () => void
	open: boolean
}) {
	return (
		<ResponsiveDialog
			onOpenChange={(open) => {
				if (!open) {
					props.onClose()
				}
			}}
			open={props.open}
		>
			{/* Opened from the row's context menu, not a trigger: returning focus to the row on close leaves a stuck focus-visible ring on it, so skip focus restoration. */}
			<ResponsiveDialogContent className='sm:max-w-md' finalFocus={false}>
				{props.open && (
					<RenameForm
						conversation={props.conversation}
						onClose={props.onClose}
					/>
				)}
			</ResponsiveDialogContent>
		</ResponsiveDialog>
	)
}

function RenameForm(props: {
	conversation: ChatbotConversation
	onClose: () => void
}) {
	const translation = useTranslation()
	const renameConversation = useRenameConversation()
	const form = useForm({
		resolver: zodResolver(
			z.object({
				title: z
					.string()
					.trim()
					.pipe(
						zChatbotUpdateConversationData.shape.body.shape.data
							.shape.title
					)
			}),
			{
				error: (issue) =>
					issue.code === 'too_big'
						? translation.t('chatbot:list.rename_too_long')
						: translation.t('chatbot:list.rename_required')
			}
		),
		defaultValues: { title: props.conversation.title ?? '' }
	})

	return (
		<form
			onSubmit={form.handleSubmit((data) => {
				if (data.title === props.conversation.title) {
					props.onClose()
					return
				}
				renameConversation.mutate(
					{ id: props.conversation.id, title: data.title },
					{ onSuccess: props.onClose }
				)
			})}
		>
			<ResponsiveDialogHeader>
				<ResponsiveDialogTitle>
					{translation.t('chatbot:list.rename_title')}
				</ResponsiveDialogTitle>
			</ResponsiveDialogHeader>
			<Controller
				control={form.control}
				name='title'
				render={(controller) => (
					<Field
						className='gap-1 py-4'
						data-invalid={controller.fieldState.invalid}
					>
						<FieldLabel
							className='sr-only'
							htmlFor='chatbotRenameTitle'
						>
							{translation.t('chatbot:list.rename_label')}
						</FieldLabel>
						<Input
							{...controller.field}
							aria-invalid={controller.fieldState.invalid}
							autoFocus
							disabled={renameConversation.isPending}
							id='chatbotRenameTitle'
						/>
						{controller.fieldState.error && (
							<FieldError
								errors={[controller.fieldState.error]}
							/>
						)}
					</Field>
				)}
			/>
			<ResponsiveDialogFooter>
				<Button
					disabled={renameConversation.isPending}
					onClick={props.onClose}
					type='button'
					variant='outline'
				>
					{translation.t('chatbot:list.rename_cancel')}
				</Button>
				<Button disabled={renameConversation.isPending} type='submit'>
					{translation.t('chatbot:list.rename_save')}
				</Button>
			</ResponsiveDialogFooter>
		</form>
	)
}
