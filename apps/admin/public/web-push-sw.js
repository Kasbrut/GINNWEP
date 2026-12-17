// Web Push service worker.
//
// Served at /web-push-sw.js from the origin root so its scope covers the whole
// app. Registered by `useWebPushSubscription` only after the user opts in.
//
// Two responsibilities:
//   1. `push` event → render a native notification from the JSON payload sent
//      by the backend (or fall back to defaults if the payload is missing).
//   2. `notificationclick` → focus an existing app tab if one is open,
//      otherwise open a new tab at the URL passed in the payload (default '/').

self.addEventListener('install', () => {
	// Activate the new SW as soon as it's installed; we have no offline cache
	// to migrate, so skipping waiting is safe and avoids a stale SW serving
	// push events with old logic.
	self.skipWaiting()
})

self.addEventListener('activate', (event) => {
	// Take control of any pages that were already loaded when the SW activated.
	event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
	let payload = {}
	try {
		payload = event.data ? event.data.json() : {}
	} catch (_err) {
		payload = { title: event.data ? event.data.text() : '' }
	}
	event.waitUntil(handlePush(payload))
})

async function handlePush(payload) {
	if (await isAppFocused()) {
		// User is actively looking at the app — skip the OS-level
		// notification. A future iteration can postMessage the focused
		// client to render an in-app banner instead.
		return
	}
	await showFromPayload(payload)
}

// True when at least one same-origin window client is BOTH focused and
// visible. `focused` alone is unreliable: a focused tab inside a minimized
// window still reports `focused: true` while its visibilityState is
// 'hidden' — pairing the two avoids dropping notifications the user
// can't actually see.
async function isAppFocused() {
	const clientList = await self.clients.matchAll({
		type: 'window',
		includeUncontrolled: true
	})
	return clientList.some(
		(client) =>
			client.focused === true && client.visibilityState === 'visible'
	)
}

function showFromPayload(payload) {
	const title = payload.title || 'New notification'
	const options = {
		body: payload.body || '',
		data: { url: payload.url || '/' }
	}
	if (payload.icon) {
		options.icon = payload.icon
	}
	if (payload.badge) {
		options.badge = payload.badge
	}
	if (payload.tag) {
		options.tag = payload.tag
		options.renotify = true
	}
	return self.registration.showNotification(title, options)
}

self.addEventListener('notificationclick', (event) => {
	event.notification.close()
	const targetUrl = event.notification.data?.url || '/'
	event.waitUntil(focusOrOpen(targetUrl))
})

async function focusOrOpen(targetUrl) {
	const target = new URL(targetUrl, self.location.origin)

	// Reject cross-origin URLs from the payload. Push payloads are encrypted,
	// so an external URL here means either a backend bug or a compromised
	// sender — either way, never navigate the user off-origin.
	if (target.origin !== self.location.origin) {
		return self.clients.openWindow('/')
	}

	const clientList = await self.clients.matchAll({
		type: 'window',
		includeUncontrolled: true
	})

	for (const client of clientList) {
		if (!('focus' in client)) {
			continue
		}
		const url = new URL(client.url)
		if (url.origin !== target.origin) {
			continue
		}
		await client.focus()
		if (client.url === target.href || !('navigate' in client)) {
			return client
		}
		return client.navigate(target.href)
	}

	return self.clients.openWindow(target.href)
}
