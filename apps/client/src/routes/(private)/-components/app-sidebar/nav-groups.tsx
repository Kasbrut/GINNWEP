import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger
} from '@repo/ui/collapsible'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger
} from '@repo/ui/dropdown-menu'
import {
	SidebarGroup,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
	useSidebar
} from '@repo/ui/sidebar'
import { useQuery } from '@tanstack/react-query'
import { Link, type LinkProps, useMatchRoute } from '@tanstack/react-router'
import {
	Bot,
	ChevronDown,
	ChevronUp,
	CreditCard,
	House,
	MessageCircle
} from 'lucide-react'
import { type ReactElement, useEffect, useState } from 'react'
import { useTranslation } from '@/lib/i18n'
import { unreadCountQueryOptions } from '@/modules/chat/query/query-options'

interface SidebarSubLink {
	icon?: ReactElement
	label: string
	to: LinkProps['to']
	/** Active only on an exact URL match — for a group's root link (e.g. "/billing") so it doesn't stay lit on sibling subpages. */
	exact?: boolean
}

interface SidebarLink {
	badge?: number
	icon?: ReactElement
	label: string
	to: LinkProps['to']
	/**
	 * When `true`, the link is only active when the URL matches `to` exactly.
	 * Use for section-root links (e.g. "/") so they don't stay active on
	 * nested routes like "/chat". Defaults to `false` — child routes
	 * keep the parent link active (e.g. "/users/123" highlights "Users").
	 */
	exact?: boolean
	sublinks?: SidebarSubLink[]
}

interface SidebarLinkGroup {
	label?: string
	links: SidebarLink[]
}

function NavGroups() {
	const { t } = useTranslation()
	/** Polls because realtime invalidation only runs inside the chat route. */
	const unreadCountQuery = useQuery({
		...unreadCountQueryOptions(),
		refetchInterval: 60_000
	})

	const groups: SidebarLinkGroup[] = [
		{
			links: [
				{
					icon: <House />,
					label: t('common:app_sidebar.menu.home'),
					to: '/examples',
					exact: true
				},
				{
					badge: unreadCountQuery.data?.total,
					icon: <MessageCircle />,
					label: t('chat:nav_label'),
					to: '/chat'
				},
				{
					icon: <CreditCard />,
					label: t('billing:nav_label'),
					to: '/billing',
					sublinks: [
						{
							label: t('billing:catalog.plans_title'),
							to: '/plans'
						},
						{
							label: t('billing:subscriptions.title'),
							to: '/billing/subscriptions'
						},
						{
							label: t('billing:history.title'),
							to: '/billing/history'
						},
						{
							exact: true,
							label: t('billing:settings.nav_label'),
							to: '/billing'
						}
					]
				},
				{
					icon: <Bot />,
					label: t('chatbot:nav_label'),
					to: '/chatbot'
				}
			]
		}
	]

	return (
		<>
			{groups.map((group, index) => (
				<SidebarGroup key={group.label ?? index}>
					{!!group.label && (
						<SidebarGroupLabel>{group.label}</SidebarGroupLabel>
					)}
					<SidebarMenu>
						{group.links.map((link) => (
							<NavLink key={link.label} link={link} />
						))}
					</SidebarMenu>
				</SidebarGroup>
			))}
		</>
	)
}

function NavLink({ link }: { link: SidebarLink }) {
	const { state, isMobile, setOpenMobile } = useSidebar()
	const matchRoute = useMatchRoute()
	const handleNavClick = () => {
		if (isMobile) {
			setOpenMobile(false)
		}
	}

	if (!link.sublinks?.length) {
		return (
			<SidebarMenuItem>
				<SidebarMenuButton
					className='data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground'
					render={
						<Link
							activeOptions={{ exact: link.exact ?? false }}
							onClick={handleNavClick}
							to={link.to}
						/>
					}
					tooltip={link.label}
				>
					{link.icon}
					<span>{link.label}</span>
				</SidebarMenuButton>
				{!!link.badge && (
					<SidebarMenuBadge>{link.badge}</SidebarMenuBadge>
				)}
			</SidebarMenuItem>
		)
	}

	const sublinkActive = link.sublinks.some(
		(sub) => !!matchRoute({ to: sub.to, fuzzy: true })
	)

	if (state === 'collapsed' && !isMobile) {
		return (
			<SidebarMenuItem>
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<SidebarMenuButton
								isActive={sublinkActive}
								tooltip={link.label}
							>
								{link.icon}
								<span>{link.label}</span>
							</SidebarMenuButton>
						}
					/>
					<DropdownMenuContent
						align='start'
						className='min-w-48'
						side='right'
						sideOffset={8}
					>
						<DropdownMenuLabel>{link.label}</DropdownMenuLabel>
						<DropdownMenuSeparator />
						{link.sublinks.map((sub) => (
							<NavSubLinkDropdownItem
								key={sub.label}
								onNavigate={handleNavClick}
								sub={sub}
							/>
						))}
					</DropdownMenuContent>
				</DropdownMenu>
			</SidebarMenuItem>
		)
	}

	return (
		<NavCollapsibleLink
			link={link}
			onNavigate={handleNavClick}
			sublinkActive={sublinkActive}
		/>
	)
}

function NavCollapsibleLink({
	link,
	onNavigate,
	sublinkActive
}: {
	link: SidebarLink
	onNavigate: () => void
	sublinkActive: boolean
}) {
	const [open, setOpen] = useState(sublinkActive)

	useEffect(() => {
		if (sublinkActive) {
			setOpen(true)
		}
	}, [sublinkActive])

	return (
		<Collapsible
			className='group/collapsible'
			onOpenChange={setOpen}
			open={open}
			render={<SidebarMenuItem />}
		>
			<CollapsibleTrigger
				render={
					<SidebarMenuButton
						isActive={sublinkActive}
						tooltip={link.label}
					/>
				}
			>
				{link.icon}
				<span>{link.label}</span>
				<ChevronDown className='ml-auto group-data-open/collapsible:hidden' />
				<ChevronUp className='ml-auto hidden group-data-open/collapsible:block' />
			</CollapsibleTrigger>
			<CollapsibleContent className='overflow-hidden [--radix-collapsible-content-height:var(--collapsible-panel-height)] data-[open]:animate-collapsible-down data-closed:animate-collapsible-up'>
				<SidebarMenuSub>
					{link.sublinks?.map((sub) => (
						<NavSubLink
							key={sub.label}
							onNavigate={onNavigate}
							sub={sub}
						/>
					))}
				</SidebarMenuSub>
			</CollapsibleContent>
		</Collapsible>
	)
}

function NavSubLink({
	sub,
	onNavigate
}: {
	sub: SidebarSubLink
	onNavigate: () => void
}) {
	return (
		<SidebarMenuSubItem>
			<SidebarMenuSubButton
				className='data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground'
				render={
					<Link
						activeOptions={{ exact: sub.exact ?? false }}
						onClick={onNavigate}
						to={sub.to}
					/>
				}
			>
				{sub.icon}
				<span>{sub.label}</span>
			</SidebarMenuSubButton>
		</SidebarMenuSubItem>
	)
}

function NavSubLinkDropdownItem({
	sub,
	onNavigate
}: {
	sub: SidebarSubLink
	onNavigate: () => void
}) {
	return (
		<DropdownMenuItem
			className='data-[status=active]:bg-accent data-[status=active]:font-medium data-[status=active]:text-accent-foreground'
			render={
				<Link
					activeOptions={{ exact: sub.exact ?? false }}
					onClick={onNavigate}
					to={sub.to}
				/>
			}
		>
			{sub.icon}
			<span>{sub.label}</span>
		</DropdownMenuItem>
	)
}

export { NavGroups }
