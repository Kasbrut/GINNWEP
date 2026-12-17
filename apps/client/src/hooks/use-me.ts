import { Route as PrivateRoute } from '@/routes/(private)/route'

/** The private route loader resolves the current user before any child renders, so this never refetches or suspends. */
export function useMe() {
	return PrivateRoute.useLoaderData()
}
