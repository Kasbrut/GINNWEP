import {
	type AdminBanUserData,
	type AdminUserListItem,
	adminBanUser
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
import { Button } from '@repo/ui/button'
import { SingleDatePicker } from '@repo/ui/components/date-picker'
import { formatLocaleDate } from '@repo/ui/dates'
import { Field, FieldLabel } from '@repo/ui/field'
import { Spinner } from '@repo/ui/spinner'
import { Textarea } from '@repo/ui/textarea'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { endOfDay } from 'date-fns'
import { CalendarIcon } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'

function BanUserDialog(props: {
	user: AdminUserListItem
	open: boolean
	onOpenChange: (open: boolean) => void
}) {
	return (
		<AlertDialog onOpenChange={props.onOpenChange} open={props.open}>
			<AlertDialogContent>
				<BanUserDialogContent
					onSuccess={() => props.onOpenChange(false)}
					user={props.user}
				/>
			</AlertDialogContent>
		</AlertDialog>
	)
}

function BanUserDialogContent(props: {
	user: AdminUserListItem
	onSuccess: () => void
}) {
	const t = useTranslation().t
	const queryClient = useQueryClient()
	const form = useForm<{ expiresAt?: Date; reason: string }>({
		defaultValues: {
			expiresAt: undefined,
			reason: ''
		}
	})

	const banUser = useMutation({
		mutationFn: (body: AdminBanUserData['body']) => adminBanUser({ body }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.users.all()
			})
			toast.success(t('admin-users:ban_user.success'))
			props.onSuccess()
		},
		onError: (error) => toast.error(formatError(error))
	})

	return (
		<>
			<AlertDialogHeader>
				<AlertDialogTitle>
					{t('admin-users:ban_user.title')}
				</AlertDialogTitle>
				<AlertDialogDescription>
					{t('admin-users:ban_user.description', {
						email: props.user.email
					})}
				</AlertDialogDescription>
			</AlertDialogHeader>
			<form
				className='grid gap-6'
				id='ban-user-form'
				onSubmit={form.handleSubmit((data) => {
					const reason = data.reason.trim()
					banUser.mutate({
						data: {
							userId: props.user.id,
							reason: reason || undefined,
							expiresAt: data.expiresAt
								? endOfDay(data.expiresAt).toISOString()
								: undefined
						}
					})
				})}
			>
				<Controller
					control={form.control}
					name='expiresAt'
					render={({ field }) => (
						<Field>
							<FieldLabel htmlFor={field.name}>
								{t('admin-users:ban_user.expires_at')}
							</FieldLabel>
							<SingleDatePicker
								setValue={field.onChange}
								trigger={
									<Button
										className='w-full justify-start font-normal'
										disabled={banUser.isPending}
										id={field.name}
										type='button'
										variant='outline'
									>
										<CalendarIcon data-icon='inline-start' />
										{field.value
											? formatLocaleDate(field.value)
											: t(
													'admin-users:ban_user.expires_at_placeholder'
												)}
									</Button>
								}
								value={field.value}
							/>
						</Field>
					)}
				/>
				<Controller
					control={form.control}
					name='reason'
					render={({ field }) => (
						<Field>
							<FieldLabel htmlFor={field.name}>
								{t('admin-users:ban_user.reason')}
							</FieldLabel>
							<Textarea
								className='max-h-40'
								disabled={banUser.isPending}
								id={field.name}
								name={field.name}
								onBlur={field.onBlur}
								onChange={field.onChange}
								placeholder={t(
									'admin-users:ban_user.reason_placeholder'
								)}
								ref={field.ref}
								value={field.value}
							/>
						</Field>
					)}
				/>
			</form>
			<AlertDialogFooter>
				<AlertDialogCancel disabled={banUser.isPending}>
					{t('admin-users:ban_user.cancel')}
				</AlertDialogCancel>
				<AlertDialogAction
					disabled={banUser.isPending}
					form='ban-user-form'
					type='submit'
					variant='destructive'
				>
					{t('admin-users:ban_user.confirm')}
					{banUser.isPending && <Spinner />}
				</AlertDialogAction>
			</AlertDialogFooter>
		</>
	)
}

export { BanUserDialog }
