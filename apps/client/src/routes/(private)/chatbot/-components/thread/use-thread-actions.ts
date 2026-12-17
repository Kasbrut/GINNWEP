import {
	type ChatbotMessage,
	chatbotGetConversation,
	chatbotStreamEditMessage,
	chatbotStreamMessage,
	chatbotStreamRetryMessage
} from '@repo/sdk/gen'
import { getErrorCode, raise } from '@repo/ui/utils'
import { useQueryClient } from '@tanstack/react-query'
import {
	createContext,
	createElement,
	type ReactNode,
	useContext,
	useEffect,
	useRef,
	useState
} from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import { makeQueryKeys } from '@/query/query-keys'
import { patchConversationTitle } from '@/routes/(private)/chatbot/-components/conversation-list/mutations'
import {
	adoptAssistantMessageId,
	appendMessage,
	buildAssistantPlaceholder,
	buildOptimisticUserMessage,
	bumpConversation,
	dropLastAssistantMessage,
	finalizeAssistantMessage,
	isOptimisticId,
	newOptimisticId,
	reconcileConversationMessages,
	removeMessage,
	restoreConversation,
	snapshotConversation,
	truncateFromMessage
} from '@/routes/(private)/chatbot/-lib/message-cache'
import { consumeChatbotStream } from '@/routes/(private)/chatbot/-lib/stream'

export type ChatbotStreamState =
	| { status: 'idle' }
	| { status: 'streaming'; messageId: string; text: string }
	| { status: 'error'; message: string; retry: () => void }
	| { status: 'unavailable' }

export interface ChatbotEditTarget {
	messageId: string
	content: string
	images: ChatbotMessage['images']
}

interface ThreadActionsValue {
	streamState: ChatbotStreamState
	editTarget: ChatbotEditTarget | null
	enterEdit: (message: ChatbotMessage) => void
	cancelEdit: () => void
	sendMessage: (input: {
		content: string
		imageAssetIds: string[]
		images: ChatbotMessage['images']
	}) => void
	editMessage: (input: { content: string }) => void
	retryMessage: () => void
	stopStreaming: () => void
}

const ThreadActionsContext = createContext<ThreadActionsValue | null>(null)

/**
 * Owns the single active stream for the open conversation: one `AbortController`,
 * optimistic cache writes with snapshot rollback, and the live `streamState` the
 * thread renders. Centrifugo `message:created`/`message:deleted` reconcile the cache;
 * because realtime is best-effort (and absent in some environments), a surgical
 * post-stream reconcile is the fallback that gives the sent turn its server id and
 * canEdit/canRetry so Edit/Retry work without a refresh.
 */
export function ThreadActionsProvider(props: {
	children: ReactNode
	conversationId: string
}) {
	const translation = useTranslation()
	const queryClient = useQueryClient()
	const controllerRef = useRef<AbortController | null>(null)
	const reconcileControllerRef = useRef<AbortController | null>(null)
	const [editState, setEditState] = useState<{
		conversationId: string
		target: ChatbotEditTarget | null
	}>({ conversationId: props.conversationId, target: null })
	const [streamStore, setStreamStore] = useState<{
		conversationId: string
		state: ChatbotStreamState
	}>({
		conversationId: props.conversationId,
		state: { status: 'idle' } as const
	})

	// Editing and streamed state are scoped to the open conversation; switching
	// threads abandons the edit and hides a stream still settling on the other.
	if (editState.conversationId !== props.conversationId) {
		setEditState({ conversationId: props.conversationId, target: null })
	}

	const streamState =
		streamStore.conversationId === props.conversationId
			? streamStore.state
			: ({ status: 'idle' } as const)

	// Switching conversation or unmounting aborts the in-flight stream; the backend
	// keeps the user message and discards the partial reply, so the abort path
	// reconciles it. The cleanup reads only the ref, but the conversation id must
	// stay a dependency so the abort fires on switch, not just on unmount.
	// biome-ignore lint/correctness/useExhaustiveDependencies: conversation id gates the cleanup, not the effect body.
	useEffect(
		() => () => {
			controllerRef.current?.abort()
			reconcileControllerRef.current?.abort()
		},
		[props.conversationId]
	)

	function setStream(conversationId: string, state: ChatbotStreamState) {
		setStreamStore({ conversationId, state })
	}

	async function runStream(run: {
		conversationId: string
		streamFn: (signal: AbortSignal) => Promise<unknown>
		onFirstFrame: (messageId: string) => void
		onFinalize: (final: { messageId: string; text: string }) => void
		onAbort: (insertedAssistantId: string | null) => void
		recover: (failure: {
			phase: 'before-stream' | 'after-stream'
			insertedAssistantId: string | null
		}) => () => void
	}) {
		const controller = new AbortController()
		controllerRef.current?.abort()
		controllerRef.current = controller

		setStream(run.conversationId, {
			status: 'streaming',
			messageId: '',
			text: ''
		})

		let insertedAssistantId: string | null = null
		let lastProgress: { messageId: string; text: string } | null = null
		let streamObtained = false
		try {
			const raw = await run.streamFn(controller.signal)
			streamObtained = true
			/** `parseAs: 'stream'` types the SDK response as `unknown`, so narrow it here rather than casting. */
			const stream =
				raw instanceof ReadableStream
					? raw
					: raise(
							'Chatbot stream did not return a readable byte stream'
						)
			await consumeChatbotStream({
				stream,
				onProgress: (progress) => {
					if (insertedAssistantId !== progress.messageId) {
						insertedAssistantId = progress.messageId
						run.onFirstFrame(progress.messageId)
					}
					lastProgress = progress
					setStream(run.conversationId, {
						status: 'streaming',
						messageId: progress.messageId,
						text: progress.text
					})
				}
			})
			if (lastProgress) {
				run.onFinalize(lastProgress)
				setStream(run.conversationId, { status: 'idle' } as const)
			} else {
				// The stream closed without a single frame: no assistant reply was
				// persisted, so recover as a mid-stream failure instead of stranding
				// the placeholder and leaving the thread stuck idle.
				const retry = run.recover({
					phase: 'after-stream',
					insertedAssistantId
				})
				applyFailure(run.conversationId, undefined, retry)
			}
		} catch (error) {
			if (controller.signal.aborted) {
				run.onAbort(insertedAssistantId)
				setStream(run.conversationId, { status: 'idle' } as const)
			} else {
				const retry = run.recover({
					phase: streamObtained ? 'after-stream' : 'before-stream',
					insertedAssistantId
				})
				applyFailure(run.conversationId, error, retry)
			}
		} finally {
			if (controllerRef.current === controller) {
				controllerRef.current = null
			}
		}
	}

	function applyFailure(
		conversationId: string,
		error: unknown,
		retry: () => void
	) {
		const code = getErrorCode(error)
		if (code === 'llm_not_configured') {
			setStream(conversationId, { status: 'unavailable' })
			return
		}
		if (code === 'message_not_editable') {
			toast.error(translation.t('chatbot:thread.edit_unavailable'))
			queryClient.invalidateQueries({
				queryKey: makeQueryKeys.chatbot.conversation(conversationId)
			})
			setStream(conversationId, { status: 'idle' } as const)
			return
		}
		setStream(conversationId, {
			status: 'error',
			message: translation.t('chatbot:thread.stream_error'),
			retry
		})
	}

	/**
	 * The streamed text is written to cache directly. The `message:created` event is
	 * the authoritative arrival signal, but realtime is best-effort (and absent in some
	 * environments), so the detail is also polled and reconciled surgically once the
	 * stream closes — swapping the optimistic user turn for its server record and
	 * refreshing canEdit/canRetry, so Edit/Retry appear without a page refresh. The
	 * messages are never refetched wholesale here, which would clobber the reconciled
	 * thread.
	 */
	function finalizeStream(
		conversationId: string,
		final: { messageId: string; text: string }
	) {
		finalizeAssistantMessage(queryClient, conversationId, final)
		bumpConversation(queryClient, conversationId)
		reconcileAfterStream(conversationId)
	}

	async function reconcileAfterStream(conversationId: string) {
		reconcileControllerRef.current?.abort()
		const controller = new AbortController()
		reconcileControllerRef.current = controller

		for (
			let attempt = 0;
			attempt < 3 && !controller.signal.aborted;
			attempt++
		) {
			// A thrown fetch is the case that most needs another pass, so it counts
			// as unsettled and keeps the loop going rather than abandoning the swap.
			let settled = false
			try {
				settled = await reconcileOnce(conversationId, controller.signal)
			} catch {
				settled = false
			}
			if (settled) {
				break
			}
			if (attempt < 2) {
				await abortableDelay(1000, controller.signal)
			}
		}

		if (reconcileControllerRef.current === controller) {
			reconcileControllerRef.current = null
		}
	}

	/**
	 * One reconcile pass. Settled — polling stops — once the optimistic user turn
	 * has been swapped for its server record (nothing left to reconcile) and, for a
	 * brand-new conversation, its auto-title has landed. Title presence alone is not
	 * proof the just-sent turn was persisted, so it never short-circuits the swap.
	 */
	async function reconcileOnce(conversationId: string, signal: AbortSignal) {
		const response = await chatbotGetConversation({
			body: { data: { conversationId } },
			signal
		})
		reconcileConversationMessages(queryClient, response.data)
		const cached = snapshotConversation(queryClient, conversationId)
		if (
			cached &&
			cached.conversation.title === null &&
			response.data.conversation.title
		) {
			patchConversationTitle(
				queryClient,
				conversationId,
				response.data.conversation.title
			)
		}
		const pendingUserTurn = cached?.messages.some(
			(message) => isOptimisticId(message.id) && message.role === 'user'
		)
		return Boolean(response.data.conversation.title) && !pendingUserTurn
	}

	function runSend(input: {
		content: string
		imageAssetIds: string[]
		images: ChatbotMessage['images']
	}) {
		const conversationId = props.conversationId
		const snapshot = snapshotConversation(queryClient, conversationId)
		// Cancel only when the detail is already cached; cancelling an in-flight
		// initial fetch would strand a thread whose history has not loaded yet.
		if (snapshot) {
			queryClient.cancelQueries({
				queryKey: makeQueryKeys.chatbot.conversation(conversationId)
			})
		}
		const placeholderId = newOptimisticId()
		appendMessage(
			queryClient,
			conversationId,
			buildOptimisticUserMessage({
				conversationId,
				content: input.content,
				images: input.images
			})
		)
		appendMessage(
			queryClient,
			conversationId,
			buildAssistantPlaceholder({
				conversationId,
				messageId: placeholderId
			})
		)

		runStream({
			conversationId,
			streamFn: (signal) =>
				chatbotStreamMessage({
					body: {
						data: {
							conversationId,
							content: input.content,
							imageAssetIds:
								input.imageAssetIds.length > 0
									? input.imageAssetIds
									: undefined
						}
					},
					parseAs: 'stream',
					signal
				}),
			onFirstFrame: (messageId) =>
				adoptAssistantMessageId(
					queryClient,
					conversationId,
					placeholderId,
					messageId
				),
			onFinalize: (final) => finalizeStream(conversationId, final),
			onAbort: (assistantId) => {
				removeMessage(queryClient, conversationId, placeholderId)
				if (assistantId) {
					removeMessage(queryClient, conversationId, assistantId)
				}
				queryClient.invalidateQueries({
					queryKey: makeQueryKeys.chatbot.conversation(conversationId)
				})
			},
			// The backend persists the user message before streaming, so the send
			// failure path is asymmetric: a failure BEFORE a stream was obtained never
			// touched it (roll back the snapshot; retry re-sends), while a failure
			// AFTER the stream started leaves that user turn persisted — keep it, drop
			// only the assistant placeholder, and retry through the retry endpoint,
			// which regenerates from the same turn (re-sending would duplicate it).
			recover: (failure) => {
				if (failure.phase === 'before-stream') {
					restoreConversation(queryClient, conversationId, snapshot)
					return () => runSend(input)
				}
				removeMessage(queryClient, conversationId, placeholderId)
				if (failure.insertedAssistantId) {
					removeMessage(
						queryClient,
						conversationId,
						failure.insertedAssistantId
					)
				}
				// The user turn was persisted before streaming; reconcile it so the
				// optimistic row gains its server id and Edit/Retry even though the
				// reply failed (covers the no-frame close and a mid-stream error).
				reconcileAfterStream(conversationId)
				return () => runRetry()
			}
		})
	}

	function runEdit(input: {
		messageId: string
		content: string
		images: ChatbotMessage['images']
	}) {
		const conversationId = props.conversationId
		queryClient.cancelQueries({
			queryKey: makeQueryKeys.chatbot.conversation(conversationId)
		})
		const snapshot = snapshotConversation(queryClient, conversationId)
		const placeholderId = newOptimisticId()
		truncateFromMessage(queryClient, conversationId, input.messageId)
		appendMessage(
			queryClient,
			conversationId,
			buildOptimisticUserMessage({
				conversationId,
				content: input.content,
				images: input.images
			})
		)
		appendMessage(
			queryClient,
			conversationId,
			buildAssistantPlaceholder({
				conversationId,
				messageId: placeholderId
			})
		)

		runStream({
			conversationId,
			// Editing is text-only; omitting `imageAssetIds` keeps the message's
			// original images (the backend's keep branch).
			streamFn: (signal) =>
				chatbotStreamEditMessage({
					body: {
						data: {
							messageId: input.messageId,
							content: input.content
						}
					},
					parseAs: 'stream',
					signal
				}),
			onFirstFrame: (messageId) =>
				adoptAssistantMessageId(
					queryClient,
					conversationId,
					placeholderId,
					messageId
				),
			onFinalize: (final) => finalizeStream(conversationId, final),
			onAbort: () =>
				restoreConversation(queryClient, conversationId, snapshot),
			// Edit rewinds commit server-side only on success, so a failure in either
			// phase leaves the conversation untouched — full rollback stays correct.
			recover: () => {
				restoreConversation(queryClient, conversationId, snapshot)
				return () => runEdit(input)
			}
		})
	}

	function runRetry() {
		const conversationId = props.conversationId
		queryClient.cancelQueries({
			queryKey: makeQueryKeys.chatbot.conversation(conversationId)
		})
		const snapshot = snapshotConversation(queryClient, conversationId)
		const placeholderId = newOptimisticId()
		dropLastAssistantMessage(queryClient, conversationId)
		appendMessage(
			queryClient,
			conversationId,
			buildAssistantPlaceholder({
				conversationId,
				messageId: placeholderId
			})
		)

		runStream({
			conversationId,
			streamFn: (signal) =>
				chatbotStreamRetryMessage({
					body: { data: { conversationId } },
					parseAs: 'stream',
					signal
				}),
			onFirstFrame: (messageId) =>
				adoptAssistantMessageId(
					queryClient,
					conversationId,
					placeholderId,
					messageId
				),
			onFinalize: (final) => finalizeStream(conversationId, final),
			onAbort: () =>
				restoreConversation(queryClient, conversationId, snapshot),
			// Retry rewinds commit server-side only on success, so a failure in either
			// phase leaves the conversation untouched — full rollback stays correct.
			recover: () => {
				restoreConversation(queryClient, conversationId, snapshot)
				return () => runRetry()
			}
		})
	}

	const value: ThreadActionsValue = {
		streamState,
		editTarget: editState.target,
		enterEdit: (message) =>
			setEditState((current) => ({
				...current,
				target: {
					content: message.content,
					images: message.images,
					messageId: message.id
				}
			})),
		cancelEdit: () =>
			setEditState((current) => ({ ...current, target: null })),
		sendMessage: (input) => {
			if (streamState.status !== 'streaming') {
				runSend(input)
			}
		},
		editMessage: (input) => {
			const target = editState.target
			if (streamState.status !== 'streaming' && target) {
				runEdit({
					messageId: target.messageId,
					content: input.content,
					images: target.images
				})
			}
		},
		retryMessage: () => {
			if (streamState.status !== 'streaming') {
				runRetry()
			}
		},
		stopStreaming: () => controllerRef.current?.abort()
	}

	return createElement(
		ThreadActionsContext.Provider,
		{ value },
		props.children
	)
}

export function useThreadActions() {
	const context = useContext(ThreadActionsContext)

	if (!context) {
		throw new Error(
			'useThreadActions must be used inside ThreadActionsProvider'
		)
	}

	return context
}

function abortableDelay(ms: number, signal: AbortSignal) {
	return new Promise<void>((resolve) => {
		const timer = setTimeout(resolve, ms)
		signal.addEventListener(
			'abort',
			() => {
				clearTimeout(timer)
				resolve()
			},
			{ once: true }
		)
	})
}
