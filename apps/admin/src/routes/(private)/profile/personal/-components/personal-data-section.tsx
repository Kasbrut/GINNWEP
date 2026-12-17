import { zodResolver } from '@hookform/resolvers/zod'
import { backofficeAuthUpdateMe } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import { DetailField } from '@repo/ui/components/detail-field'
import { DetailFields } from '@repo/ui/components/detail-fields'
import { DetailSection } from '@repo/ui/components/detail-section'
import { Field, FieldError, FieldGroup, FieldLabel } from '@repo/ui/field'
import { Input } from '@repo/ui/input'
import { Spinner } from '@repo/ui/spinner'
import { formatError } from '@repo/ui/utils'
import {
	useMutation,
	useQueryClient,
	useSuspenseQuery
} from '@tanstack/react-query'
import { IdCard } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import i18n, { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'
import { meQueryOptions } from '@/query/query-options'
import { EditButton } from '../../-components/edit-button'

const makeNameSchema = () =>
	z.object({
		name: z
			.string()
			.trim()
			.min(1, i18n.t('profile:account.personal_data.name_required'))
			.max(100, i18n.t('profile:account.personal_data.name_max'))
	})
type NameSchema = z.infer<ReturnType<typeof makeNameSchema>>

function PersonalDataSection() {
	const { t } = useTranslation()
	const [isEditing, setIsEditing] = useState(false)
	const { data: me } = useSuspenseQuery(meQueryOptions())
	const name = me.name ?? ''

	return (
		<DetailSection
			action={
				isEditing ? null : (
					<EditButton onClick={() => setIsEditing(true)} />
				)
			}
			icon={IdCard}
			title={t('profile:account.personal_data.title')}
		>
			{isEditing ? (
				<NameForm name={name} onDone={() => setIsEditing(false)} />
			) : (
				<DetailFields columns={3}>
					<DetailField label={t('common:name')} value={name} />
				</DetailFields>
			)}
		</DetailSection>
	)
}

function NameForm({ name, onDone }: { name: string; onDone: () => void }) {
	const { t } = useTranslation()
	const queryClient = useQueryClient()

	const form = useForm<NameSchema>({
		resolver: zodResolver(makeNameSchema()),
		defaultValues: { name }
	})

	const updateName = useMutation({
		mutationFn: (input: NameSchema) =>
			backofficeAuthUpdateMe({
				body: { data: { name: input.name } }
			}),
		onSuccess: async () => {
			toast.success(t('profile:account.update_success'))
			await queryClient.invalidateQueries({
				queryKey: makeQueryKeys.admins.me()
			})
			onDone()
		},
		onError: (error) => toast.error(formatError(error))
	})

	const onSubmit = (data: NameSchema) => {
		if (data.name === name) {
			onDone()
			return
		}
		updateName.mutate(data)
	}

	return (
		<form onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<div className='grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3'>
					<Controller
						control={form.control}
						name='name'
						render={({ field, fieldState }) => (
							<Field data-invalid={fieldState.invalid}>
								<FieldLabel htmlFor='personal-name'>
									{t('common:name')}
								</FieldLabel>
								<Input
									{...field}
									aria-invalid={fieldState.invalid}
									autoComplete='name'
									id='personal-name'
								/>
								{fieldState.invalid && (
									<FieldError errors={[fieldState.error]} />
								)}
							</Field>
						)}
					/>
				</div>
				<div className='flex justify-end gap-2'>
					<Button
						disabled={updateName.isPending}
						onClick={onDone}
						type='button'
						variant='ghost'
					>
						{t('common:cancel')}
					</Button>
					<Button disabled={updateName.isPending} type='submit'>
						{updateName.isPending && <Spinner />}
						{t('common:save')}
					</Button>
				</div>
			</FieldGroup>
		</form>
	)
}

export { PersonalDataSection }
