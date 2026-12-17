import type { AdminUserListItem } from '@repo/sdk/gen'
import {
	AppleIcon,
	GoogleIcon,
	XIcon
} from '@repo/ui/modules/auth/components/social-provider-icons'
import type { ReactNode } from 'react'

// Maps the social providers this app renders to their shared brand glyph. Keyed
// by the SDK enum via `satisfies` — the full linkable set (a superset of the
// narrower sign-in config), so a new backend provider is a type error here
// until it gets a glyph.
type SocialProvider = AdminUserListItem['linkedProviders'][number]

const PROVIDER_ICONS = {
	apple: <AppleIcon />,
	google: <GoogleIcon />,
	x: <XIcon />
} as const satisfies Record<SocialProvider, ReactNode>

export { PROVIDER_ICONS }
