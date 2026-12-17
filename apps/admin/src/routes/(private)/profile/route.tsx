import { createFileRoute } from '@tanstack/react-router'
import { ProfileLayout } from '@/routes/(private)/profile/-components/profile-layout'

export const Route = createFileRoute('/(private)/profile')({
	staticData: {
		breadcrumb: 'profile:title'
	},
	component: ProfileLayout
})
