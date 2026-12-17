import {
	ClientOnly,
	createRootRouteWithContext,
	type ErrorComponentProps,
	HeadContent,
	Scripts,
	useCanGoBack,
	useNavigate,
	useRouter
} from '@tanstack/react-router'
import { RefreshCw, TriangleAlert } from 'lucide-react'
import { lazy, type ReactNode, Suspense } from 'react'
import '@/index.css'
import '@/lib/i18n'
import { ThemeProvider } from '@repo/ui/components/theme-provider'

// Mirrors the component's own guard: dev, plus staging builds (`--mode staging`,
// used by the staging deploy and PR previews). In a production build both checks
// fold to `false`, so the dynamic import is tree-shaken and the panel never ships.
const ThemeDevTools =
	import.meta.env.DEV || import.meta.env.MODE === 'staging'
		? lazy(() =>
				import('@repo/ui/components/theme-dev-tools').then(
					(module) => ({
						default: module.ThemeDevTools
					})
				)
			)
		: null

import { Button } from '@repo/ui/button'
import {
	Card,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle
} from '@repo/ui/card'
import { Toaster } from '@repo/ui/sonner'
import { Spinner } from '@repo/ui/spinner'
import { TooltipProvider } from '@repo/ui/tooltip'
import { formatError } from '@repo/ui/utils'
import { type TKey, translateApp } from '@/lib/i18n'
import type { RouterContext } from '@/router'

export const Route = createRootRouteWithContext<RouterContext>()({
	// Keep the document shell SSR-capable so SSR profiles can render <html>,
	// head tags, request language, and first-paint theme setup. This does not
	// force child routes to SSR; routes without their own `ssr` still follow
	// the active profile's `defaultSsr`.
	ssr: true,
	beforeLoad: ({ context, serverContext }) => {
		return {
			appLanguage: serverContext?.appLanguage ?? context.appLanguage,
			theme: serverContext?.theme ?? context.theme
		}
	},
	head: () => ({
		meta: [
			{ charSet: 'utf-8' },
			{
				name: 'viewport',
				content: 'width=device-width, initial-scale=1.0'
			}
		],
		links: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }]
	}),
	shellComponent: RootDocument
})

function RootDocument({ children }: { children: ReactNode }) {
	const context = Route.useRouteContext()
	const { appLanguage } = context

	return (
		<html
			className='light h-full'
			lang={appLanguage}
			style={{ colorScheme: 'light' }}
			suppressHydrationWarning
		>
			<head>
				<HeadContent />
			</head>
			<body className='h-full'>
				<AppProviders>{children}</AppProviders>
				<Scripts />
			</body>
		</html>
	)
}

// Light only: the poster palette has no dark version.
function AppProviders({ children }: { children: ReactNode }) {
	return (
		<ThemeProvider forcedTheme='light' initialTheme='light'>
			<TooltipProvider>
				<Toaster />
				{children}
				{ThemeDevTools && (
					<ClientOnly fallback={null}>
						<Suspense fallback={null}>
							<ThemeDevTools />
						</Suspense>
					</ClientOnly>
				)}
			</TooltipProvider>
		</ThemeProvider>
	)
}

export function NotFoundPage() {
	const { t } = useRouteTranslation()
	const navigate = useNavigate()

	return (
		<FallbackLayout
			actions={
				<Button onClick={() => navigate({ to: '/' })}>
					{t('common:app_fallbacks.go_home')}
				</Button>
			}
			description={t('common:app_fallbacks.not_found.description')}
			title={t('common:app_fallbacks.not_found.title')}
		/>
	)
}

export function LoadingPage() {
	const { t } = useRouteTranslation()

	return (
		<div className='grid min-h-full w-full place-items-center p-4'>
			<Spinner
				aria-label={t('common:app_fallbacks.loading')}
				className='size-6 text-primary'
			/>
		</div>
	)
}

export function ErrorPage({ error, reset }: ErrorComponentProps) {
	const { appLanguage, t } = useRouteTranslation()
	const { handleGoBack } = useFallbackNavigation()

	return (
		<FallbackLayout
			actions={
				<>
					<Button onClick={reset}>
						<RefreshCw data-icon='inline-start' />
						{t('common:app_fallbacks.try_again')}
					</Button>
					<Button onClick={handleGoBack} variant='outline'>
						{t('common:app_fallbacks.go_back')}
					</Button>
				</>
			}
			description={formatError(error, appLanguage)}
			title={t('common:app_fallbacks.error.title')}
		/>
	)
}

function useRouteTranslation() {
	const context = Route.useRouteContext()
	const { appLanguage } = context

	return {
		appLanguage,
		t: (key: TKey) => translateApp(appLanguage, key)
	}
}

/** Fills the route outlet, not the viewport: fallbacks render nested inside still-mounted parent layouts. */
function FallbackLayout({
	actions,
	description,
	title
}: {
	actions: ReactNode
	description: string
	title: string
}) {
	return (
		<main className='grid min-h-full w-full place-items-center p-6'>
			<Card className='w-full max-w-xl bg-transparent shadow-none ring-0'>
				<CardHeader className='gap-6'>
					<div className='flex size-12 items-center justify-center rounded-lg border border-destructive/20 bg-destructive/10 text-destructive'>
						<TriangleAlert aria-hidden='true' className='size-6' />
					</div>
					<CardTitle className='text-3xl'>{title}</CardTitle>
					<CardDescription className='max-w-lg text-base leading-7'>
						{description}
					</CardDescription>
				</CardHeader>
				<CardFooter className='flex-wrap gap-2'>{actions}</CardFooter>
			</Card>
		</main>
	)
}

function useFallbackNavigation() {
	const canGoBack = useCanGoBack()
	const navigate = useNavigate()
	const router = useRouter()

	return {
		handleGoBack: () => {
			if (canGoBack) {
				router.history.back()
				return
			}

			return navigate({ to: '/' })
		}
	}
}
