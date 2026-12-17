// Path of the service worker file served from `public/`.
// Must be at origin root so the SW scope covers the whole app.
export const WEB_PUSH_SW_URL = '/web-push-sw.js'

// localStorage key used to remember the user's opt-in across sessions
// and to detect when the browser silently revoked the subscription.
export const WEB_PUSH_OPT_IN_KEY = 'web-push.opt-in'
