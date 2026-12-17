import { QueryBreadcrumbs } from '@repo/ui/components/query-breadcrumbs'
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
import { AdminNavGroups } from './admin-nav-groups'
import { AdminNavUser } from './admin-nav-user'

interface AdminSidebarProps {
	children: ReactNode
}

function AdminSidebar({ children }: AdminSidebarProps) {
	const defaultOpen =
		typeof window !== 'undefined' &&
		window.matchMedia('(min-width: 1280px)').matches

	return (
		<SidebarProvider defaultOpen={defaultOpen}>
			<Sidebar
				className='group-data-[side=left]:border-r-0'
				collapsible='icon'
			>
				<SidebarHeader className='p-1 pt-3'>
					<div className='flex items-center justify-between gap-2 group-data-[collapsible=icon]:justify-center'>
						<div className='flex size-10 items-center justify-center group-data-[collapsible=icon]:group-hover:hidden'>
							<img
								alt='Humanstech'
								className='size-[30px] object-contain'
								height={30}
								src='/favicon-humanstech.svg'
								width={30}
							/>
						</div>
						<SidebarTrigger className='size-10 group-data-[collapsible=icon]:hidden group-data-[collapsible=icon]:group-hover:inline-flex' />
					</div>
				</SidebarHeader>
				<SidebarContent>
					<AdminNavGroups />
				</SidebarContent>
				<SidebarFooter>
					<AdminNavUser />
				</SidebarFooter>
			</Sidebar>
			<SidebarInset className='h-dvh min-w-0 overflow-hidden bg-sidebar p-2 md:pl-1'>
				<div className='flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-background shadow-sm'>
					<header className='flex h-12 shrink-0 items-center gap-2 border-border border-b px-4'>
						<SidebarTrigger className='md:hidden' />
						<QueryBreadcrumbs />
					</header>
					<div className='flex min-h-0 flex-1 flex-col'>
						{children}
					</div>
				</div>
			</SidebarInset>
		</SidebarProvider>
	)
}

export { AdminSidebar }
