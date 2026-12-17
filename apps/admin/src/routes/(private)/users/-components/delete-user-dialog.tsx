import { zodResolver } from '@hookform/resolvers/zod'
import {
	type AdminDeleteUserData,
	type AdminUserListItem,
	adminDeleteUser
} from '@repo/sdk/gen'
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle
} from '@repo/ui/alert-dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@repo/ui/field'
import { Input } from '@repo/ui/input'
import { Spinner } from '@repo/ui/spinner'
import { Textarea } from '@repo/ui/textarea'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import i18n, { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'

// Known limitation: validation messages are resolved at module-load and
// therefore frozen to the initial language (same trade-off as the admins
// form schemas).
const DeleteUserFormSchema = z.object({
	reason: z
		.string()
		.trim()
		.min(1, i18n.t('admin-users:delete_user.validation.reason_required'))
		.max(500, i18n.t('admin-users:delete_user.validation.reason_too_long')),
	requestReference: z
		.string()
		.trim()
		.max(
			200,
			i18n.t('admin-users:delete_user.validation.reference_too_long')
		)
})
type DeleteUserFormSchema = z.infer<typeof DeleteUserFormSchema>

function DeleteUserDialog(props: {
	user: AdminUserListItem
	open: boolean
	onOpenChange: (open: boolean) => void
}) {
	return (
		<AlertDialog onOpenChange={props.onOpenChange} open={props.open}>
			<AlertDialogContent>
				<DeleteUserDialogContent
					onSuccess={() => props.onOpenChange(false)}
					user={props.user}
				/>
			</AlertDialogContent>
		</AlertDialog>
	)
}

function DeleteUserDialogContent(props: {
	user: AdminUserListItem
	onSuccess: () => void
}) {
	const t = useTranslation().t
	const queryClient = useQueryClient()
	const form = useForm<DeleteUserFormSchema>({
		resolver: zodResolver(DeleteUserFormSchema),
		defaultValues: {
			reason: '',
			requestReference: ''
		}
	})

	const deleteUser = useMutation({
		mutationFn: (body: AdminDeleteUserData['body']) =>
			adminDeleteUser({ body }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.users.all()
			})
			toast.success(t('admin-users:delete_user.success'))
			props.onSuccess()
		},
		onError: (error) => {
			toast.error(formatError(error))
		}
	})

	return (
		<>
			<AlertDialogHeader>
				<AlertDialogTitle>
					{t('admin-users:delete_user.title')}
				</AlertDialogTitle>
				<AlertDialogDescription>
					{t('admin-users:delete_user.description', {
						email: props.user.email
					})}
				</AlertDialogDescription>
			</AlertDialogHeader>
			<form
				id='delete-user-form'
				onSubmit={form.handleSubmit((data) => {
					deleteUser.mutate({
						data: {
							userId: props.user.id,
							reason: data.reason,
							requestReference: data.requestReference || undefined
						}
					})
				})}
			>
				<FieldGroup>
					<Controller
						control={form.control}
						name='reason'
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor={field.name}>
									{t('admin-users:delete_user.reason')}
								</FieldLabel>
								<Textarea
									aria-invalid={fieldState.invalid}
									className='max-h-40'
									disabled={deleteUser.isPending}
									id={field.name}
									name={field.name}
									onBlur={field.onBlur}
									onChange={field.onChange}
									placeholder={t(
										'admin-users:delete_user.reason_placeholder'
									)}
									ref={field.ref}
									value={field.value}
								/>
								{fieldState.invalid && (
									<FieldError errors={[fieldState.error]} />
								)}
							</Field>
						)}
					/>
					<Controller
						control={form.control}
						name='requestReference'
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor={field.name}>
									{t(
										'admin-users:delete_user.request_reference'
									)}
								</FieldLabel>
								<Input
									{...field}
									aria-invalid={fieldState.invalid}
									disabled={deleteUser.isPending}
									id={field.name}
									placeholder={t(
										'admin-users:delete_user.request_reference_placeholder'
									)}
								/>
								{fieldState.invalid && (
									<FieldError errors={[fieldState.error]} />
								)}
							</Field>
						)}
					/>
				</FieldGroup>
			</form>
			<AlertDialogFooter>
				<AlertDialogCancel disabled={deleteUser.isPending}>
					{t('admin-users:delete_user.cancel')}
				</AlertDialogCancel>
				<AlertDialogAction
					disabled={deleteUser.isPending}
					form='delete-user-form'
					type='submit'
					variant='destructive'
				>
					{t('admin-users:delete_user.confirm')}
					{deleteUser.isPending && <Spinner />}
				</AlertDialogAction>
			</AlertDialogFooter>
		</>
	)
}

export { DeleteUserDialog }
