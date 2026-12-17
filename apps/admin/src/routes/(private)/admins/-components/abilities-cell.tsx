import { Badge } from '@repo/ui/badge'
import { BadgeOverflowList } from '@repo/ui/components/badge-overflow-list'
import { useTranslation } from '@/lib/i18n'
import { ABILITY_LABEL_KEYS } from '@/routes/(private)/admins/-components/abilities-field'
import type { AdminAbilityValue } from '@/routes/(private)/admins/-lib/form-schemas'

export function AbilitiesCell(props: { abilities: AdminAbilityValue[] }) {
	const { t } = useTranslation()

	return (
		<BadgeOverflowList
			getKey={(ability) => ability}
			getLabel={(ability) => t(ABILITY_LABEL_KEYS[ability])}
			items={props.abilities}
			renderBadge={(ability) => (
				<Badge variant='secondary'>
					{t(ABILITY_LABEL_KEYS[ability])}
				</Badge>
			)}
		/>
	)
}
