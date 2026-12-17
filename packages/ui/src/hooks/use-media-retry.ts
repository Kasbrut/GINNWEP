import { useRef, useState } from 'react'

/**
 * Recovers a media element whose signed URL has expired. One owner, one status:
 * `refreshing` while a single re-sign runs, `failed` is terminal. On error it
 * awaits `refresh()` for a fresh URL and swaps `src` to it; a refresh that
 * returns the same URL or nothing lands on `failed`. A changed `url` means the
 * caller delivered a fresh source, so the override is dropped (derived during
 * render, not mirrored) and a later re-expiry retries afresh rather than
 * dead-ending.
 *
 * Signed URLs are re-minted per request, so a fresh URL never equals the stale
 * one — URL equality can't stop a re-sign that keeps failing. `ref` tracks the
 * `<img>`'s `load`: an image that re-signs and then loads re-arms retry, but a
 * re-signed URL that errors again before ever loading settles `failed` instead
 * of looping error → re-sign → error. Wire `ref` to an `<img>`; wire the
 * unbounded `reportError` to a `<video>`/`<audio>` `onError` (no load signal).
 */
export function useMediaRetry(
	url: string,
	refresh: () => Promise<string | null>
) {
	const [state, setState] = useState<{
		baseUrl: string
		freshUrl: string | null
		retried: boolean
		status: 'idle' | 'refreshing' | 'failed'
	}>({ baseUrl: url, freshUrl: null, retried: false, status: 'idle' })
	const inFlightRef = useRef(false)

	const current =
		state.baseUrl === url
			? state
			: {
					baseUrl: url,
					freshUrl: null,
					retried: false,
					status: 'idle' as const
				}
	const src = current.freshUrl ?? url

	async function reportError(bounded: boolean) {
		if (inFlightRef.current || current.status !== 'idle') {
			return
		}
		// The current src is already a re-signed URL that failed before it ever
		// loaded: another mint fails the same way, so settle instead of looping.
		if (bounded && current.retried) {
			setState({ ...current, status: 'failed' })
			return
		}
		inFlightRef.current = true
		setState({ ...current, status: 'refreshing' })
		try {
			const fresh = await refresh()
			// A new URL swaps in and reloads; the same URL (or none) can't recover.
			setState(
				fresh && fresh !== src
					? {
							baseUrl: url,
							freshUrl: fresh,
							retried: true,
							status: 'idle'
						}
					: { ...current, status: 'failed' }
			)
		} catch {
			setState({ ...current, status: 'failed' })
		} finally {
			inFlightRef.current = false
		}
	}

	return {
		failed: current.status === 'failed',
		/**
		 * Ref for an `<img>`: `error` covers a load that fails while mounted and
		 * `complete && naturalWidth === 0` a src already cached as broken (which
		 * never re-fires `error` on a fresh mount); `load` clears the retry guard
		 * so a later re-expiry of a URL that once loaded can re-sign again.
		 */
		ref: (image: HTMLImageElement | null) => {
			if (!image) {
				return
			}
			const onError = () => reportError(true)
			const onLoad = () =>
				setState((s) => (s.retried ? { ...s, retried: false } : s))
			image.addEventListener('error', onError)
			image.addEventListener('load', onLoad)
			if (image.complete && image.naturalWidth === 0) {
				onError()
			}
			return () => {
				image.removeEventListener('error', onError)
				image.removeEventListener('load', onLoad)
			}
		},
		refreshing: current.status === 'refreshing',
		reportError: () => reportError(false),
		src
	}
}
