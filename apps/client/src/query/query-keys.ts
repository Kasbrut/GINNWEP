/**
 * Centralized query keys factory for type-safe query key management.
 * Each entity has its own namespace with standardized query key patterns.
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
		session: () => ['auth', 'session'] as const,
		socialProviders: () => ['auth', 'social-providers'] as const
	},
	ssrDemo: {
		summary: (language: string) => ['ssrDemo', 'summary', language] as const
	},
	examples: {
		options: (search: string) => ['examples', 'options', search] as const,
		infiniteVirtualList: () =>
			['examples', 'infinite-virtual-list'] as const
	},
	users: {
		me: () => ['users', 'me'] as const
	},
	chat: {
		conversation: (conversationId: string | undefined) =>
			['chat', 'conversations', 'by-id', conversationId] as const,
		conversationList: () => ['chat', 'conversations', 'list'] as const,
		/** Parent of the paged inbox views only — safe for bulk cache writes; the sibling search/unread-count caches under `conversationList` have different page shapes. */
		conversationListViews: () =>
			['chat', 'conversations', 'list', 'view'] as const,
		conversationListView: (view: string) =>
			['chat', 'conversations', 'list', 'view', view] as const,
		conversationSearchResults: (filters: {
			fromDate?: string
			query: string
			toDate?: string
		}) => ['chat', 'conversations', 'list', 'search', filters] as const,
		unreadCount: () =>
			['chat', 'conversations', 'list', 'unread-count'] as const,
		/** Sibling of the inbox subtree so realtime conversation invalidations never refetch/reorder the picker's frequency list while it is open. */
		frequentContacts: () => ['chat', 'frequent-contacts'] as const,
		userSearch: (query: string) => ['chat', 'user-search', query] as const,
		connectionToken: () => ['chat', 'connection-token'] as const,
		conversationSubscriptionToken: (conversationId: string | undefined) =>
			[
				'chat',
				'conversation-subscription-token',
				conversationId
			] as const,
		messages: (conversationId: string) =>
			[
				'chat',
				'conversations',
				'by-id',
				conversationId,
				'messages'
			] as const,
		messageSearch: (
			conversationId: string,
			filters: {
				fromDate?: string
				query: string
				toDate?: string
			}
		) =>
			[
				'chat',
				'conversations',
				'by-id',
				conversationId,
				'messages',
				'search',
				filters
			] as const,
		readers: (conversationId: string) =>
			[
				'chat',
				'conversations',
				'by-id',
				conversationId,
				'messages',
				'readers'
			] as const,
		messageReaders: (conversationId: string, messageId: string) =>
			[
				'chat',
				'conversations',
				'by-id',
				conversationId,
				'messages',
				'readers',
				messageId
			] as const,
		messageReactions: (conversationId: string, messageId: string) =>
			[
				'chat',
				'conversations',
				'by-id',
				conversationId,
				'messages',
				messageId,
				'reactions'
			] as const,
		messageReactionMutation: (conversationId: string) =>
			[
				'chat',
				'conversations',
				'by-id',
				conversationId,
				'messages',
				'reactions'
			] as const
	},
	chatbot: {
		conversation: (conversationId: string | undefined) =>
			['chatbot', 'conversations', 'by-id', conversationId] as const,
		conversationList: () => ['chatbot', 'conversations', 'list'] as const,
		conversationSearchResults: (query: string) =>
			['chatbot', 'conversations', 'list', 'search', query] as const,
		connectionToken: () => ['chatbot', 'connection-token'] as const,
		conversationSubscriptionToken: (conversationId: string | undefined) =>
			[
				'chatbot',
				'conversation-subscription-token',
				conversationId
			] as const
	},
	search: {
		all: () => ['search'] as const,
		query: (params: { q: string }) => ['search', 'query', params] as const
	},
	billing: {
		all: () => ['billing'] as const,
		entitlement: (featureKeys?: string[]) =>
			['billing', 'entitlement', featureKeys ?? null] as const,
		order: (orderId: string) => ['billing', 'order', orderId] as const,
		articles: (filters?: { codes?: string[] }) =>
			['billing', 'articles', filters ?? null] as const,
		previewQuote: (
			input: {
				priceCode: string
				quantity: number
				customerType: string
				country: string
				vatId?: string
				couponCode?: string
			} | null
		) => ['billing', 'preview-quote', input] as const,
		fiscalProfile: () => ['billing', 'fiscal-profile'] as const,
		plans: (filters?: { codes?: string[] }) =>
			['billing', 'plans', filters ?? null] as const,
		subscriptions: () => ['billing', 'subscriptions'] as const,
		subscription: (id: string) => ['billing', 'subscription', id] as const,
		previewUpgrade: (
			subscriptionId: string,
			targetPriceCode: string | null
		) =>
			[
				'billing',
				'preview-plan-upgrade',
				subscriptionId,
				targetPriceCode
			] as const,
		previewDowngrade: (
			subscriptionId: string,
			targetPriceCode: string | null
		) =>
			[
				'billing',
				'preview-plan-downgrade',
				subscriptionId,
				targetPriceCode
			] as const,
		paymentMethods: () => ['billing', 'payment-methods'] as const,
		orders: () => ['billing', 'orders'] as const,
		receipts: () => ['billing', 'receipts'] as const,
		receipt: (receiptId: string) =>
			['billing', 'receipt', receiptId] as const,
		previewFiscalProfile: (
			input: {
				customerType?: 'individual' | 'business'
				country?: string
				vatId?: string
			} | null
		) => ['billing', 'preview-fiscal-profile', input] as const
	}
} as const
