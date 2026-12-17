import { AdminAbility } from '@repo/sdk/backoffice-abilities'
import { createFileRoute, Outlet } from '@tanstack/react-router'
import { requireAdminPermission } from '@/modules/permissions/lib/require-admin-permission'

export const Route = createFileRoute('/(private)/users')({
	beforeLoad: requireAdminPermission([AdminAbility.UsersManage]),
	staticData: {
		breadcrumb: 'admin-users:page_title'
	},
	component: () => <Outlet />
})
