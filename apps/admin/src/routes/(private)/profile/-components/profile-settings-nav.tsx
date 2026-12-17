import { cn } from '@repo/ui/utils'
import { Link, type LinkProps } from '@tanstack/react-router'
import { type TKey, useTranslation } from '@/lib/i18n'

interface ProfileNavItem {
	to: LinkProps['to']
	label: TKey
}

// Single source for the profile sections. Add a section by appending an entry
// here and creating the matching route file under `profile/`.
const PROFILE_NAV_ITEMS: ProfileNavItem[] = [
	{ to: '/profile/personal', label: 'profile:nav.personal' },
	{ to: '/profile/security', label: 'profile:nav.security' }
]

function ProfileSettingsNav() {
	const { t } = useTranslation()

	return (
		<>
			<nav className='flex flex-col gap-1 max-lg:hidden'>
				{PROFILE_NAV_ITEMS.map((item) => (
					<Link
						activeOptions={{ exact: false }}
						className={cn(
							'flex h-9 items-center rounded-md px-3 font-medium text-sm transition-colors',
							'hover:bg-muted data-[status=active]:bg-secondary'
						)}
						key={String(item.to)}
						to={item.to}
					>
						{t(item.label)}
					</Link>
				))}
			</nav>
			<nav className='flex gap-1 overflow-x-auto border-border border-b px-2 lg:hidden'>
				{PROFILE_NAV_ITEMS.map((item) => (
					<Link
						activeOptions={{ exact: false }}
						className={cn(
							'-mb-px whitespace-nowrap border-transparent border-b-2 px-3 py-2.5 font-medium text-muted-foreground text-sm transition-colors',
							'data-[status=active]:border-primary data-[status=active]:text-foreground'
						)}
						key={String(item.to)}
						to={item.to}
					>
						{t(item.label)}
					</Link>
				))}
			</nav>
		</>
	)
}

export { ProfileSettingsNav }
