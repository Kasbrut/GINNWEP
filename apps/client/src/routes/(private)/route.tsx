import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { CommandPaletteRoot } from '@/modules/command-palette/components/command-palette-root'
import { ImpersonationBanner } from '@/modules/impersonation/components/impersonation-banner'
import {
	clientSessionQueryOptions,
	meQueryOptions
} from '@/query/query-options'
import { AppSidebar } from './-components/app-sidebar/app-sidebar'

export const Route = createFileRoute('/(private)')({
	ssr: false,
	beforeLoad: async ({ context, location }) => {
		const session = await context.queryClient.fetchQuery(
			clientSessionQueryOptions()
		)

		// A pending challenge means credentials already passed: resume the
		// second factor instead of asking for them again.
		if (session.sessionType === 'mfa_pending') {
			throw redirect({
				to: '/two-factor',
				search: { redirect: location.href }
			})
		}

		if (session.sessionType !== 'authenticated') {
			throw redirect({
				to: '/login',
				search: { redirect: location.href }
			})
		}
	},
	loader: ({ context }) =>
		context.queryClient.ensureQueryData(meQueryOptions()),
	component: ClientPrivateLayout
})

function ClientPrivateLayout() {
	const { data: session } = useSuspenseQuery(clientSessionQueryOptions())
	const user = Route.useLoaderData()

	return (
		<CommandPaletteRoot>
			{session.sessionType === 'authenticated' &&
				session.session.creationSource === 'impersonate' && (
					<ImpersonationBanner user={user} />
				)}
			<AppSidebar>
				<Outlet />
			</AppSidebar>
		</CommandPaletteRoot>
	)
}
