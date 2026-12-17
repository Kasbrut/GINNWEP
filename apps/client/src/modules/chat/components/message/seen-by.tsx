import type { ChatMessage } from '@repo/sdk/gen'
import {
	VirtualListSkeleton,
	VirtualListState
} from '@repo/ui/components/infinite-virtual-list'
import {
	ResponsiveDialog,
	ResponsiveDialogContent,
	ResponsiveDialogHeader,
	ResponsiveDialogTitle
} from '@repo/ui/components/responsive-dialog'
import { UserAvatar } from '@repo/ui/components/user-avatar'
import { Item, ItemContent, ItemMedia, ItemTitle } from '@repo/ui/item'
import { ScrollArea } from '@repo/ui/scroll-area'
import { useSuspenseQuery } from '@tanstack/react-query'
import { CatchBoundary } from '@tanstack/react-router'
import { Suspense } from 'react'
import { useTranslation } from '@/lib/i18n'
import { messageReadersQueryOptions } from '@/modules/chat/query/query-options'

export function MessageSeenByDialog(props: {
	message: ChatMessage
	onClose: () => void
}) {
	const translation = useTranslation()

	return (
		<ResponsiveDialog
			onOpenChange={(open) => !open && props.onClose()}
			open
		>
			<ResponsiveDialogContent className='sm:max-w-sm'>
				<ResponsiveDialogHeader>
					<ResponsiveDialogTitle>
						{translation.t('chat:thread.read_by')}
					</ResponsiveDialogTitle>
				</ResponsiveDialogHeader>
				<CatchBoundary
					errorComponent={ReadersError}
					getResetKey={() => props.message.id}
				>
					<Suspense
						fallback={
							<VirtualListSkeleton
								className='p-0'
								itemClassName='h-9'
								rows={3}
							/>
						}
					>
						<ReadersList message={props.message} />
					</Suspense>
				</CatchBoundary>
			</ResponsiveDialogContent>
		</ResponsiveDialog>
	)
}

function ReadersError() {
	const translation = useTranslation()

	return (
		<VirtualListState className='min-h-20 p-3' tone='destructive'>
			{translation.t('shared:infinite_virtual_list.error')}
		</VirtualListState>
	)
}

function ReadersList(props: { message: ChatMessage }) {
	const translation = useTranslation()
	const readersQuery = useSuspenseQuery(
		messageReadersQueryOptions(props.message)
	)

	if (readersQuery.data.length === 0) {
		return (
			<VirtualListState className='min-h-20 p-3'>
				{translation.t('chat:thread.read_by_empty')}
			</VirtualListState>
		)
	}

	return (
		<ScrollArea className='max-h-80'>
			{readersQuery.data.map((reader) => (
				<Item key={reader.id} size='sm'>
					<ItemMedia>
						<UserAvatar image={reader.image} name={reader.name} />
					</ItemMedia>
					<ItemContent className='min-w-0'>
						<ItemTitle className='min-w-0 max-w-full'>
							<span className='block truncate'>
								{reader.name}
							</span>
						</ItemTitle>
					</ItemContent>
				</Item>
			))}
		</ScrollArea>
	)
}
