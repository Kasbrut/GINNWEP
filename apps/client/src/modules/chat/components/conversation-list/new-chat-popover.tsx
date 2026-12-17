import { Button } from '@repo/ui/button'
import {
	ResponsiveSheet,
	ResponsiveSheetContent,
	ResponsiveSheetHeader,
	ResponsiveSheetTitle
} from '@repo/ui/components/responsive-dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@repo/ui/tabs'
import { SquarePen, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from '@/lib/i18n'
import { useCreateConversation } from '@/modules/chat/components/conversation-actions'
import { ContactSearchList } from '@/modules/chat/components/conversation-list/contact-picker'
import { GroupConversationForm } from '@/modules/chat/components/conversation-list/new-group-form'
import { useOpenConversation } from '@/modules/chat/lib/conversation-navigation'

export function NewChatPopover() {
	const translation = useTranslation()
	const [open, setOpen] = useState(false)

	return (
		<>
			<Button
				aria-label={translation.t('chat:people.create_title')}
				onClick={() => setOpen(true)}
				size='icon'
				type='button'
				variant='ghost'
			>
				<SquarePen />
			</Button>
			<ResponsiveSheet onOpenChange={setOpen} open={open}>
				{/* The drawer gets a fixed tall height so the picker's skeleton/
				    empty/result states don't resize it and the group form's member
				    list has room below its avatar and name fields; the max-h
				    override lifts the primitive's 80vh clamp that otherwise leaves
				    the mobile member list only a row or two tall. The desktop side
				    sheet keeps its own full-height sizing (no vaul attribute there). */}
				<ResponsiveSheetContent className='gap-0 overflow-hidden p-0 data-[vaul-drawer-direction=bottom]:h-[90dvh] data-[vaul-drawer-direction=bottom]:max-h-[90dvh]'>
					<ResponsiveSheetHeader className='shrink-0 border-b p-4 text-left'>
						<ResponsiveSheetTitle>
							{translation.t('chat:people.create_title')}
						</ResponsiveSheetTitle>
					</ResponsiveSheetHeader>
					<Tabs
						className='flex min-h-0 flex-1 flex-col gap-0 overflow-hidden'
						defaultValue='direct'
					>
						<div className='border-b p-4'>
							<TabsList className='grid w-full grid-cols-2'>
								<TabsTrigger value='direct'>
									<SquarePen data-icon='inline-start' />
									{translation.t('chat:people.new_message')}
								</TabsTrigger>
								<TabsTrigger value='group'>
									<UsersRound data-icon='inline-start' />
									{translation.t('chat:people.new_group')}
								</TabsTrigger>
							</TabsList>
						</div>
						{/* keepMounted preserves the group draft across tab switches;
						    the flex class would override the hidden attribute's
						    display, so Base UI's data-hidden re-hides the panel. */}
						<TabsContent
							className='flex min-h-0 flex-1 flex-col overflow-hidden data-[hidden]:hidden'
							keepMounted
							value='direct'
						>
							<DirectContactPicker
								onClose={() => setOpen(false)}
							/>
						</TabsContent>
						<TabsContent
							className='flex min-h-0 flex-1 flex-col overflow-hidden data-[hidden]:hidden'
							keepMounted
							value='group'
						>
							<GroupConversationForm
								onClose={() => setOpen(false)}
							/>
						</TabsContent>
					</Tabs>
				</ResponsiveSheetContent>
			</ResponsiveSheet>
		</>
	)
}

function DirectContactPicker(props: { onClose: () => void }) {
	const openConversation = useOpenConversation()
	const createConversation = useCreateConversation()

	return (
		<ContactSearchList
			disabled={createConversation.isPending}
			mode='single'
			onPick={(contact) => {
				createConversation.mutate(
					{ peerEmail: contact.email, type: 'direct' },
					{
						onSuccess: (conversation) => {
							openConversation(conversation.id, { replace: true })
							props.onClose()
						}
					}
				)
			}}
		/>
	)
}
