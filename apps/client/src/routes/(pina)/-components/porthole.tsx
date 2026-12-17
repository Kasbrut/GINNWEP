import { cn } from '@repo/ui/utils'
import {
	GRANDCHILDREN,
	type GrandchildId
} from '@/routes/(pina)/-lib/grandchildren'

/** Decorative: the grandchild's name is always written next to it. */
export function Porthole({
	className,
	grandchildId
}: {
	className?: string
	grandchildId: GrandchildId
}) {
	return (
		<img
			alt=''
			className={cn(
				'aspect-square rounded-full border-8 border-poster-foam bg-poster-glass',
				className
			)}
			height={100}
			src={GRANDCHILDREN[grandchildId].portrait}
			width={100}
		/>
	)
}
