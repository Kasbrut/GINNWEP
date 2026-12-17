import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle
} from '@repo/ui/empty'
import { Skeleton } from '@repo/ui/skeleton'
import { MessageCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from '@/lib/i18n'

/** Single owner of the composer/selection-bar footer strip, shared by the loaded thread and its loading skeleton. */
export function ThreadFooter(props: { children: ReactNode }) {
	return (
		<div className='shrink-0 bg-background px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:px-4'>
			{props.children}
		</div>
	)
}

export function ChatEmpty(props: { description?: string; title: string }) {
	return (
		<Empty>
			<EmptyHeader>
				<EmptyMedia variant='icon'>
					<MessageCircle />
				</EmptyMedia>
				<EmptyTitle>{props.title}</EmptyTitle>
				{props.description !== undefined && (
					<EmptyDescription>{props.description}</EmptyDescription>
				)}
			</EmptyHeader>
		</Empty>
	)
}

export function EmptyThread() {
	const translation = useTranslation()

	return (
		<div className='flex min-h-0 flex-1 flex-col'>
			<ChatEmpty
				description={translation.t('chat:empty.description')}
				title={translation.t('chat:empty.title')}
			/>
		</div>
	)
}

export function MessageThreadSkeleton() {
	return (
		<div className='min-h-0 flex-1 px-3 py-4 md:px-4'>
			<div className='flex flex-col gap-3'>
				<Skeleton className='h-14 w-2/3' />
				<Skeleton className='ml-auto h-14 w-1/2' />
				<Skeleton className='h-20 w-3/4' />
			</div>
		</div>
	)
}
