import {
	type BackofficeAuthListSessionsData,
	type BackofficeAuthListTotpAuthenticatorsData,
	backofficeAuthListPasskeys,
	backofficeAuthListSessions,
	backofficeAuthListSocialAccounts,
	backofficeAuthListTotpAuthenticators
} from '@repo/sdk/gen'
import { zBackofficeAuthListPasskeysData } from '@repo/sdk/zod'
import { raise, zodNumberMaxValue } from '@repo/ui/utils'
import { queryOptions } from '@tanstack/react-query'
import { DEFAULT_LIST_LIMIT } from '@/lib/pagination'
import { makeQueryKeys } from '@/query/query-keys'

const PASSKEYS_LIST_LIMIT =
	zodNumberMaxValue(zBackofficeAuthListPasskeysData.shape.body.shape.limit) ??
	raise('Passkeys SDK schema is missing the page limit')

export function socialAccountsQueryOptions() {
	return queryOptions({
		queryKey: makeQueryKeys.auth.accounts(),
		queryFn: async ({ signal }) => {
			const response = await backofficeAuthListSocialAccounts({ signal })
			return response.data
		}
	})
}

export function twoFactorAuthenticatorsQueryOptions(
	body: BackofficeAuthListTotpAuthenticatorsData['body'] = {}
) {
	return queryOptions({
		queryKey: makeQueryKeys.auth.authenticators(body),
		queryFn: async ({ signal }) => {
			const response = await backofficeAuthListTotpAuthenticators({
				body: { limit: DEFAULT_LIST_LIMIT, ...body },
				signal
			})
			return response.data
		}
	})
}

export function passwordFormAuthenticatorsQueryOptions(
	body: BackofficeAuthListTotpAuthenticatorsData['body'] = {}
) {
	return queryOptions({
		queryKey: makeQueryKeys.auth.authenticators(body),
		queryFn: async ({ signal }) => {
			const response = await backofficeAuthListTotpAuthenticators({
				body: { limit: DEFAULT_LIST_LIMIT, ...body },
				signal
			})
			return response.data
		}
	})
}

export function totpPasswordAuthenticatorsQueryOptions(
	body: BackofficeAuthListTotpAuthenticatorsData['body'] = {}
) {
	return queryOptions({
		queryKey: makeQueryKeys.auth.authenticators(body),
		queryFn: async ({ signal }) => {
			const response = await backofficeAuthListTotpAuthenticators({
				body: { limit: DEFAULT_LIST_LIMIT, ...body },
				signal
			})
			return response.data
		}
	})
}

export function passkeysQueryOptions() {
	return queryOptions({
		queryKey: makeQueryKeys.auth.passkeys(),
		queryFn: async ({ signal }) => {
			const response = await backofficeAuthListPasskeys({
				body: { limit: PASSKEYS_LIST_LIMIT },
				signal
			})
			return response.data
		}
	})
}

export function activeSessionsQueryOptions(
	body: BackofficeAuthListSessionsData['body'] = {}
) {
	return queryOptions({
		queryKey: makeQueryKeys.auth.sessions(body),
		queryFn: async ({ signal }) => {
			const response = await backofficeAuthListSessions({
				body: {
					limit: DEFAULT_LIST_LIMIT,
					filters: { status: ['active'] },
					...body
				},
				signal
			})
			return response.data
		}
	})
}
