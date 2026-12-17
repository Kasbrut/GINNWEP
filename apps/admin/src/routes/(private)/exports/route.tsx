import { createFileRoute, Outlet } from '@tanstack/react-router'

export const Route = createFileRoute('/(private)/exports')({
	staticData: {
		breadcrumb: 'admin-exports:page_title'
	},
	component: () => <Outlet />
})
