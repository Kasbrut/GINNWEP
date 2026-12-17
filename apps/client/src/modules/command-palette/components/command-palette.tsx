import { CommandList } from '@repo/ui/command'
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle
} from '@repo/ui/empty'
import { CommandPaletteShell } from '@repo/ui/modules/command-palette/components/command-palette-shell'
import { Skeleton } from '@repo/ui/skeleton'
import { useQuery } from '@tanstack/react-query'
import { SearchIcon, SearchXIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from '@/lib/i18n'
import {
	commandPaletteSearchQueryOptions,
	SEARCH_QUERY_MAX_LENGTH
} from '@/modules/command-palette/query/query-options'
import { CommandPaletteFooter } from './command-palette-footer'
import { SearchResults } from './search-results'

export function CommandPalette() {
	const { t } = useTranslation()

	return (
		<CommandPaletteShell
			description={t('command-palette:placeholder')}
			maxLength={SEARCH_QUERY_MAX_LENGTH}
			placeholder={t('command-palette:placeholder')}
			title={t('command-palette:trigger_label')}
		>
			{(state) => (
				<CommandPaletteSearchBody
					debouncedQuery={state.debouncedQuery}
					query={state.query}
				/>
			)}
		</CommandPaletteShell>
	)
}

function CommandPaletteSearchBody(props: {
	query: string
	debouncedQuery: string
}) {
	const { t } = useTranslation()
	const trimmed = props.debouncedQuery.trim()

	const search = useQuery(commandPaletteSearchQueryOptions(trimmed))

	function body() {
		if (props.query.trim() === '') {
			return (
				<SearchEmpty
					description={t('command-palette:idle_description')}
					icon={<SearchIcon />}
					title={t('command-palette:idle_title')}
				/>
			)
		}

		if (!search.data?.length) {
			if (search.isFetching || props.debouncedQuery !== props.query) {
				return (
					<div className='flex h-80 flex-col gap-1 p-1'>
						{Array.from({ length: 5 }).map((_, index) => (
							<Skeleton
								className='h-9 w-full rounded-lg'
								// biome-ignore lint/suspicious/noArrayIndexKey: static skeleton placeholders, never reordered
								key={index}
							/>
						))}
					</div>
				)
			}

			return (
				<SearchEmpty
					description={t('command-palette:empty_description')}
					icon={<SearchXIcon />}
					title={t('command-palette:empty_title')}
				/>
			)
		}

		return (
			<CommandList className='h-80 max-h-none'>
				<SearchResults groups={search.data} />
			</CommandList>
		)
	}

	return (
		<>
			{body()}
			<CommandPaletteFooter groups={search.data ?? []} />
		</>
	)
}

function SearchEmpty(props: {
	icon: ReactNode
	title: string
	description: string
}) {
	return (
		<div className='grid h-80 place-items-center'>
			<Empty>
				<EmptyHeader>
					<EmptyMedia variant='icon'>{props.icon}</EmptyMedia>
					<EmptyTitle>{props.title}</EmptyTitle>
					<EmptyDescription>{props.description}</EmptyDescription>
				</EmptyHeader>
			</Empty>
		</div>
	)
}
