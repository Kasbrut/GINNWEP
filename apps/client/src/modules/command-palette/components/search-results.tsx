import type { SearchGroup, SearchHit } from '@repo/sdk/gen'
import { Avatar, AvatarFallback, AvatarImage } from '@repo/ui/avatar'
import { CommandGroup, CommandItem } from '@repo/ui/command'
import { useCommandPalette } from '@repo/ui/modules/command-palette/components/command-palette-provider'
import { useNavigate } from '@tanstack/react-router'
import { type TKey, useTranslation } from '@/lib/i18n'

type SearchEntityType = SearchHit['type']

const GROUP_HEADING = {
	user: 'command-palette:group_user',
	conversation: 'command-palette:group_conversation'
} as const satisfies Record<SearchEntityType, TKey>

export function SearchResults(props: { groups: SearchGroup[] }) {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const { setOpen } = useCommandPalette()

	function selectHit(hit: SearchHit) {
		// Example wiring: each type gets its own action. Map them per project.
		if (hit.type === 'user') {
			navigator.clipboard.writeText(hit.title)
		} else {
			navigate({ search: { conversationId: hit.id }, to: '/chat' })
		}
		setOpen(false)
	}

	return (
		<>
			{props.groups.map((group) => (
				<CommandGroup
					heading={t(GROUP_HEADING[group.type])}
					key={group.type}
				>
					{group.results.map((hit) => (
						<SearchHitItem
							hit={hit}
							key={hit.id}
							onSelect={() => selectHit(hit)}
						/>
					))}
				</CommandGroup>
			))}
		</>
	)
}

function SearchHitItem(props: { hit: SearchHit; onSelect: () => void }) {
	return (
		<CommandItem onSelect={props.onSelect} value={props.hit.id}>
			<Avatar className='size-7'>
				{props.hit.image ? (
					<AvatarImage
						alt={props.hit.title}
						src={props.hit.image.url}
					/>
				) : null}
				<AvatarFallback className='text-xs'>
					{props.hit.title.slice(0, 2).toUpperCase()}
				</AvatarFallback>
			</Avatar>
			<div className='flex min-w-0 flex-col'>
				<span className='truncate'>{props.hit.title}</span>
				{props.hit.subtitle ? (
					<span className='truncate text-muted-foreground text-xs'>
						{props.hit.subtitle}
					</span>
				) : null}
			</div>
		</CommandItem>
	)
}
