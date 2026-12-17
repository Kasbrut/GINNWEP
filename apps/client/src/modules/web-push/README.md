# Web Push feature

Lets an authenticated user opt in/out of native browser notifications. Wires the BE pipeline at `/api/web-push/*` (VAPID key, subscribe, unsubscribe, send-example).

## Architecture

```
useWebPushStore (zustand)   ← shared status + endpoint
    ▲
    │
useWebPushSubscription   ← owns permission + VAPID + SW + BE sync
    │
    ├──▶ NotificationToggle   ← Switch + status text
    │
    └──▶ useAutoEnableWebPush(condition)   ← optional auto-trigger
```

Plus `public/web-push-sw.js`, registered by the hook on opt-in. Handles `push` (renders notification) and `notificationclick` (focus existing tab or open new one).

The SW suppresses OS notifications when the app already has a focused, visible window — the user is looking at the app, no need to interrupt them. With multiple browsers/devices subscribed, only the unfocused ones receive a notification.

## Public API

| Symbol | What it does |
|---|---|
| `useWebPushSubscription()` | Returns `{ status, endpoint, subscribe, unsubscribe }`. Drives any UI that opts a user in/out. |
| `useAutoEnableWebPush(enabled)` | Calls `subscribe()` once when `enabled` flips `false → true` and `status === 'idle'`. Browser permission prompt still appears. |
| `<NotificationToggle/>` | Drop-in Switch + status text. Mount it wherever you want users to control the setting. |

## Status state machine

| Status | Meaning |
|---|---|
| `unsupported` | Browser lacks ServiceWorker / PushManager / Notification |
| `unavailable` | BE returned 503 `web_push_not_configured` |
| `denied` | `Notification.permission === 'denied'` |
| `service-worker-unavailable` | Browser service worker registration/subscription failed |
| `offline` | Browser is offline; retry is explicit in the UI |
| `retryable-error` | Temporary network/server failure; retry is explicit in the UI |
| `idle` | Default opt-out |
| `subscribing` / `unsubscribing` | In-flight transitions |
| `subscribed` | Live subscription confirmed in browser + BE |

## Invariants

- **One hook owns the flow.** Don't call `apiWebPushSubscribe` / `pushManager.subscribe` outside `useWebPushSubscription`.
- **State is shared.** `status` and `endpoint` live in `useWebPushStore` so multiple consumers stay in sync without a context provider.
- **VAPID is fetched on opt-in, never at boot.** A 503 only matters when the user actively tries to enable.
- **`localStorage['web-push.opt-in']` mirrors user intent.** The hook reconciles with the browser on mount and on `online`, and silently re-subscribes if the browser invalidated the subscription while permission is still granted.
- **Service worker is plain JS.** Served from `public/web-push-sw.js` as-is, never built. No npm imports.

## BE push payload

The SW reads these fields from the `push` event body:

| Field | Default |
|---|---|
| `title` | `'New notification'` |
| `body` | `''` |
| `url` | `'/'` (used by `notificationclick`) |
| `icon` | unset — no large preview |
| `badge` | unset |
| `tag` | unset; when present, `renotify: true` is forced so re-alerts fire on macOS |

## OS-level caveat

`Notification.permission === 'granted'` only reports browser-level permission. macOS Focus mode, the per-app "Notification style" setting (must be `Banners` or `Alerts`), and some external-display drivers (e.g. DisplayLink) silently swallow notifications even when the FE pipeline succeeds. Not detectable from JS — surface as a support note.
