import { Button } from '@repo/ui/button'
import { WaveformBars } from '@repo/ui/components/waveform-bars'
import { Slider, SliderControl, SliderThumb } from '@repo/ui/slider'
import { cn, formatMediaDuration, raise } from '@repo/ui/utils'
import { Pause, Play } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { useTranslation } from '@/lib/i18n'

export function AudioPlayer(props: {
	disabled?: boolean
	durationMs: number
	footer?: ReactNode
	onError?: () => void
	src: string
	tone: 'own' | 'other' | 'neutral'
	waveform: number[]
}) {
	const translation = useTranslation()
	const audioRef = useRef<HTMLAudioElement>(null)
	const [playing, setPlaying] = useState(false)
	const [currentTimeMs, setCurrentTimeMs] = useState(0)
	const [speed, setSpeed] = useState<1 | 1.5 | 2>(1)

	async function togglePlayback() {
		const audio = audioRef.current ?? raise('Audio element is not mounted')

		if (audio.paused) {
			audio.playbackRate = speed
			try {
				await audio.play()
			} catch {
				// play() rejects when interrupted; audio events keep state correct.
			}
			return
		}

		audio.pause()
	}

	function cycleSpeed() {
		const next = ({ 1: 1.5, 1.5: 2, 2: 1 } as const)[speed]
		setSpeed(next)
		;(
			audioRef.current ?? raise('Audio element is not mounted')
		).playbackRate = next
	}

	function seekToFraction(fraction: number) {
		const audio = audioRef.current ?? raise('Audio element is not mounted')

		const clamped = Math.min(1, Math.max(0, fraction))
		audio.currentTime = (clamped * props.durationMs) / 1000
		setCurrentTimeMs(clamped * props.durationMs)
	}

	return (
		<div
			className={cn(
				'grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3',
				props.tone === 'own'
					? 'text-primary-foreground'
					: 'text-foreground'
			)}
		>
			<Button
				aria-label={
					playing
						? translation.t('chat:audio_player.pause')
						: translation.t('chat:audio_player.play')
				}
				aria-pressed={playing}
				className={cn(
					'size-9 shrink-0 rounded-md',
					props.tone === 'own'
						? 'bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/25'
						: 'bg-foreground/10 text-foreground hover:bg-foreground/20'
				)}
				disabled={props.disabled}
				onClick={togglePlayback}
				size='icon'
				type='button'
				variant='ghost'
			>
				{playing ? (
					<Pause className='fill-current' />
				) : (
					<Play className='fill-current' />
				)}
			</Button>
			<PlayerWaveform
				currentTimeMs={currentTimeMs}
				disabled={props.disabled}
				durationMs={props.durationMs}
				onSeek={seekToFraction}
				tone={props.tone}
				waveform={props.waveform}
			/>
			<div className='col-start-2 mt-1 flex items-center justify-between gap-2'>
				<span
					className={cn(
						'text-[0.6875rem] tabular-nums',
						props.tone === 'own'
							? 'text-primary-foreground/70'
							: 'text-muted-foreground'
					)}
				>
					{formatMediaDuration(
						playing || currentTimeMs > 0
							? currentTimeMs
							: props.durationMs
					)}
				</span>
				<div className='flex min-w-0 items-center gap-2'>
					{!props.disabled && (playing || currentTimeMs > 0) && (
						<Button
							aria-label={translation.t(
								'chat:audio_player.playback_speed',
								{
									speed
								}
							)}
							className={cn(
								'h-auto rounded-md px-1.5 py-0.5 font-semibold text-[0.625rem] tabular-nums leading-none',
								props.tone === 'own'
									? 'bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/25'
									: 'bg-foreground/10 text-foreground hover:bg-foreground/20'
							)}
							onClick={cycleSpeed}
							size='sm'
							type='button'
							variant='ghost'
						>
							{speed}x
						</Button>
					)}
					{props.footer}
				</div>
			</div>
			<audio
				className='hidden'
				onEnded={() => {
					setPlaying(false)
					setCurrentTimeMs(0)
				}}
				onError={props.onError}
				onPause={() => setPlaying(false)}
				onPlay={() => {
					setPlaying(true)
					for (const other of document.querySelectorAll('audio')) {
						if (other !== audioRef.current) {
							other.pause()
						}
					}
				}}
				onTimeUpdate={(event) =>
					setCurrentTimeMs(event.currentTarget.currentTime * 1000)
				}
				preload='metadata'
				ref={audioRef}
				src={props.src}
			>
				<track kind='captions' />
			</audio>
		</div>
	)
}

function PlayerWaveform(props: {
	currentTimeMs: number
	disabled?: boolean
	durationMs: number
	onSeek: (fraction: number) => void
	tone: 'own' | 'other' | 'neutral'
	waveform: number[]
}) {
	const translation = useTranslation()
	const progress =
		props.durationMs > 0
			? Math.min(1, props.currentTimeMs / props.durationMs)
			: 0
	const max = Math.max(1, props.durationMs)

	if (props.waveform.length === 0) {
		return (
			<div className='flex min-w-0 flex-1 animate-pulse'>
				<WaveformBars
					playedFraction={0}
					samples={Array.from(
						{ length: 48 },
						(_, index) => Math.abs(Math.sin(index)) * 0.5
					)}
					tone={props.tone}
				/>
			</div>
		)
	}

	return (
		<Slider
			className='min-w-0 flex-1'
			disabled={props.disabled}
			max={max}
			min={0}
			onValueChange={(value) => {
				props.onSeek(
					props.durationMs > 0 ? value / props.durationMs : 0
				)
			}}
			step={100}
			value={Math.min(props.currentTimeMs, max)}
		>
			<SliderControl
				className={cn('h-8', !props.disabled && 'cursor-pointer')}
			>
				<div
					aria-hidden='true'
					className='pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2'
				>
					<WaveformBars
						playedFraction={progress}
						samples={props.waveform}
						tone={props.tone}
					/>
				</div>
				<SliderThumb
					className={cn(
						'size-3 border-0 shadow-sm',
						props.disabled && 'hidden',
						props.tone === 'own'
							? 'bg-primary-foreground'
							: 'bg-primary'
					)}
					getAriaLabel={() => translation.t('chat:audio_player.seek')}
					getAriaValueText={(_formattedValue, value) =>
						translation.t('chat:audio_player.seek_position', {
							duration: formatMediaDuration(props.durationMs),
							position: formatMediaDuration(value)
						})
					}
				/>
			</SliderControl>
		</Slider>
	)
}
