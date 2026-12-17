import { zodResolver } from '@hookform/resolvers/zod'
import {
	type BackofficeAdmin,
	type BackofficeAuthUpdateAdminAbilitiesData,
	backofficeAuthUpdateAdminAbilities
} from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from '@repo/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@repo/ui/field'
import { Spinner } from '@repo/ui/spinner'
import { formatError } from '@repo/ui/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'
import { AbilitiesField } from '@/routes/(private)/admins/-components/abilities-field'
import {
	type EditAbilitiesFormSchema,
	EditAbilitiesFormSchema as editAbilitiesFormSchema
} from '@/routes/(private)/admins/-lib/form-schemas'

interface EditAbilitiesDialogProps {
	admin: BackofficeAdmin
	open: boolean
	onOpenChange: (open: boolean) => void
}

function EditAbilitiesDialog({
	admin,
	open,
	onOpenChange
}: EditAbilitiesDialogProps) {
	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent>
				<EditAbilitiesDialogContent
					admin={admin}
					onClose={() => onOpenChange(false)}
				/>
			</DialogContent>
		</Dialog>
	)
}

function EditAbilitiesDialogContent({
	admin,
	onClose
}: {
	admin: BackofficeAdmin
	onClose: () => void
}) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()

	const currentAbilities = admin.abilities ?? []

	const form = useForm<EditAbilitiesFormSchema>({
		resolver: zodResolver(editAbilitiesFormSchema),
		defaultValues: {
			abilities: currentAbilities
		}
	})

	const updateAbilities = useMutation({
		mutationFn: (body: BackofficeAuthUpdateAdminAbilitiesData['body']) =>
			backofficeAuthUpdateAdminAbilities({ body }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.admins.all()
			})
			toast.success(t('admin-admins:edit_abilities.success'))
			onClose()
		},
		onError: (error) => {
			toast.error(formatError(error))
		}
	})

	const onSubmit = (data: EditAbilitiesFormSchema) => {
		updateAbilities.mutate({
			data: { id: admin.id, abilities: data.abilities }
		})
	}

	const selected = form.watch('abilities')
	const changed =
		selected.length !== currentAbilities.length ||
		selected.some((ability) => !currentAbilities.includes(ability))
	const canSubmit = selected.length > 0 && changed

	return (
		<>
			<DialogHeader>
				<DialogTitle>
					{t('admin-admins:edit_abilities.title')}
				</DialogTitle>
				<DialogDescription>
					{t('admin-admins:edit_abilities.description', {
						email: admin.email
					})}
				</DialogDescription>
			</DialogHeader>

			<form
				id='edit-abilities-form'
				onSubmit={form.handleSubmit(onSubmit)}
			>
				<FieldGroup>
					<Controller
						control={form.control}
						name='abilities'
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor='edit-abilities-abilities'>
									{t('admin-admins:invite.abilities')}
								</FieldLabel>
								<AbilitiesField
									id='edit-abilities-abilities'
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
					disabled={updateAbilities.isPending || !canSubmit}
					form='edit-abilities-form'
					type='submit'
				>
					{t('admin-admins:edit_abilities.submit')}
					{updateAbilities.isPending && <Spinner />}
				</Button>
			</DialogFooter>
		</>
	)
}

export { EditAbilitiesDialog }
