import { client } from '@humanstech/humans-backend-backbone-v0-sdk/client'
import { envVars } from './env-vars'

interface ServerSdkConfig {
	getIncomingRequest?: () => Request
	requestInterceptorId?: number
}

const SERVER_SDK_CONFIG_KEY = Symbol.for('react-starter.server-sdk-config')

type ConfigurableServerSdkClient = typeof client & {
	[SERVER_SDK_CONFIG_KEY]?: ServerSdkConfig
}

/**
 * Valid absolute origin so hey-api can build request URLs at config time; any
 * call still carrying it is rejected by the interceptor before the network.
 */
const MISSING_API_ENDPOINT_ORIGIN = 'http://missing-vite-api-endpoint.invalid'

const FORWARDED_AUTH_HEADER_NAMES = [
	'authorization',
	'x-session-token'
] as const

// Forward only cookies the SDK request path is expected to understand.
// The backend currently uses x-session-token for client sessions,
// x-backoffice-session-token for admin sessions, and x-client-id as the
// device identifier; ssid/assid are the legacy cookie families. Prefix
// matching covers related challenge/device cookies from those families.
const FORWARDED_SDK_COOKIE_NAMES = new Set([
	'i18nextLng',
	'x-session-token',
	'x-backoffice-session-token',
	'x-client-id',
	'ssid',
	'ssid_data',
	'assid',
	'assid_data'
])

const FORWARDED_SDK_COOKIE_PREFIXES = ['ssid_', 'assid_']
const COOKIE_SECURITY_PREFIX_REGEX = /^__(?:Host|Secure)-/

/**
 * Server-side counterpart of `configureBrowserSdk`: points the shared client
 * at the backend and forwards the incoming request's auth headers/cookies to
 * every SDK call made during SSR (loaders, guards), replicating the browser
 * cookie-jar semantics. `getIncomingRequest` is framework-provided (TanStack
 * Start's `getRequest`, AsyncLocalStorage-backed, so it is concurrency-safe).
 */
export function configureServerSdk(options: {
	getIncomingRequest: () => Request
}) {
	if (typeof window !== 'undefined') {
		return
	}

	const config = getServerSdkConfig()
	config.getIncomingRequest = options.getIncomingRequest

	client.setConfig({
		baseUrl: envVars.VITE_API_ENDPOINT || MISSING_API_ENDPOINT_ORIGIN,
		headers: buildServerSdkBaseHeaders()
	})

	if (
		config.requestInterceptorId === undefined ||
		!client.interceptors.request.exists(config.requestInterceptorId)
	) {
		config.requestInterceptorId =
			client.interceptors.request.use(forwardIncomingAuth)
	}
}

function getServerSdkConfig() {
	const sdkClient = client as ConfigurableServerSdkClient
	sdkClient[SERVER_SDK_CONFIG_KEY] ??= {}
	return sdkClient[SERVER_SDK_CONFIG_KEY]
}

function forwardIncomingAuth(request: Request) {
	if (new URL(request.url).origin === MISSING_API_ENDPOINT_ORIGIN) {
		throw new Error(
			'VITE_API_ENDPOINT must be set for server-side SDK calls (SSR loaders and guards). The /api dev proxy only exists in the browser.'
		)
	}

	const incoming = getServerSdkConfig().getIncomingRequest?.()

	if (!incoming) {
		return request
	}

	const headers = new Headers(request.headers)

	for (const headerName of FORWARDED_AUTH_HEADER_NAMES) {
		const value = incoming.headers.get(headerName)
		if (value) {
			headers.set(headerName, value)
		}
	}

	const cookie = buildForwardedSdkCookieHeader(incoming.headers.get('cookie'))
	if (cookie) {
		headers.set('cookie', cookie)
	}

	return new Request(request, { headers })
}

function buildServerSdkBaseHeaders(): Record<string, string> {
	if (!import.meta.env.DEV) {
		return {}
	}

	return {
		'ngrok-skip-browser-warning': 'true'
	}
}

function buildForwardedSdkCookieHeader(cookieHeader: string | null) {
	if (!cookieHeader) {
		return
	}

	const forwardedCookies: string[] = []
	const cookies = cookieHeader.split(';')

	for (const cookie of cookies) {
		const [rawName, ...valueParts] = cookie.trim().split('=')
		if (!(rawName && shouldForwardSdkCookie(rawName))) {
			continue
		}

		forwardedCookies.push(`${rawName}=${valueParts.join('=')}`)
	}

	return forwardedCookies.length > 0 ? forwardedCookies.join('; ') : undefined
}

function shouldForwardSdkCookie(cookieName: string) {
	const normalizedName = cookieName.replace(COOKIE_SECURITY_PREFIX_REGEX, '')
	return (
		getForwardedSdkCookieNames().has(normalizedName) ||
		getForwardedSdkCookiePrefixes().some((prefix) =>
			normalizedName.startsWith(prefix)
		)
	)
}

function getForwardedSdkCookieNames() {
	return new Set([
		...FORWARDED_SDK_COOKIE_NAMES,
		...parseCommaSeparatedEnvVar(envVars.VITE_SSR_AUTH_COOKIE_NAMES)
	])
}

function getForwardedSdkCookiePrefixes() {
	return [
		...FORWARDED_SDK_COOKIE_PREFIXES,
		...parseCommaSeparatedEnvVar(envVars.VITE_SSR_AUTH_COOKIE_PREFIXES)
	]
}

function parseCommaSeparatedEnvVar(value: string | undefined) {
	return (
		value
			?.split(',')
			.map((part) => part.trim())
			.filter(Boolean) ?? []
	)
}
