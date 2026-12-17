import { infiniteQueryOptions } from '@tanstack/react-query'
import { makeQueryKeys } from '@/query/query-keys'

export interface FakeOption {
	id: string
	label: string
}

const FAKE_OPTIONS: FakeOption[] = Array.from({ length: 120 }, (_, i) => ({
	id: `opt-${i}`,
	label: `Option ${i + 1}`
}))

const PAGE_SIZE = 20

export function exampleOptionsQueryOptions(search: string) {
	return infiniteQueryOptions({
		queryKey: makeQueryKeys.examples.options(search),
		queryFn: async ({ pageParam }) => {
			await new Promise((resolve) => setTimeout(resolve, 200))
			const filtered = FAKE_OPTIONS.filter((option) =>
				option.label.toLowerCase().includes(search.toLowerCase())
			)
			const start = pageParam * PAGE_SIZE
			return filtered.slice(start, start + PAGE_SIZE)
		},
		initialPageParam: 0,
		getNextPageParam: (last, all) =>
			last.length < PAGE_SIZE ? undefined : all.length
	})
}

export function exampleInfiniteVirtualListQueryOptions() {
	return infiniteQueryOptions({
		queryKey: makeQueryKeys.examples.infiniteVirtualList(),
		queryFn: async ({ pageParam }) => {
			await new Promise((resolve) => setTimeout(resolve, 200))
			const start = pageParam * PAGE_SIZE
			return FAKE_OPTIONS.slice(start, start + PAGE_SIZE)
		},
		initialPageParam: 0,
		getNextPageParam: (last, all) =>
			last.length < PAGE_SIZE ? undefined : all.length
	})
}
