import { backofficeAuthGetSocialProviders } from '@repo/sdk/gen'
import { queryOptions } from '@tanstack/react-query'
import { makeQueryKeys } from '@/query/query-keys'

// Social sign-in is an enhancement: a failed discovery must not break the login
// screen, so swallow the error and fall back to no providers.
export function socialProvidersQueryOptions() {
	return queryOptions({
		queryKey: makeQueryKeys.auth.socialProviders(),
		queryFn: async () => {
			const response = await backofficeAuthGetSocialProviders({
				throwOnError: false
			})
			return response?.data ?? []
		}
	})
}
