/**
 * The SDK runs with `throwOnError: true`, so a failed call throws the parsed
 * JSON error body directly (see the generated client). Billing error fields
 * (`code`, `retryAfterSeconds`, …) are therefore TOP-LEVEL on the thrown value —
 * there is no wrapping `body`/`response`. We read them with type guards (the
 * repo convention; no `as`).
 */

/** True when the thrown billing error is the rate-limit signal. */
function isRateLimited(error: unknown) {
	return getBillingCode(error) === 'billing_session_rate_limited'
}

/** Milliseconds to wait before retrying, from the error's `retryAfterSeconds`. */
function getRetryAfterMs(error: unknown) {
	if (
		typeof error === 'object' &&
		error !== null &&
		'retryAfterSeconds' in error &&
		typeof error.retryAfterSeconds === 'number'
	) {
		return error.retryAfterSeconds * 1000
	}
	return null
}

function getBillingCode(error: unknown) {
	if (
		typeof error === 'object' &&
		error !== null &&
		'code' in error &&
		typeof error.code === 'string'
	) {
		return error.code
	}
	return null
}

const sleep = (ms: number) =>
	new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * Run `fn`, and on a billing rate-limit error wait the server-advised delay and
 * retry. The caller MUST pass a `fn` that reuses the same idempotencyKey so the
 * retry is a replay (replays are never throttled by the BE).
 */
export async function retryOnRateLimit<T>(
	fn: () => Promise<T>,
	options: { maxRetries?: number } = {}
): Promise<T> {
	const maxRetries = options.maxRetries ?? 3
	let attempt = 0
	for (;;) {
		try {
			return await fn()
		} catch (error) {
			if (attempt >= maxRetries || !isRateLimited(error)) {
				throw error
			}
			await sleep(getRetryAfterMs(error) ?? 1000)
			attempt += 1
		}
	}
}
