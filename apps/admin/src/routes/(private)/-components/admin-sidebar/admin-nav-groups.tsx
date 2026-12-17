import { AdminAbility } from '@repo/sdk/backoffice-abilities'
import {
	SidebarGroup,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar
} from '@repo/ui/sidebar'
import { Link, type LinkProps } from '@tanstack/react-router'
import { Home, ShieldCheck, Users } from 'lucide-react'
import type { ReactElement } from 'react'
import { useTranslation } from '@/lib/i18n'
import { Can } from '@/modules/permissions/components/can'

interface SidebarLink {
	icon: ReactElement
	label: string
	to: LinkProps['to']
	/**
	 * When `true`, the link is only active when the URL matches `to` exactly.
	 * Defaults to `false` — child routes keep the parent link active (e.g.
	 * "/users/123" highlights "Users").
	 */
	exact?: boolean
	/** Required permissions to see the link. Empty/undefined = always visible. */
	permissions?: AdminAbility[]
}

function AdminNavGroups() {
	const { t } = useTranslation()
	const { isMobile, setOpenMobile } = useSidebar()

	const handleNavigate = () => {
		if (isMobile) {
			setOpenMobile(false)
		}
	}

	const links: SidebarLink[] = [
		{
			icon: <Home />,
			label: t('admin:home.page_title'),
			to: '/',
			exact: true
		},
		{
			icon: <Users />,
			label: t('admin-users:page_title'),
			to: '/users',
			permissions: [AdminAbility.UsersManage]
		},
		{
			icon: <ShieldCheck />,
			label: t('admin-admins:page_title'),
			to: '/admins',
			permissions: [AdminAbility.AdminsManage]
		}
	]

	return (
		<SidebarGroup>
			<SidebarMenu>
				{links.map((link) => {
					const item = (
						<SidebarMenuItem key={link.label}>
							<SidebarMenuButton
								className='data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground'
								render={
									<Link
										activeOptions={{
											exact: link.exact ?? false
										}}
										onClick={handleNavigate}
										to={link.to}
									/>
								}
								tooltip={link.label}
							>
								{link.icon}
								<span>{link.label}</span>
							</SidebarMenuButton>
						</SidebarMenuItem>
					)

					if (link.permissions && link.permissions.length > 0) {
						return (
							<Can
								key={link.label}
								permissions={link.permissions}
							>
								{item}
							</Can>
						)
					}

					return item
				})}
			</SidebarMenu>
		</SidebarGroup>
	)
}

export { AdminNavGroups }
