import {
	type AdminGetUserSessionsData,
	type AdminListUsersData,
	adminGetUserChatStats,
	adminGetUserNotificationPreferences,
	adminGetUserPushRegistrations,
	adminGetUserSecuritySummary,
	adminGetUserSessions,
	adminListUsers
} from '@repo/sdk/gen'
import { queryOptions } from '@tanstack/react-query'
import { DEFAULT_LIST_LIMIT } from '@/lib/pagination'
import { makeQueryKeys } from '@/query/query-keys'

export function usersListQueryOptions(body: AdminListUsersData['body']) {
	return queryOptions({
		queryKey: makeQueryKeys.users.index(body),
		queryFn: (queryContext) =>
			adminListUsers({
				body,
				signal: queryContext.signal
			}),
		placeholderData: (prev) => prev
	})
}

/**
 * Fetches a single admin user by id. The backend has no get-by-id endpoint, so
 * the list endpoint is filtered to one id (`ids`-style read). Returns null when
 * no user matches.
 */
export function userDetailQueryOptions(userId: string) {
	return queryOptions({
		queryKey: makeQueryKeys.users.detail(userId),
		queryFn: async ({ signal }) => {
			const response = await adminListUsers({
				body: { filters: { ids: [userId] } },
				signal
			})
			return response.data[0] ?? null
		}
	})
}

export function userPushRegistrationsQueryOptions(userId: string) {
	return queryOptions({
		queryKey: makeQueryKeys.users.pushRegistrations(userId),
		queryFn: async ({ signal }) => {
			const response = await adminGetUserPushRegistrations({
				body: { filters: { userId } },
				signal
			})
			return response.data
		}
	})
}

export function userSessionsQueryOptions(
	userId: string,
	body: Omit<AdminGetUserSessionsData['body'], 'filters'> = {}
) {
	return queryOptions({
		queryKey: makeQueryKeys.users.sessions(userId, body),
		queryFn: ({ signal }) =>
			adminGetUserSessions({
				body: {
					limit: DEFAULT_LIST_LIMIT,
					filters: { userId },
					...body
				},
				signal
			}),
		placeholderData: (prev) => prev
	})
}

export function userChatStatsQueryOptions(userId: string) {
	return queryOptions({
		queryKey: makeQueryKeys.users.chatStats(userId),
		queryFn: async ({ signal }) => {
			const response = await adminGetUserChatStats({
				body: { filters: { userId } },
				signal
			})
			return response.data
		}
	})
}

export function userSecuritySummaryQueryOptions(userId: string) {
	return queryOptions({
		queryKey: makeQueryKeys.users.security(userId),
		queryFn: async ({ signal }) => {
			const response = await adminGetUserSecuritySummary({
				body: { filters: { userId } },
				signal
			})
			return response.data
		}
	})
}

export function userNotificationPreferencesQueryOptions(userId: string) {
	return queryOptions({
		queryKey: makeQueryKeys.users.notificationPreferences(userId),
		queryFn: async ({ signal }) => {
			const response = await adminGetUserNotificationPreferences({
				body: { filters: { userId } },
				signal
			})
			return response.data
		}
	})
}
