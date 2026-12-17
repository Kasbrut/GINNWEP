import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
	SidebarInset,
	SidebarProvider,
	SidebarTrigger
} from '@repo/ui/sidebar'
import type { ReactNode } from 'react'
import { CommandPaletteTrigger } from '@/modules/command-palette/components/command-palette-trigger'
import { NavGroups } from './nav-groups'
import { NavUser } from './nav-user'

interface AppSidebarProps {
	children: ReactNode
}

function AppSidebar({ children }: AppSidebarProps) {
	const defaultOpen =
		typeof window !== 'undefined' &&
		window.matchMedia('(min-width: 1280px)').matches

	return (
		<SidebarProvider defaultOpen={defaultOpen}>
			<Sidebar collapsible='icon'>
				<SidebarHeader>
					<div className='flex items-center justify-between gap-2 group-data-[collapsible=icon]:justify-center'>
						<div className='px-1 font-semibold text-sidebar-foreground group-data-[collapsible=icon]:hidden'>
							AppName
						</div>
						<span className='hidden size-8 items-center justify-center font-semibold text-base text-sidebar-foreground group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:group-hover:hidden'>
							A
						</span>
						<SidebarTrigger className='group-data-[collapsible=icon]:hidden group-data-[collapsible=icon]:group-hover:inline-flex' />
					</div>
					<CommandPaletteTrigger />
				</SidebarHeader>
				<SidebarContent>
					<NavGroups />
				</SidebarContent>
				<SidebarFooter className='border-sidebar-border border-t'>
					<NavUser />
				</SidebarFooter>
			</Sidebar>
			<SidebarInset className='h-dvh min-w-0 overflow-hidden'>
				<header className='flex h-12 shrink-0 items-center border-b px-3 md:hidden'>
					<SidebarTrigger />
				</header>
				<div className='flex min-h-0 flex-1 flex-col'>{children}</div>
			</SidebarInset>
		</SidebarProvider>
	)
}

export { AppSidebar }
