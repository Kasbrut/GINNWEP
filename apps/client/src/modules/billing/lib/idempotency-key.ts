const STORAGE_PREFIX = 'billing:idempotency:'

/** A fresh key (32 hex chars, ≥16 as the BE requires). */
function makeIdempotencyKey() {
	return crypto.randomUUID().replaceAll('-', '')
}

/**
 * Stable key for a given payload hash: the SAME payload reuses the SAME key
 * (safe replay); a changed payload must use a different hash → different key.
 * Persisted in sessionStorage so a retry after a transient failure replays.
 * The caller computes `payloadHash` from the full idempotent payload (lines +
 * taxContext + couponCode + expected*Minor).
 */
export function getOrCreateIdempotencyKey(payloadHash: string) {
	if (typeof window === 'undefined') {
		return makeIdempotencyKey()
	}
	const storageKey = STORAGE_PREFIX + payloadHash
	const existing = sessionStorage.getItem(storageKey)
	if (existing) {
		return existing
	}
	const key = makeIdempotencyKey()
	sessionStorage.setItem(storageKey, key)
	return key
}

export function clearIdempotencyKey(payloadHash: string) {
	if (typeof window === 'undefined') {
		return
	}
	sessionStorage.removeItem(STORAGE_PREFIX + payloadHash)
}

/** Keeps the rolling hash a bounded non-negative 32-bit integer without bitwise ops. */
const HASH_MODULO = 0x1_00_00_00_00

/**
 * Deterministic hash of a JSON-serializable payload. NOT order-independent:
 * `JSON.stringify` is key-order sensitive, so the caller MUST build the payload
 * with a canonical, stable key order for the same logical request to reuse the
 * same idempotency key.
 */
export function hashPayload(payload: unknown) {
	const json = JSON.stringify(payload)
	let hash = 0
	for (let i = 0; i < json.length; i++) {
		hash = (hash * 31 + json.charCodeAt(i)) % HASH_MODULO
	}
	return hash.toString(16)
}
