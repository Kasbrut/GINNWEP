import type { ImagePayload } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogTitle,
	DialogTrigger
} from '@repo/ui/dialog'
import { useMediaRetry } from '@repo/ui/hooks/use-media-retry'
import { Spinner } from '@repo/ui/spinner'
import { cn } from '@repo/ui/utils'
import { useQueryClient } from '@tanstack/react-query'
import { ExternalLink, ImageOff, X } from 'lucide-react'
import { type ReactElement, type ReactNode, useRef } from 'react'
import { useTranslation } from '@/lib/i18n'
import {
	ChatConversationNotFoundError,
	selectedConversationQueryOptions
} from '@/modules/chat/query/query-options'

export function ChatImageViewer(props: {
	caption?: ReactNode
	/** Re-signs the expired image URL; drives both open-in-tab and the viewer's own retry when the cached `<img>` outlives its 300s signed URL. */
	getFreshUrl: () => Promise<string | null>
	image: ImagePayload
	title: string
	trigger: ReactElement
	unavailable?: boolean
}) {
	const translation = useTranslation()
	const closeButtonRef = useRef<HTMLButtonElement>(null)
	// Recovers its own displayed image off `getFreshUrl`, independent of which
	// cache fed `props.image`, so list-row avatars refresh like the rest.
	const retry = useMediaRetry(
		getViewerImageUrl(props.image),
		props.getFreshUrl
	)

	async function openFreshTab() {
		// Popup blockers only allow window.open during the synchronous part of
		// the click; the fresh URL lands in the already-open tab. Opened with a
		// handle (so the href can be set), then detached from the opener.
		const tab = window.open('', '_blank')
		if (tab === null) {
			return
		}
		tab.opener = null
		// Offline, the callers' fetchQuery/mutateAsync pause (networkMode
		// 'online') instead of rejecting, so without this timeout an
		// already-open blank tab would strand on about:blank. Failures and
		// timeouts fall back to the current URL.
		try {
			const fresh = await Promise.race([
				props.getFreshUrl(),
				new Promise<null>((resolve) =>
					setTimeout(() => resolve(null), FRESH_URL_TIMEOUT_MS)
				)
			])
			tab.location.href = fresh ?? retry.src
		} catch {
			tab.location.href = retry.src
		}
	}

	return (
		<Dialog>
			<DialogTrigger render={props.trigger} />
			<DialogContent
				className='data-open:zoom-in-100 inset-0 flex h-dvh max-h-none w-dvw max-w-none translate-x-0 translate-y-0 items-center justify-center gap-0 rounded-none border-0 bg-transparent p-0 text-white ring-0 sm:max-w-none'
				initialFocus={closeButtonRef}
				showCloseButton={false}
			>
				<DialogTitle className='sr-only'>{props.title}</DialogTitle>
				{/* Dark scrim doubling as the dismiss surface: DialogContent
				hardcodes its own light overlay, so the viewer darkens the backdrop
				here, and clicking empty space closes while the image and chrome
				stay inert. Kept out of the tab order so the visible close button
				is the only close control keyboard and AT users reach. */}
				<DialogClose
					render={
						<button
							aria-label={translation.t('chat:viewer.close')}
							className='absolute inset-0 cursor-default bg-black/80 backdrop-blur-sm'
							tabIndex={-1}
							type='button'
						/>
					}
				/>
				<div className='absolute top-3 right-3 z-10 flex items-center gap-1'>
					{!(props.unavailable || retry.failed) && (
						<Button
							aria-label={translation.t('chat:viewer.open_image')}
							className='text-white hover:bg-white/10 hover:text-white'
							onClick={openFreshTab}
							size='icon-sm'
							type='button'
							variant='ghost'
						>
							<ExternalLink />
						</Button>
					)}
					<DialogClose
						render={
							<Button
								aria-label={translation.t('chat:viewer.close')}
								className='text-white hover:bg-white/10 hover:text-white'
								ref={closeButtonRef}
								size='icon-sm'
								type='button'
								variant='ghost'
							/>
						}
					>
						<X />
					</DialogClose>
				</div>
				<figure className='pointer-events-none z-10 flex max-w-[90vw] flex-col items-center gap-3'>
					{props.unavailable || retry.failed ? (
						<div className='flex flex-col items-center gap-2 text-white/70'>
							<ImageOff className='size-10' />
							<span className='text-sm'>
								{translation.t('chat:thread.media_unavailable')}
							</span>
						</div>
					) : (
						<>
							<img
								alt=''
								className={cn(
									'pointer-events-auto block h-auto max-h-[85vh] w-auto max-w-full object-contain',
									retry.refreshing && 'hidden'
								)}
								height={props.image.height ?? 720}
								ref={retry.ref}
								src={retry.src}
								width={props.image.width ?? 1280}
							/>
							{retry.refreshing && <Spinner className='size-8' />}
							{props.caption && (
								/* w-0 + min-w-full: the caption follows the image's
								width instead of widening the shrink-wrapped figure.
								max-h + overflow: the figure never scrolls, so a long
								caption must scroll itself to stay reachable. */
								<figcaption
									className={cn(
										'pointer-events-auto max-h-[10vh] w-0 min-w-full overflow-y-auto whitespace-pre-wrap break-words text-center text-sm text-white/90',
										retry.refreshing && 'hidden'
									)}
								>
									{props.caption}
								</figcaption>
							)}
						</>
					)}
				</figure>
			</DialogContent>
		</Dialog>
	)
}

/** Full-resolution first: the fullscreen viewer wants the largest variant. */
export function getViewerImageUrl(
	image: Pick<ImagePayload, 'url' | 'variants'>
) {
	return (
		image.variants?.original ??
		image.variants?.large ??
		image.variants?.medium ??
		image.variants?.small ??
		image.url
	)
}

/**
 * Re-signs a conversation image on demand (thread header, group settings,
 * conversation list rows) by refetching the conversation detail, so the viewer
 * recovers its own expired URL regardless of which cache fed the original.
 * `ChatConversationNotFoundError` propagates (the chat route's navigation
 * handles a gone conversation); transient refresh failures resolve `null` so
 * the viewer falls back to the current URL instead of dead-ending.
 */
export function useConversationImageFreshUrl(conversationId: string) {
	const queryClient = useQueryClient()

	return async () => {
		try {
			const fresh = await queryClient.fetchQuery({
				...selectedConversationQueryOptions(conversationId),
				staleTime: 0
			})
			return fresh.image ? getViewerImageUrl(fresh.image) : null
		} catch (error) {
			if (error instanceof ChatConversationNotFoundError) {
				throw error
			}
			return null
		}
	}
}

const FRESH_URL_TIMEOUT_MS = 5000
