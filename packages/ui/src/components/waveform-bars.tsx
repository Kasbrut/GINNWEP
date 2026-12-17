import { type RefObject, useEffect, useRef, useState } from 'react'
import { cn } from '#lib/utils'

/** Fit one ~3px bar per ~6px of width so bars stay thin at any container size instead of stretching into beads. */
function useBarCount(ref: RefObject<HTMLDivElement | null>) {
	const [count, setCount] = useState(40)

	useEffect(() => {
		const element = ref.current

		if (!element) {
			return
		}

		const observer = new ResizeObserver((entries) => {
			const width = entries[0]?.contentRect.width ?? 0
			setCount(Math.min(220, Math.max(8, Math.floor(width / 6))))
		})
		observer.observe(element)
		return () => observer.disconnect()
	}, [ref])

	return count
}

/** The single bar geometry shared by the player, preview, and live recorder so every waveform reads identically. */
export function WaveformBars(props: {
	playedFraction: number
	samples: number[]
	tone: 'own' | 'other' | 'neutral'
}) {
	const own = props.tone === 'own'
	const containerRef = useRef<HTMLDivElement>(null)
	const count = useBarCount(containerRef)
	const bars = resampleWaveform(props.samples, count)
	const playedBars = Math.round(props.playedFraction * bars.length)

	return (
		<div
			className='flex h-7 min-w-0 flex-1 items-center justify-between'
			ref={containerRef}
		>
			{bars.map((sample, index) => (
				<div
					className={cn(
						'w-[3px] shrink-0 rounded-full',
						index < playedBars &&
							(own ? 'bg-primary-foreground' : 'bg-primary'),
						index >= playedBars &&
							(own
								? 'bg-primary-foreground/30'
								: 'bg-muted-foreground/40')
					)}
					// biome-ignore lint/suspicious/noArrayIndexKey: fixed presentation bars
					key={index}
					style={{
						height: `${3 + Math.sqrt(Math.min(1, Math.max(0, sample))) * 18}px`
					}}
				/>
			))}
		</div>
	)
}

/** Average source peaks into `count` buckets and normalize against the loudest bar so quiet clips still read clearly. */
function resampleWaveform(samples: number[], count: number) {
	if (samples.length === 0) {
		return []
	}

	const peak = Math.max(...samples) || 1

	return Array.from({ length: count }, (_, index) => {
		const start = Math.floor((index / count) * samples.length)
		const end = Math.max(
			start + 1,
			Math.floor(((index + 1) / count) * samples.length)
		)
		let sum = 0
		for (let sampleIndex = start; sampleIndex < end; sampleIndex++) {
			sum += samples[sampleIndex] ?? 0
		}
		return Math.min(1, sum / (end - start) / peak)
	})
}
