import path from 'node:path'
import babel from '@rolldown/plugin-babel'
import { sentryVitePlugin } from '@sentry/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// BE is fixed across every project spawned from this starter, so the SDK
// package name is invariant and lives here. Apps never swap it.
const SDK_PACKAGE = '@humanstech/humans-backend-backbone-v0-sdk'

// Dev-proxy namespace stripped before forwarding to the backend.
const API_PROXY_PREFIX_REGEX = /^\/api/

// Consumed as source (not pre-bundled): keep these out of SSR externalization
// and dep pre-bundling so the app bundler compiles their TS directly.
const WORKSPACE_PACKAGES = ['@repo/ui', '@repo/sdk', '@repo/i18n']

// React Compiler must also process the symlinked @repo/ui package source.
const REACT_COMPILER_INCLUDE = [
	/src\/.*\.[jt]sx?$/,
	/packages\/ui\/src\/.*\.[jt]sx?$/
]

// Shared Vite config for every app in the monorepo. Per-app differences are
// passed in: `appDir` resolves the app's own `src`/`node_modules` (the factory
// lives in @repo/config, so `import.meta.dirname` here would point at the wrong
// package).
export function createAppViteConfig(options: { appDir: string }) {
	const { appDir } = options

	return defineConfig(({ mode }) => {
		const env = loadEnv(mode, process.cwd())
		const isSsrProfile = mode === 'ssr' || mode === 'ssr-all'
		const apiProxyTargetOrigin = resolveApiProxyTargetOrigin(
			env.VITE_API_PROXY_TARGET
		)

		return {
			build: {
				sourcemap: true
			},
			plugins: [
				tanstackStart({
					srcDirectory: 'src',
					spa: {
						// SPA mode emits dist/client/_shell.html; static hosts must rewrite app routes there.
						enabled: !isSsrProfile
					}
				}),
				react(),
				babel({
					include: REACT_COMPILER_INCLUDE,
					presets: [reactCompilerPreset()],
					parserOpts: { plugins: ['jsx', 'typescript'] }
				}),
				tailwindcss(),
				// Source map upload. Set SENTRY_AUTH_TOKEN + SENTRY_ORG +
				// SENTRY_PROJECT on the build machine to enable; otherwise skipped.
				sentryVitePlugin({
					org: process.env.SENTRY_ORG,
					project: process.env.SENTRY_PROJECT,
					authToken: process.env.SENTRY_AUTH_TOKEN,
					telemetry: false,
					disable: !process.env.SENTRY_AUTH_TOKEN,
					sourcemaps: {
						filesToDeleteAfterUpload: ['./dist/**/*.map']
					}
				})
			],
			resolve: {
				alias: {
					'@': path.resolve(appDir, './src')
				}
			},
			ssr: {
				noExternal: WORKSPACE_PACKAGES
			},
			optimizeDeps: {
				// The SDK's `backoffice-abilities` and `asset-constants` modules are
				// enum-bearing `.ts` source, which Vite's optimizer misdetects as CJS
				// (needsInterop) and then rewrites their named exports through a
				// non-existent default, crashing at load. Exclude them so they're
				// transformed in-app (reached via @repo/sdk) instead; the SDK's own
				// `exports` map resolves the subpaths to their `.ts` source.
				exclude: [
					`${SDK_PACKAGE}/backoffice-abilities`,
					`${SDK_PACKAGE}/asset-constants`,
					...WORKSPACE_PACKAGES
				]
			},
			...(apiProxyTargetOrigin
				? {
						server: {
							proxy: {
								// Single dev-proxy namespace. The browser SDK uses
								// baseUrl `/api` in dev; requests are forwarded to the
								// backend with `/api` stripped, so the backend still
								// sees the SDK's bare paths. Keeps auth cookies
								// same-origin (localhost) and never collides with FE
								// routes, so no per-endpoint allowlist is needed.
								'/api': {
									target: apiProxyTargetOrigin,
									changeOrigin: true,
									secure: true,
									cookieDomainRewrite: '',
									rewrite: (requestPath) =>
										requestPath.replace(
											API_PROXY_PREFIX_REGEX,
											''
										)
								}
							}
						}
					}
				: {})
		}
	})
}

function resolveApiProxyTargetOrigin(value: string | undefined) {
	if (!value) {
		return
	}

	let url: URL
	try {
		url = new URL(value)
	} catch {
		throw new Error(
			'VITE_API_PROXY_TARGET must be an absolute http(s) URL.'
		)
	}

	if (!(url.protocol === 'http:' || url.protocol === 'https:')) {
		throw new Error('VITE_API_PROXY_TARGET must use http: or https:.')
	}

	if (url.pathname !== '/') {
		console.warn(
			`VITE_API_PROXY_TARGET should be an origin without a path; using ${url.origin} from ${value}.`
		)
	}

	return url.origin
}
