import { Slider as SliderPrimitive } from '@base-ui/react/slider'
import { cn } from '#lib/utils'

function Slider({
	className,
	children,
	thumbAlignment = 'edge',
	...props
}: SliderPrimitive.Root.Props<number>) {
	return (
		<SliderPrimitive.Root
			className={cn(
				'relative flex w-full touch-none select-none items-center data-disabled:opacity-50',
				className
			)}
			data-slot='slider'
			thumbAlignment={thumbAlignment}
			{...props}
		>
			{children ?? (
				<SliderControl>
					<SliderTrack>
						<SliderIndicator />
					</SliderTrack>
					<SliderThumb />
				</SliderControl>
			)}
		</SliderPrimitive.Root>
	)
}

function SliderControl({ className, ...props }: SliderPrimitive.Control.Props) {
	return (
		<SliderPrimitive.Control
			className={cn('relative flex h-5 w-full items-center', className)}
			data-slot='slider-control'
			{...props}
		/>
	)
}

function SliderTrack({ className, ...props }: SliderPrimitive.Track.Props) {
	return (
		<SliderPrimitive.Track
			className={cn(
				'relative h-1.5 w-full overflow-hidden rounded-full bg-muted',
				className
			)}
			data-slot='slider-track'
			{...props}
		/>
	)
}

function SliderIndicator({
	className,
	...props
}: SliderPrimitive.Indicator.Props) {
	return (
		<SliderPrimitive.Indicator
			className={cn('h-full bg-primary', className)}
			data-slot='slider-indicator'
			{...props}
		/>
	)
}

function SliderThumb({ className, ...props }: SliderPrimitive.Thumb.Props) {
	return (
		<SliderPrimitive.Thumb
			className={cn(
				'block size-4 rounded-full border border-primary bg-background shadow-sm transition-shadow focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
				className
			)}
			data-slot='slider-thumb'
			{...props}
		/>
	)
}

export { Slider, SliderControl, SliderTrack, SliderIndicator, SliderThumb }
