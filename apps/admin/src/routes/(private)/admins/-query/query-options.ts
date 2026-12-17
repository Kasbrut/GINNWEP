import {
	type BackofficeAuthListAdminsData,
	backofficeAuthListAdmins
} from '@repo/sdk/gen'
import { queryOptions } from '@tanstack/react-query'
import { makeQueryKeys } from '@/query/query-keys'

export function adminsListQueryOptions(
	body: BackofficeAuthListAdminsData['body']
) {
	return queryOptions({
		queryKey: makeQueryKeys.admins.index(body),
		queryFn: (queryContext) =>
			backofficeAuthListAdmins({
				body,
				signal: queryContext.signal
			}),
		placeholderData: (prev) => prev
	})
}
