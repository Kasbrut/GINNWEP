import type { WebPushSubscribeData } from '@repo/sdk/gen'

/**
 * Body shape required by `apiWebPushSubscribe` — derived from SDK types so
 * any backend contract change surfaces as a TypeScript error here.
 */
export type WebPushSubscribePayload = WebPushSubscribeData['body']['data']

/**
 * Coarse status surfaced by `useWebPushSubscription`. UI maps directly off it.
 *
 * - `unsupported`: browser lacks ServiceWorker / PushManager / Notification APIs
 * - `unavailable`: backend returned 503 web_push_not_configured (no VAPID key)
 * - `denied`: Notification.permission === 'denied' — user must re-enable from browser prefs
 * - `service-worker-unavailable`: service worker registration/subscription failed
 * - `offline` / `retryable-error`: temporary failure, user can retry
 * - `idle`: opt-out / never opted in (default)
 * - `subscribing` / `unsubscribing`: in-flight transitions
 * - `subscribed`: live subscription confirmed both locally and at the browser
 */
export type WebPushStatus =
	| 'unsupported'
	| 'unavailable'
	| 'denied'
	| 'service-worker-unavailable'
	| 'offline'
	| 'retryable-error'
	| 'idle'
	| 'subscribing'
	| 'unsubscribing'
	| 'subscribed'

export function isWebPushSupported(): boolean {
	return (
		typeof window !== 'undefined' &&
		'serviceWorker' in navigator &&
		'PushManager' in window &&
		'Notification' in window
	)
}

/**
 * Convert the URL-safe base64 VAPID public key returned by the backend into
 * the Uint8Array expected by `pushManager.subscribe({ applicationServerKey })`.
 */
export function urlBase64ToUint8Array(
	base64String: string
): Uint8Array<ArrayBuffer> {
	const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
	const base64 = (base64String + padding)
		.replace(/-/g, '+')
		.replace(/_/g, '/')

	const rawData = atob(base64)
	const output = new Uint8Array(new ArrayBuffer(rawData.length))
	for (let i = 0; i < rawData.length; i += 1) {
		output[i] = rawData.charCodeAt(i)
	}
	return output
}

/**
 * Map a browser `PushSubscription` to the backend's `{ endpoint, keys, userAgent }`
 * shape. `subscription.toJSON()` already exposes p256dh + auth, but TS types it
 * as optional so we narrow here.
 */
export function subscriptionToBackendBody(
	subscription: PushSubscription
): WebPushSubscribePayload {
	const json = subscription.toJSON()
	const p256dh = json.keys?.p256dh
	const auth = json.keys?.auth
	if (!(json.endpoint && p256dh && auth)) {
		throw new Error('PushSubscription missing endpoint or keys')
	}
	return {
		endpoint: json.endpoint,
		keys: { p256dh, auth },
		userAgent: navigator.userAgent
	}
}
