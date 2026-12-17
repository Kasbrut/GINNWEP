import { getInitials } from '#lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '#ui/avatar'

interface UserAvatarImage {
	url: string
	variants?: {
		thumbnail?: string | null
	} | null
}

export function UserAvatar(props: {
	className?: string
	image?: UserAvatarImage | null
	name: string
}) {
	const src = props.image?.variants?.thumbnail ?? props.image?.url

	return (
		/** Keyed only by image presence: Base UI needs a remount when the image is removed, but signed URL refreshes must not remount and flicker. */
		<Avatar className={props.className} key={src ? 'image' : 'fallback'}>
			{src && <AvatarImage alt={props.name} src={src} />}
			<AvatarFallback className='relative overflow-hidden'>
				{getInitials(props.name) || '?'}
			</AvatarFallback>
		</Avatar>
	)
}
