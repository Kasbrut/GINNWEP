import { Button } from '@repo/ui/button'
import {
	Combobox,
	ComboboxChip,
	ComboboxChips,
	ComboboxChipsInput,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxItem,
	ComboboxList,
	useComboboxAnchor
} from '@repo/ui/combobox'
import { XIcon } from 'lucide-react'
import { type TKey, useTranslation } from '@/lib/i18n'
import {
	ADMIN_ABILITIES,
	type AdminAbilityValue
} from '@/routes/(private)/admins/-lib/form-schemas'

export const ABILITY_LABEL_KEYS = {
	'users.manage': 'admin-admins:abilities.users_manage',
	'users.impersonate': 'admin-admins:abilities.users_impersonate',
	'admins.manage': 'admin-admins:abilities.admins_manage',
	'notifications.manage': 'admin-admins:abilities.notifications_manage',
	'billing.view': 'admin-admins:abilities.billing_view',
	'billing.manage': 'admin-admins:abilities.billing_manage',
	'billing.pii.reveal': 'admin-admins:abilities.billing_pii_reveal'
} as const satisfies Record<AdminAbilityValue, TKey>

export function useAbilityOptions() {
	const { t } = useTranslation()

	return ADMIN_ABILITIES.map((value) => ({
		value,
		label: t(ABILITY_LABEL_KEYS[value])
	}))
}

export function AbilitiesField(props: {
	id?: string
	invalid?: boolean
	value: AdminAbilityValue[]
	onChange: (value: AdminAbilityValue[]) => void
}) {
	const { t } = useTranslation()
	const anchor = useComboboxAnchor()

	const labelFor = (ability: AdminAbilityValue) =>
		t(ABILITY_LABEL_KEYS[ability])
	const remove = (ability: AdminAbilityValue) =>
		props.onChange(props.value.filter((current) => current !== ability))

	return (
		<Combobox
			items={[...ADMIN_ABILITIES]}
			itemToStringLabel={labelFor}
			multiple
			onValueChange={props.onChange}
			value={props.value}
		>
			<ComboboxChips ref={anchor}>
				{props.value.map((ability) => (
					<ComboboxChip
						className='max-w-48'
						key={ability}
						showRemove={false}
					>
						<span className='min-w-0 truncate'>
							{labelFor(ability)}
						</span>
						<Button
							className='opacity-50 hover:opacity-100'
							onClick={() => remove(ability)}
							onMouseDown={(event) => event.stopPropagation()}
							size='icon-xs'
							variant='ghost'
						>
							<XIcon />
						</Button>
					</ComboboxChip>
				))}
				<ComboboxChipsInput
					aria-invalid={props.invalid}
					id={props.id}
					placeholder={
						props.value.length === 0
							? t('admin-admins:invite.abilities_placeholder')
							: undefined
					}
				/>
			</ComboboxChips>
			<ComboboxContent anchor={anchor} className='min-w-(--anchor-width)'>
				<ComboboxList>
					{(ability: AdminAbilityValue, index: number) => (
						<ComboboxItem
							index={index}
							key={ability}
							value={ability}
						>
							{labelFor(ability)}
						</ComboboxItem>
					)}
				</ComboboxList>
				<ComboboxEmpty>
					{t('admin-admins:invite.abilities_search_empty')}
				</ComboboxEmpty>
			</ComboboxContent>
		</Combobox>
	)
}
