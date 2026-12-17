import type { ChatConversation } from '@repo/sdk/gen'
import {
	type QueryClient,
	useQuery,
	useQueryClient
} from '@tanstack/react-query'
import { Centrifuge } from 'centrifuge'
import { useEffect, useRef, useState } from 'react'
import { useMe } from '@/hooks/use-me'
import { invalidateChatConversations } from '@/modules/chat/lib/cache'
import { removeMessages } from '@/modules/chat/lib/message-cache'
import {
	flushMessageCreations,
	flushMessageRefreshes,
	getUnconfirmedOwnReadIds,
	markMessagesRead
} from '@/modules/chat/lib/realtime-reconcile'
import {
	connectionTokenQueryOptions,
	conversationSubscriptionTokenQueryOptions,
	refreshConnectionToken,
	refreshConversationSubscriptionToken
} from '@/modules/chat/query/query-options'
import { makeQueryKeys } from '@/query/query-keys'

interface ChatRealtimePayload {
	conversationId?: string
	id?: string
	lastReadMessageId?: string
	messageId?: string
	readerId?: string
}

interface ChatRealtimeEvent {
	conversationId?: string
	messageId?: string
	payload: ChatRealtimePayload
	type?: string
}

/** Per-conversation batch window: created and targeted-refresh ids collected across a 60ms burst, then re-read in one request each. */
interface PendingRefresh {
	creationIds: Set<string>
	refreshIds: Set<string>
	timer: number
}

export function useChatRealtime(conversationId?: string) {
	const queryClient = useQueryClient()
	const currentUserId = useMe().id
	const connectionQuery = useQuery(connectionTokenQueryOptions())
	const conversationSubscriptionQuery = useQuery(
		conversationSubscriptionTokenQueryOptions(conversationId)
	)
	const [centrifuge, setCentrifuge] = useState<Centrifuge | null>(null)
	const pendingTargetedRefreshesRef = useRef<Map<string, PendingRefresh>>(
		new Map()
	)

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
			handleRealtimeEvent(
				queryClient,
				pendingTargetedRefreshesRef.current,
				currentUserId,
				context.data
			)
		})
		subscription.on('subscribed', () => {
			invalidateChatConversations(queryClient)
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
			handleRealtimeEvent(
				queryClient,
				pendingTargetedRefreshesRef.current,
				currentUserId,
				context.data,
				subscription.conversationId
			)
		})
		activeSubscription.on('subscribed', () => {
			invalidateChatConversations(queryClient)
			/**
			 * Backfill on every subscribe, including the first: the messages
			 * query and this subscription mount independently, so a message
			 * created in the load→subscribe gap is in neither the initial
			 * fetch nor any publication. A scoped refetch closes that window.
			 */
			queryClient.invalidateQueries({
				queryKey: makeQueryKeys.chat.messages(
					subscription.conversationId
				)
			})
		})
		activeSubscription.subscribe()

		return () => {
			centrifuge.removeSubscription(activeSubscription)
		}
	}, [
		centrifuge,
		conversationSubscriptionQuery.data,
		currentUserId,
		queryClient
	])

	useEffect(
		() => () => {
			for (const pending of pendingTargetedRefreshesRef.current.values()) {
				window.clearTimeout(pending.timer)
			}
			pendingTargetedRefreshesRef.current.clear()
		},
		[]
	)
}

function decodeChatRealtimeEvent(data: unknown): ChatRealtimeEvent {
	const event = typeof data === 'object' && data !== null ? data : {}
	const nestedPayload = getObjectValue(event, 'data')
	const payloadSource =
		typeof nestedPayload === 'object' && nestedPayload !== null
			? nestedPayload
			: event
	const payload = {
		conversationId: getStringValue(payloadSource, 'conversationId'),
		id: getStringValue(payloadSource, 'id'),
		lastReadMessageId: getStringValue(payloadSource, 'lastReadMessageId'),
		messageId: getStringValue(payloadSource, 'messageId'),
		readerId: getStringValue(payloadSource, 'readerId')
	}

	return {
		conversationId: payload.conversationId,
		messageId: payload.messageId ?? payload.id,
		payload,
		type: getStringValue(event, 'type')
	}
}

function getObjectValue(source: object, key: string) {
	return Object.getOwnPropertyDescriptor(source, key)?.value
}

function getStringValue(source: object, key: string) {
	const value = getObjectValue(source, key)
	return typeof value === 'string' ? value : undefined
}

function handleRealtimeEvent(
	queryClient: QueryClient,
	pendingTargetedRefreshes: Map<string, PendingRefresh>,
	currentUserId: string,
	data: unknown,
	fallbackConversationId?: string
) {
	const event = decodeChatRealtimeEvent(data)

	if (event.conversationId && event.type === 'conversation:deleted-for-me') {
		queryClient.removeQueries({
			queryKey: makeQueryKeys.chat.conversation(event.conversationId)
		})
		invalidateChatConversations(queryClient)
		return
	}

	if (event.type?.startsWith('conversation:')) {
		/** Conversation-typed events (rename, membership, settings) change the open thread's detail, which is a separate child of the narrowed inbox key. */
		if (event.conversationId) {
			queryClient.invalidateQueries({
				exact: true,
				queryKey: makeQueryKeys.chat.conversation(event.conversationId)
			})
		}
		invalidateChatConversations(queryClient)
		return
	}

	const conversationId = event.conversationId ?? fallbackConversationId

	if (!conversationId) {
		return
	}

	/** Message events that change inbox previews, ordering, or unread counts must refresh the inbox even for threads that were never opened; the targeted thread writes below run only once a thread cache exists. */
	if (messageEventTouchesInbox(event.type)) {
		invalidateChatConversations(queryClient)
	}

	if (
		!queryClient.getQueryState(makeQueryKeys.chat.messages(conversationId))
	) {
		return
	}

	reconcileThreadMessages(
		queryClient,
		pendingTargetedRefreshes,
		currentUserId,
		event,
		conversationId
	)
}

/** Smallest safe cache updates for an open thread: targeted writes/re-reads per message event, falling back to a scoped thread refetch only when a creation can't be resolved by id. */
function reconcileThreadMessages(
	queryClient: QueryClient,
	pendingTargetedRefreshes: Map<string, PendingRefresh>,
	currentUserId: string,
	event: ChatRealtimeEvent,
	conversationId: string
) {
	switch (event.type) {
		case 'message:deleted-for-me':
			if (event.messageId) {
				removeMessages(queryClient, conversationId, [event.messageId])
				return
			}
			break
		case 'message:deleted':
		case 'message:updated':
			if (event.messageId) {
				enqueueMessageRefresh(
					queryClient,
					pendingTargetedRefreshes,
					conversationId,
					event.messageId
				)
				return
			}
			break
		case 'message:media-ready':
		case 'message:reaction-updated':
			if (event.messageId) {
				if (event.type === 'message:reaction-updated') {
					queryClient.invalidateQueries({
						queryKey: makeQueryKeys.chat.messageReactions(
							conversationId,
							event.messageId
						)
					})
				}
				enqueueMessageRefresh(
					queryClient,
					pendingTargetedRefreshes,
					conversationId,
					event.messageId
				)
				return
			}
			break
		case 'message:read':
			if (event.payload.lastReadMessageId) {
				reconcileReadReceipts(
					queryClient,
					pendingTargetedRefreshes,
					currentUserId,
					conversationId,
					event.payload.lastReadMessageId,
					event.payload.readerId
				)
				return
			}
			break
		default:
			break
	}

	/** A creation we can resolve by id joins the batch window; anything else (or a creation without an id) triggers a scoped thread refetch. */
	if (event.type === 'message:created' && event.messageId) {
		enqueueMessageCreation(
			queryClient,
			pendingTargetedRefreshes,
			conversationId,
			event.messageId
		)
		return
	}

	queryClient.invalidateQueries({
		queryKey: makeQueryKeys.chat.messages(conversationId)
	})
}

/**
 * The server broadcasts every advancing read, including the reader's own echo, which carries no receipt news.
 * A direct peer's read flips own receipts in place; one group member's read doesn't make a message 'read'
 * (every recipient must have read it), so unconfirmed own messages are re-read for the authoritative status.
 */
function reconcileReadReceipts(
	queryClient: QueryClient,
	pendingTargetedRefreshes: Map<string, PendingRefresh>,
	currentUserId: string,
	conversationId: string,
	lastReadMessageId: string,
	readerId: string | undefined
) {
	if (readerId === currentUserId) {
		return
	}

	const conversation = queryClient.getQueryData<ChatConversation>(
		makeQueryKeys.chat.conversation(conversationId)
	)

	if (conversation?.type === 'direct') {
		markMessagesRead(queryClient, conversationId, lastReadMessageId)
	} else {
		for (const messageId of getUnconfirmedOwnReadIds(
			queryClient,
			conversationId,
			lastReadMessageId
		)) {
			enqueueMessageRefresh(
				queryClient,
				pendingTargetedRefreshes,
				conversationId,
				messageId
			)
		}
	}

	/** A read advances who has seen every message up to it, so refresh any open "seen by" list without refetching the whole thread. */
	queryClient.invalidateQueries({
		queryKey: makeQueryKeys.chat.readers(conversationId)
	})
}

/** Message events whose effects (last-message preview, ordering, unread count) surface in the inbox and must refresh it regardless of whether the thread is open. */
function messageEventTouchesInbox(type: string | undefined) {
	return (
		type === 'message:created' ||
		type === 'message:deleted' ||
		type === 'message:deleted-for-me' ||
		type === 'message:updated' ||
		type === 'message:read'
	)
}

/** A newly created message id joins the batch window so a burst of creations is re-read (and appended) in one request instead of one fetch each. */
function enqueueMessageCreation(
	queryClient: QueryClient,
	pendingTargetedRefreshes: Map<string, PendingRefresh>,
	conversationId: string,
	messageId: string
) {
	getPendingRefresh(
		queryClient,
		pendingTargetedRefreshes,
		conversationId
	).creationIds.add(messageId)
}

/** A targeted message id (edit, delete, media/reaction update) joins the batch window so a burst is re-read in one request instead of one fetch each. */
function enqueueMessageRefresh(
	queryClient: QueryClient,
	pendingTargetedRefreshes: Map<string, PendingRefresh>,
	conversationId: string,
	messageId: string
) {
	getPendingRefresh(
		queryClient,
		pendingTargetedRefreshes,
		conversationId
	).refreshIds.add(messageId)
}

/** Opens (or reuses) the 60ms batch window for a conversation; on close it flushes creations and targeted refreshes in one request each. */
function getPendingRefresh(
	queryClient: QueryClient,
	pendingTargetedRefreshes: Map<string, PendingRefresh>,
	conversationId: string
) {
	const pending = pendingTargetedRefreshes.get(conversationId)

	if (pending) {
		return pending
	}

	const creationIds = new Set<string>()
	const refreshIds = new Set<string>()
	const timer = window.setTimeout(() => {
		pendingTargetedRefreshes.delete(conversationId)
		flushMessageRefreshes(
			queryClient,
			conversationId,
			Array.from(refreshIds)
		)
		flushMessageCreations(
			queryClient,
			conversationId,
			Array.from(creationIds)
		)
	}, 60)
	const entry = { creationIds, refreshIds, timer }
	pendingTargetedRefreshes.set(conversationId, entry)
	return entry
}
