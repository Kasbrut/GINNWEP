import { Button } from '@repo/ui/button'
import {
	ResponsiveSheet,
	ResponsiveSheetContent,
	ResponsiveSheetDescription,
	ResponsiveSheetHeader,
	ResponsiveSheetTitle
} from '@repo/ui/components/responsive-dialog'
import { MessageCircle } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from '@/lib/i18n'
import { GRANDCHILD_IDS } from '@/routes/(pina)/-lib/grandchildren'
import { useChatStore } from '@/routes/(pina)/-stores/chat-store'
import { useShiftStore } from '@/routes/(pina)/-stores/shift-store'
import { ChatPanel } from './chat-panel'
import { Porthole } from './porthole'

/** The family chat, one tap away on every page once someone is on duty. */
export function ChatLauncher() {
	const { t } = useTranslation()
	const [isOpen, setIsOpen] = useState(false)
	const grandchildId = useShiftStore((state) => state.grandchildId)
	const unread = useChatStore((state) =>
		grandchildId
			? state.messages
					.slice(state.lastRead[grandchildId])
					.filter((message) => message.by !== grandchildId).length
			: 0
	)

	if (!grandchildId) {
		return null
	}

	return (
		<>
			<Button
				aria-label={t('pina:chat.open', { count: unread })}
				className='absolute right-3 bottom-[calc(100%+12px)] h-14 gap-2 rounded-full rounded-br-md border-4 border-poster-ink bg-poster-foam px-5 font-poster-title text-lg text-poster-ink shadow-[0_4px_0_var(--color-poster-ink)] hover:bg-poster-glass focus-visible:ring-poster-foam dark:bg-poster-foam dark:hover:bg-poster-glass'
				onClick={() => setIsOpen(true)}
				variant='outline'
			>
				<MessageCircle
					aria-hidden='true'
					className='size-6 stroke-[2.5]'
				/>
				{t('pina:chat.label')}
				{unread > 0 && (
					<span
						aria-hidden='true'
						className='absolute -top-1.5 -right-1.5 grid min-w-6 place-items-center rounded-full bg-poster-hull px-1.5 font-bold text-poster-foam text-xs leading-6 motion-safe:animate-bounce'
					>
						{unread}
					</span>
				)}
			</Button>
			<ResponsiveSheet onOpenChange={setIsOpen} open={isOpen}>
				<ResponsiveSheetContent className='h-[85dvh] sm:max-w-md'>
					<ResponsiveSheetHeader>
						<ResponsiveSheetTitle>
							{t('pina:chat.title')}
						</ResponsiveSheetTitle>
						<ResponsiveSheetDescription className='flex items-center gap-2'>
							<span
								aria-hidden='true'
								className='flex -space-x-2'
							>
								{GRANDCHILD_IDS.map((id) => (
									<Porthole
										className='size-7 border-2'
										grandchildId={id}
										key={id}
									/>
								))}
							</span>
							{t('pina:chat.members')}
						</ResponsiveSheetDescription>
					</ResponsiveSheetHeader>
					<ChatPanel grandchildId={grandchildId} />
				</ResponsiveSheetContent>
			</ResponsiveSheet>
		</>
	)
}
