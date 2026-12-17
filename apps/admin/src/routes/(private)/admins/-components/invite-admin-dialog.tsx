import { zodResolver } from '@hookform/resolvers/zod'
import {
	type BackofficeAuthCreateAdminData,
	backofficeAuthCreateAdmin
} from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger
} from '@repo/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@repo/ui/field'
import { Input } from '@repo/ui/input'
import { Spinner } from '@repo/ui/spinner'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'
import { AbilitiesField } from '@/routes/(private)/admins/-components/abilities-field'
import {
	type InviteAdminFormSchema,
	InviteAdminFormSchema as inviteAdminFormSchema
} from '@/routes/(private)/admins/-lib/form-schemas'

function InviteAdminDialog() {
	const { t } = useTranslation()
	const [open, setOpen] = useState(false)

	return (
		<Dialog onOpenChange={setOpen} open={open}>
			<DialogTrigger render={<Button size='sm' />}>
				<UserPlus />
				{t('admin-admins:invite.button')}
			</DialogTrigger>
			<DialogContent>
				<InviteAdminDialogContent onSuccess={() => setOpen(false)} />
			</DialogContent>
		</Dialog>
	)
}

function InviteAdminDialogContent({ onSuccess }: { onSuccess: () => void }) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()

	const form = useForm<InviteAdminFormSchema>({
		resolver: zodResolver(inviteAdminFormSchema),
		defaultValues: {
			name: '',
			email: '',
			abilities: []
		}
	})

	const createAdmin = useMutation({
		mutationFn: (body: BackofficeAuthCreateAdminData['body']) =>
			backofficeAuthCreateAdmin({ body }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.admins.all()
			})
			toast.success(t('admin-admins:invite.success'))
			onSuccess()
		},
		onError: (error) => {
			toast.error(formatError(error) || t('admin-admins:invite.error'))
		}
	})

	const onSubmit = (data: InviteAdminFormSchema) => {
		createAdmin.mutate({
			data: {
				name: data.name,
				email: data.email,
				abilities: data.abilities
			}
		})
	}

	return (
		<>
			<DialogHeader>
				<DialogTitle>{t('admin-admins:invite.title')}</DialogTitle>
				<DialogDescription>
					{t('admin-admins:invite.description')}
				</DialogDescription>
			</DialogHeader>

			<form id='invite-admin-form' onSubmit={form.handleSubmit(onSubmit)}>
				<FieldGroup>
					<Controller
						control={form.control}
						name='name'
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor='invite-admin-name'>
									{t('common:name')}
								</FieldLabel>
								<Input
									{...field}
									aria-invalid={fieldState.invalid}
									autoComplete='name'
									id='invite-admin-name'
									placeholder={t(
										'admin-admins:invite.name_placeholder'
									)}
								/>
								{fieldState.invalid && (
									<FieldError errors={[fieldState.error]} />
								)}
							</Field>
						)}
					/>

					<Controller
						control={form.control}
						name='email'
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor='invite-admin-email'>
									{t('common:email')}
								</FieldLabel>
								<Input
									{...field}
									aria-invalid={fieldState.invalid}
									autoComplete='email'
									id='invite-admin-email'
									placeholder={t(
										'admin-admins:invite.email_placeholder'
									)}
									type='email'
								/>
								{fieldState.invalid && (
									<FieldError errors={[fieldState.error]} />
								)}
							</Field>
						)}
					/>

					<Controller
						control={form.control}
						name='abilities'
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor='invite-admin-abilities'>
									{t('admin-admins:invite.abilities')}
								</FieldLabel>
								<AbilitiesField
									id='invite-admin-abilities'
									invalid={fieldState.invalid}
									onChange={field.onChange}
									value={field.value}
								/>
								{fieldState.invalid && (
									<FieldError errors={[fieldState.error]} />
								)}
							</Field>
						)}
					/>
				</FieldGroup>
			</form>

			<DialogFooter>
				<DialogClose render={<Button variant='outline' />}>
					{t('common:cancel')}
				</DialogClose>
				<Button
					disabled={createAdmin.isPending}
					form='invite-admin-form'
					type='submit'
				>
					{t('admin-admins:invite.submit')}
					{createAdmin.isPending && <Spinner />}
				</Button>
			</DialogFooter>
		</>
	)
}

export { InviteAdminDialog }
