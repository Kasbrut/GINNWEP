import {
	type WebPushGetVapidPublicKeyError,
	type WebPushSubscribeError,
	type WebPushUnsubscribeError,
	webPushGetVapidPublicKey,
	webPushSubscribe,
	webPushUnsubscribe
} from '@repo/sdk/gen'
import { useEffect } from 'react'
import {
	WEB_PUSH_OPT_IN_KEY,
	WEB_PUSH_SW_URL
} from '@/modules/web-push/lib/constants'
import {
	isWebPushSupported,
	subscriptionToBackendBody,
	urlBase64ToUint8Array,
	type WebPushStatus
} from '@/modules/web-push/lib/utils'
import { useWebPushStore } from '@/modules/web-push/stores/web-push-store'

interface UseWebPushSubscriptionResult {
	status: WebPushStatus
	endpoint: string | null
	subscribe: () => Promise<void>
	unsubscribe: () => Promise<void>
}

// Module-level reentrancy guard so concurrent reconciles (mount effects from
// multiple hook consumers + the `online` listener) don't issue duplicate
// `webPushSubscribe` POSTs when the browser invalidated the subscription.
let isReconciling = false

const WEB_PUSH_AUTH_ERROR_CODES = new Set([
	'auth_credentials_missing',
	'api_key_invalid',
	'session_invalid',
	'session_expired',
	'csrf_token_mismatch',
	'unauthorized'
])

class WebPushServiceWorkerUnavailableError extends Error {
	constructor(cause: unknown) {
		super('Service worker unavailable', { cause })
		this.name = 'WebPushServiceWorkerUnavailableError'
	}
}

class WebPushOfflineError extends Error {
	constructor() {
		super('Browser is offline')
		this.name = 'WebPushOfflineError'
	}
}

function setStatus(status: WebPushStatus): void {
	useWebPushStore.setState({ status })
}

function setEndpoint(endpoint: string | null): void {
	useWebPushStore.setState({ endpoint })
}

async function loadServiceWorkerRegistration(
	mode: 'register' | 'get'
): Promise<ServiceWorkerRegistration | undefined> {
	try {
		if (mode === 'register') {
			const registration =
				await navigator.serviceWorker.register(WEB_PUSH_SW_URL)
			await navigator.serviceWorker.ready
			return registration
		}
		return await navigator.serviceWorker.getRegistration(WEB_PUSH_SW_URL)
	} catch (error) {
		throw new WebPushServiceWorkerUnavailableError(error)
	}
}

// Happy-path subscribe steps after permission has been granted: VAPID →
// register SW → subscribe (or reuse) → POST to backend → flip state.
// Callers wrap this in their own try/catch so error policy (toast vs.
// silent) lives at the call site.
async function performSubscribe(): Promise<void> {
	if (isBrowserOffline()) {
		throw new WebPushOfflineError()
	}

	const {
		data: { publicKey }
	} = await webPushGetVapidPublicKey()

	const registration = await loadServiceWorkerRegistration('register')
	if (!registration) {
		throw new WebPushServiceWorkerUnavailableError(
			new Error('register returned undefined')
		)
	}
	const subscription = await getOrCreateSubscription(registration, publicKey)

	await webPushSubscribe({
		body: { data: subscriptionToBackendBody(subscription) }
	})

	localStorage.setItem(WEB_PUSH_OPT_IN_KEY, 'true')
	setEndpoint(subscription.endpoint)
	setStatus('subscribed')
}

async function getOrCreateSubscription(
	registration: ServiceWorkerRegistration,
	publicKey: string
): Promise<PushSubscription> {
	try {
		const existing = await registration.pushManager.getSubscription()
		return (
			existing ??
			(await registration.pushManager.subscribe({
				userVisibleOnly: true,
				applicationServerKey: urlBase64ToUint8Array(publicKey)
			}))
		)
	} catch (error) {
		throw new WebPushServiceWorkerUnavailableError(error)
	}
}

// Silent variant of subscribe: skips the permission prompt (caller has
// already verified `Notification.permission === 'granted'`) and swallows
// errors so reconciliation passes don't toast.
async function silentResubscribe(): Promise<void> {
	setStatus('subscribing')
	try {
		await performSubscribe()
	} catch (error) {
		if (isAuthError(error)) {
			localStorage.removeItem(WEB_PUSH_OPT_IN_KEY)
			setStatus('idle')
			return
		}
		setStatus(getSubscribeFailureStatus(error))
	}
}

async function reconcile(): Promise<void> {
	if (isReconciling) {
		return
	}
	isReconciling = true
	try {
		if (!isWebPushSupported()) {
			setStatus('unsupported')
			return
		}

		if (Notification.permission === 'denied') {
			setStatus('denied')
			return
		}

		const optedIn = localStorage.getItem(WEB_PUSH_OPT_IN_KEY) === 'true'
		if (!optedIn) {
			setStatus('idle')
			setEndpoint(null)
			return
		}

		if (isBrowserOffline()) {
			setStatus('offline')
			return
		}

		try {
			const registration = await loadServiceWorkerRegistration('get')
			const existing = await registration?.pushManager.getSubscription()
			if (existing) {
				setEndpoint(existing.endpoint)
				setStatus('subscribed')
				return
			}

			// Browser silently revoked the subscription. Permission is still
			// granted (we'd have returned above otherwise), so attempt a
			// silent re-subscribe per the spec.
			if (Notification.permission === 'granted') {
				await silentResubscribe()
				return
			}

			// Permission lost without an explicit denial (rare). Drop opt-in
			// and let the user re-enable manually.
			localStorage.removeItem(WEB_PUSH_OPT_IN_KEY)
			setEndpoint(null)
			setStatus('idle')
		} catch (error) {
			setStatus(getSubscribeFailureStatus(error))
		}
	} finally {
		isReconciling = false
	}
}

async function subscribe(): Promise<void> {
	if (!isWebPushSupported()) {
		setStatus('unsupported')
		return
	}

	setStatus('subscribing')

	try {
		// Notification.requestPermission resolves with the final state
		// ('granted' | 'denied' | 'default'). 'default' means the user
		// dismissed the prompt — fall back to idle so the toggle resets.
		const permission = await Notification.requestPermission()
		if (permission === 'denied') {
			setStatus('denied')
			return
		}
		if (permission !== 'granted') {
			setStatus('idle')
			return
		}

		await performSubscribe()
	} catch (error) {
		if (isAuthError(error)) {
			localStorage.removeItem(WEB_PUSH_OPT_IN_KEY)
			setStatus('idle')
			return
		}
		setStatus(getSubscribeFailureStatus(error))
	}
}

async function unsubscribe(): Promise<void> {
	if (!isWebPushSupported()) {
		setStatus('unsupported')
		return
	}

	setStatus('unsubscribing')
	try {
		const registration = await loadServiceWorkerRegistration('get')
		const subscription = await registration?.pushManager.getSubscription()

		if (subscription) {
			// Call BE first, then drop the local subscription. If BE throws,
			// the local PushSubscription is still alive — the catch below
			// resets status to 'subscribed' and the UI matches reality.
			// Reversing this order would leave the user with status:
			// 'subscribed' but no working browser subscription on BE failure.
			await webPushUnsubscribe({
				body: { data: { endpoint: subscription.endpoint } }
			})
			await subscription.unsubscribe()
		}

		localStorage.removeItem(WEB_PUSH_OPT_IN_KEY)
		setEndpoint(null)
		setStatus('idle')
	} catch (error) {
		if (isAuthError(error)) {
			// Treat 401 the same as success locally — the BE-side
			// subscription is gone with the session, so drop our state.
			localStorage.removeItem(WEB_PUSH_OPT_IN_KEY)
			setEndpoint(null)
			setStatus('idle')
			return
		}
		setStatus('subscribed')
		throw error
	}
}

let onlineListenerCount = 0

function handleOnline(): void {
	// biome-ignore lint/complexity/noVoid: 'online' handler can't be async, fire-and-forget reconcile.
	void reconcile()
}

// Ref-count so consumers share a single `online` listener (a reconnect fires
// one reconcile, not N) while the last unmount removes it — the cleanup the
// previous module-scope registration lacked, which duplicated under HMR/tests.
function acquireOnlineListener(): () => void {
	if (onlineListenerCount === 0) {
		window.addEventListener('online', handleOnline)
	}
	onlineListenerCount += 1
	return () => {
		onlineListenerCount -= 1
		if (onlineListenerCount === 0) {
			window.removeEventListener('online', handleOnline)
		}
	}
}

export function useWebPushSubscription(): UseWebPushSubscriptionResult {
	const status = useWebPushStore((s) => s.status)
	const endpoint = useWebPushStore((s) => s.endpoint)

	useEffect(() => {
		// biome-ignore lint/complexity/noVoid: useEffect callback can't be async, fire-and-forget reconcile.
		void reconcile()
		return acquireOnlineListener()
	}, [])

	return { status, endpoint, subscribe, unsubscribe }
}

function isWebPushNotConfiguredError(
	error: unknown
): error is WebPushGetVapidPublicKeyError {
	return (
		typeof error === 'object' &&
		error !== null &&
		'code' in error &&
		error.code === 'web_push_not_configured'
	)
}

function isAuthError(
	error: unknown
): error is WebPushSubscribeError | WebPushUnsubscribeError {
	return (
		typeof error === 'object' &&
		error !== null &&
		'code' in error &&
		typeof error.code === 'string' &&
		WEB_PUSH_AUTH_ERROR_CODES.has(error.code)
	)
}

function getSubscribeFailureStatus(error: unknown): WebPushStatus {
	if (isWebPushNotConfiguredError(error)) {
		return 'unavailable'
	}
	if (error instanceof WebPushServiceWorkerUnavailableError) {
		return 'service-worker-unavailable'
	}
	if (error instanceof WebPushOfflineError || isBrowserOffline()) {
		return 'offline'
	}
	return 'retryable-error'
}

function isBrowserOffline(): boolean {
	return typeof navigator !== 'undefined' && navigator.onLine === false
}
