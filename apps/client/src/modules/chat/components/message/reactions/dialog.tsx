import type { ChatMessage } from '@repo/sdk/gen'
import {
	InfiniteVirtualList,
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
import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from '@/lib/i18n'
import { messageReactionsQueryOptions } from '@/modules/chat/query/query-options'

export function MessageReactionsDialog(props: {
	message: ChatMessage
	onClose: () => void
}) {
	const translation = useTranslation()
	const query = useInfiniteQuery(messageReactionsQueryOptions(props.message))

	return (
		<ResponsiveDialog
			onOpenChange={(open) => !open && props.onClose()}
			open
		>
			<ResponsiveDialogContent className='sm:max-w-sm'>
				<ResponsiveDialogHeader>
					<ResponsiveDialogTitle>
						{translation.t('chat:thread.reactions')}
					</ResponsiveDialogTitle>
				</ResponsiveDialogHeader>
				<InfiniteVirtualList
					className='max-h-80'
					empty={
						<VirtualListState className='min-h-20 p-3'>
							{translation.t('chat:thread.reactions_empty')}
						</VirtualListState>
					}
					estimateSize={() => 40}
					getItemKey={(reaction) =>
						`${reaction.userId}:${reaction.emoji}`
					}
					items={query.data?.reactions ?? []}
					query={query}
					skeleton={
						<VirtualListSkeleton
							className='p-0'
							itemClassName='h-9'
							rows={3}
						/>
					}
				>
					{(reaction) => (
						<Item size='sm'>
							<ItemMedia>
								<UserAvatar
									image={reaction.user.image}
									name={reaction.user.name}
								/>
							</ItemMedia>
							<ItemContent className='min-w-0'>
								<ItemTitle className='min-w-0 max-w-full'>
									<span className='block truncate'>
										{reaction.user.name}
									</span>
								</ItemTitle>
							</ItemContent>
							<span
								aria-label={translation.t(
									'chat:thread.reacted_with',
									{ emoji: reaction.emoji }
								)}
								className='text-lg'
								role='img'
							>
								{reaction.emoji}
							</span>
						</Item>
					)}
				</InfiniteVirtualList>
			</ResponsiveDialogContent>
		</ResponsiveDialog>
	)
}
