import { searchQuery } from '@repo/sdk/gen'
import { zSearchQueryData } from '@repo/sdk/zod'
import { raise, zodStringMaxLength } from '@repo/ui/utils'
import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { makeQueryKeys } from '@/query/query-keys'

export const SEARCH_QUERY_MAX_LENGTH =
	zodStringMaxLength(zSearchQueryData.shape.body.shape.q) ??
	raise('Search SDK schema is missing the query maximum length')

export function commandPaletteSearchQueryOptions(query: string) {
	return queryOptions({
		queryKey: makeQueryKeys.search.query({ q: query }),
		queryFn: async ({ signal }) => {
			const response = await searchQuery({
				body: { q: query },
				signal,
				throwOnError: false
			})
			return response?.data ?? []
		},
		enabled: query.length > 0,
		placeholderData: keepPreviousData
	})
}
