import { useSearch } from '@tanstack/react-router'
import { Suspense } from 'react'
import { MessageSelectionBar } from '@/modules/chat/components/message/selection-bar'
import { MessageComposer } from '@/modules/chat/components/message-composer/composer'
import { MessageComposerTargetProvider } from '@/modules/chat/components/message-composer/target'
import {
	MessageThreadSkeleton,
	ThreadFooter
} from '@/modules/chat/components/messages/empty-thread'
import { ThreadMessageList } from '@/modules/chat/components/messages/message-list'
import { MessageSearchResults } from '@/modules/chat/components/messages/message-search-results'
import {
	ThreadSelectionProvider,
	useThreadSelectionContext
} from '@/modules/chat/components/messages/selection'
import { ThreadHeader } from '@/modules/chat/components/thread/header'

export function ChatThread() {
	const search = useSearch({ from: '/(private)/chat' })

	return (
		<MessageComposerTargetProvider>
			<ThreadSelectionProvider>
				<div className='grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden'>
					<ThreadHeader />
					<div className='flex min-h-0 flex-1 flex-col'>
						{/* Scopes the messages suspense to the thread area: a first-ever
						open shows this skeleton here while the header and composer
						stay put, instead of bubbling to the router's full-page
						pending fallback and blanking the whole chat UI. */}
						<Suspense fallback={<MessageThreadSkeleton />}>
							{search.messageSearchQuery === undefined ? (
								<ThreadMessageList />
							) : (
								<MessageSearchResults />
							)}
						</Suspense>
					</div>
					<ComposerFooter />
				</div>
			</ThreadSelectionProvider>
		</MessageComposerTargetProvider>
	)
}

function ComposerFooter() {
	const selection = useThreadSelectionContext()
	const search = useSearch({ from: '/(private)/chat' })
	const searchMode = search.messageSearchQuery !== undefined

	return (
		<ThreadFooter>
			{!searchMode && selection.active && <MessageSelectionBar />}
			{/* Stays mounted while hidden so switching modes never destroys text, uploads, or a running recording. */}
			<div hidden={searchMode}>
				<MessageComposer />
			</div>
		</ThreadFooter>
	)
}
