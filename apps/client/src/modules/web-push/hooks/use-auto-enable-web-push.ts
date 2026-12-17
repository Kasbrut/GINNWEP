import { useEffect, useRef } from 'react'
import { useWebPushSubscription } from '@/modules/web-push/hooks/use-web-push-subscription'

/**
 * Automatically attempts to enable Web Push when `enabled` becomes `true`,
 * if the user is not already subscribed. The browser permission prompt is
 * still shown — the hook only removes the manual toggle click.
 *
 * Use it when a higher-level signal (user preference flag, onboarding step,
 * feature flag) implies the user wants notifications, e.g.:
 *
 *   useAutoEnableWebPush(user?.notificationsPreference === 'on')
 *
 * Behavior:
 * - Fires `subscribe()` once per `false → true` flip of `enabled`.
 * - Skips if `status` is anything other than `'idle'` (already subscribed,
 *   currently transitioning, denied, unsupported, or unavailable).
 * - Errors are swallowed: this is a passive automation, not a user action,
 *   so failures shouldn't toast.
 */
export function useAutoEnableWebPush(enabled: boolean): void {
	const { status, subscribe } = useWebPushSubscription()
	const triedRef = useRef(false)

	useEffect(() => {
		if (!enabled) {
			triedRef.current = false
			return
		}
		if (triedRef.current) {
			return
		}
		if (status !== 'idle') {
			return
		}
		triedRef.current = true
		subscribe().catch(() => {
			// Silent: errors are reflected in `status` already.
		})
	}, [enabled, status, subscribe])
}
