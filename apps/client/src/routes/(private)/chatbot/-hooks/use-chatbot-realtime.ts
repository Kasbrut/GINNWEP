import {
	type QueryClient,
	useQuery,
	useQueryClient
} from '@tanstack/react-query'
import { Centrifuge } from 'centrifuge'
import { useEffect, useRef, useState } from 'react'
import { useMe } from '@/hooks/use-me'
import { makeQueryKeys } from '@/query/query-keys'
import {
	patchConversationTitle,
	prependConversation,
	removeConversations
} from '@/routes/(private)/chatbot/-components/conversation-list/mutations'
import { useCloseConversation } from '@/routes/(private)/chatbot/-components/conversation-list/navigation'
import {
	bumpConversation,
	removeMessage,
	upsertRealtimeMessage
} from '@/routes/(private)/chatbot/-lib/message-cache'
import {
	parseConversationEvent,
	parsePersonalEvent
} from '@/routes/(private)/chatbot/-lib/realtime-events'
import {
	connectionTokenQueryOptions,
	conversationSubscriptionTokenQueryOptions,
	refreshConnectionToken,
	refreshConversationSubscriptionToken
} from '@/routes/(private)/chatbot/-query/query-options'

/**
 * Chatbot's own Centrifuge client (separate connection token from chat's). The
 * personal channel stays subscribed while the route is mounted; the conversation
 * channel follows the open thread. Delivery is best-effort, so a resubscribe
 * refetches the affected caches as the fallback for any gap.
 */
export function useChatbotRealtime(conversationId?: string) {
	const queryClient = useQueryClient()
	const currentUserId = useMe().id
	const closeConversation = useCloseConversation()
	const connectionQuery = useQuery(connectionTokenQueryOptions())
	const conversationSubscriptionQuery = useQuery(
		conversationSubscriptionTokenQueryOptions(conversationId)
	)
	const [centrifuge, setCentrifuge] = useState<Centrifuge | null>(null)

	/** Latest open-thread navigation for the long-lived personal subscription callback, without rebuilding the client on every conversation switch. */
	const navigationRef = useRef({ conversationId, closeConversation })
	useEffect(() => {
		navigationRef.current = { conversationId, closeConversation }
	})

	/** Per-conversation channels attach to this client below, so switching threads never rebuilds the websocket. */
	useEffect(() => {
		const connection = connectionQuery.data

		if (!connection) {
			return
		}

		const activeCentrifuge = new Centrifuge(connection.wsUrl, {
			token: connection.token,
			getToken: async () => (await refreshConnectionToken()).token
		})
		const subscription = activeCentrifuge.newSubscription(
			connection.channel,
			{
				token: connection.subscriptionToken,
				getToken: async () =>
					(await refreshConnectionToken()).subscriptionToken
			}
		)
		subscription.on('publication', (context) => {
			handlePersonalEvent(
				queryClient,
				currentUserId,
				navigationRef.current,
				context.data
			)
		})
		subscription.on('subscribed', () => {
			queryClient.invalidateQueries({
				queryKey: makeQueryKeys.chatbot.conversationList()
			})
		})
		subscription.subscribe()
		activeCentrifuge.connect()
		setCentrifuge(activeCentrifuge)

		return () => {
			setCentrifuge(null)
			activeCentrifuge.removeSubscription(subscription)
			activeCentrifuge.disconnect()
		}
	}, [connectionQuery.data, currentUserId, queryClient])

	useEffect(() => {
		const subscription = conversationSubscriptionQuery.data

		if (!(centrifuge && subscription)) {
			return
		}

		const activeSubscription = centrifuge.newSubscription(
			subscription.channel,
			{
				token: subscription.subscriptionToken,
				getToken: () =>
					refreshConversationSubscriptionToken(
						subscription.conversationId
					)
			}
		)
		activeSubscription.on('publication', (context) => {
			handleConversationEvent(
				queryClient,
				subscription.conversationId,
				context.data
			)
		})
		activeSubscription.on('subscribed', () => {
			/**
			 * Backfill on every subscribe: the conversation query and this
			 * subscription mount independently, so a message created in the
			 * load→subscribe gap is in neither the initial fetch nor any
			 * publication. A scoped refetch closes that window.
			 */
			queryClient.invalidateQueries({
				queryKey: makeQueryKeys.chatbot.conversation(
					subscription.conversationId
				)
			})
		})
		activeSubscription.subscribe()

		return () => {
			centrifuge.removeSubscription(activeSubscription)
		}
	}, [centrifuge, conversationSubscriptionQuery.data, queryClient])
}

function handlePersonalEvent(
	queryClient: QueryClient,
	currentUserId: string,
	navigation: { conversationId?: string; closeConversation: () => void },
	data: unknown
) {
	const event = parsePersonalEvent(data)

	if (!event) {
		return
	}

	switch (event.type) {
		case 'conversation:created':
			prependConversation(queryClient, {
				id: event.id,
				userId: currentUserId,
				title: event.title,
				createdAt: event.createdAt,
				updatedAt: event.updatedAt
			})
			return
		case 'conversation:renamed':
			patchConversationTitle(queryClient, event.id, event.title)
			return
		case 'conversation:updated':
			// A conversation on an unloaded page can't be reordered in place; refetch
			// the list so its new activity ordering isn't silently lost.
			if (!bumpConversation(queryClient, event.id, event.lastMessageAt)) {
				queryClient.invalidateQueries({
					queryKey: makeQueryKeys.chatbot.conversationList()
				})
			}
			return
		case 'conversation:deleted':
			// Navigate away first: dropping the by-id detail while the thread still
			// observes it would refetch the just-deleted conversation (404 flash).
			if (navigation.conversationId === event.id) {
				navigation.closeConversation()
			}
			removeConversations(queryClient, [event.id])
			return
		default:
			return
	}
}

function handleConversationEvent(
	queryClient: QueryClient,
	conversationId: string,
	data: unknown
) {
	const event = parseConversationEvent(data)

	if (!event) {
		return
	}

	if (event.type === 'message:created') {
		upsertRealtimeMessage(queryClient, {
			id: event.id,
			conversationId: event.conversationId,
			role: event.role,
			content: event.content,
			createdAt: event.createdAt,
			images: event.images,
			deletedAt: null,
			canEdit: event.role === 'user',
			canRetry: event.role === 'assistant'
		})
		return
	}

	removeMessage(queryClient, conversationId, event.id)
}
