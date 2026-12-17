import type { SearchGroup, SearchHit } from '@repo/sdk/gen'
import { Kbd } from '@repo/ui/kbd'
import { useCommandState } from 'cmdk'
import { CornerDownLeftIcon } from 'lucide-react'
import { type TKey, useTranslation } from '@/lib/i18n'

const ACTION_LABEL = {
	conversation: 'command-palette:action_open',
	user: 'command-palette:action_copy_name'
} as const satisfies Record<SearchHit['type'], TKey>

export function CommandPaletteFooter(props: { groups: SearchGroup[] }) {
	const { t } = useTranslation()
	const activeValue = useCommandState((state) => state.value) ?? ''
	const activeHit =
		props.groups
			.flatMap((group) => group.results)
			.find((hit) => hit.id === activeValue) ?? null

	const label = activeHit
		? t(ACTION_LABEL[activeHit.type])
		: t('command-palette:enter_hint')

	return (
		<div className='flex items-center gap-2 border-border border-t px-3 py-2'>
			<span className='flex items-center gap-1.5 text-muted-foreground text-xs'>
				<Kbd>
					<CornerDownLeftIcon />
				</Kbd>
				{label}
			</span>
		</div>
	)
}
