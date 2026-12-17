/**
 * Centralized query keys factory for type-safe query key management.
 * Each entity has its own namespace with standardized query key patterns.
 *
 * Queries are defined by `queryOptions` factories that consume these keys —
 * shared reads in `lib/query-options.ts`, feature reads in
 * `modules/<feature>/query/query-options.ts`, route-scoped reads in the
 * route's `-query/query-options.ts`.
 *
 * @example
 * ```typescript
 * // Basic definition
 * const makeQueryKeys = {
 *   users: {
 *     all: () => ['users'] as const,
 *     index: (filters?: Record<string, unknown>) => ['users', 'index', filters] as const,
 *     show: (id: string) => ['users', id] as const
 *   }
 * } as const
 *
 * // Query — factory built on these keys
 * const userQuery = useQuery(userQueryOptions('123'))
 *
 * // Query with filters
 * const filteredUsers = useQuery(
 *   usersListQueryOptions({ status: 'active', role: 'admin' })
 * )
 *
 * // Mutation — manual mutationFn, body typed from Api*Data['body']
 * const updateUser = useMutation({
 *   mutationFn: (body: ApiUsersUpdateMeData['body']) =>
 *     apiUsersUpdateMe({ body }),
 *   onSuccess: () =>
 *     queryClient.invalidateQueries({ queryKey: makeQueryKeys.users.all() })
 * })
 *
 * // Invalidate all user queries (array prefix matching)
 * queryClient.invalidateQueries({ queryKey: makeQueryKeys.users.all() })
 *
 * // Invalidate one filtered list
 * queryClient.invalidateQueries({
 *   queryKey: makeQueryKeys.users.index({ status: 'active' })
 * })
 *
 * // Prefetch / SSR ensure
 * queryClient.ensureQueryData(userQueryOptions('123'))
 * ```
 */
export const makeQueryKeys = {
	auth: {
		all: () => ['auth'] as const,
		accounts: () => ['auth', 'accounts'] as const,
		session: () => ['auth', 'session'] as const,
		sessionsAll: () => ['auth', 'sessions'] as const,
		sessions: (body: Record<string, unknown>) =>
			['auth', 'sessions', body] as const,
		authenticatorsAll: () => ['auth', 'totp-authenticators'] as const,
		authenticators: (body: Record<string, unknown>) =>
			['auth', 'totp-authenticators', body] as const,
		passkeys: () => ['auth', 'passkeys'] as const,
		socialProviders: () => ['auth', 'social-providers'] as const
	},
	users: {
		all: () => ['users'] as const,
		index: (filters?: Record<string, unknown>) =>
			['users', 'index', filters] as const,
		detail: (userId: string) => ['users', 'detail', userId] as const,
		security: (userId: string) =>
			['users', 'detail', userId, 'security'] as const,
		chatStats: (userId: string) =>
			['users', 'detail', userId, 'chat-stats'] as const,
		pushRegistrations: (userId: string) =>
			['users', 'detail', userId, 'push-registrations'] as const,
		notificationPreferences: (userId: string) =>
			['users', 'detail', userId, 'notification-preferences'] as const,
		sessions: (userId: string, body: Record<string, unknown>) =>
			['users', 'detail', userId, 'sessions', body] as const
	},
	admins: {
		all: () => ['admins'] as const,
		me: () => ['admins', 'me'] as const,
		index: (filters?: Record<string, unknown>) =>
			['admins', 'index', filters] as const
	},
	exports: {
		detail: (id: string) => ['exports', 'detail', id] as const
	}
} as const
