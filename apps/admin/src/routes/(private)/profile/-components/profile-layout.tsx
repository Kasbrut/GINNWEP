import { PageHeader } from '@repo/ui/components/page-header'
import { ScrollArea } from '@repo/ui/scroll-area'
import { Outlet } from '@tanstack/react-router'
import { useTranslation } from '@/lib/i18n'
import { ProfileSettingsNav } from '@/routes/(private)/profile/-components/profile-settings-nav'

function ProfileLayout() {
	const { t } = useTranslation()

	return (
		<div className='h-full min-h-0 p-6'>
			<div className='flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm'>
				<PageHeader
					description={t('profile:settings.account_description')}
					title={t('profile:title')}
				/>
				<div className='flex min-h-0 flex-1 flex-col border-border border-t lg:grid lg:grid-cols-[14rem_1fr]'>
					<aside className='lg:border-border lg:border-r lg:p-4'>
						<ProfileSettingsNav />
					</aside>
					<main className='min-h-0 min-w-0 flex-1'>
						<ScrollArea className='h-full'>
							<Outlet />
						</ScrollArea>
					</main>
				</div>
			</div>
		</div>
	)
}

export { ProfileLayout }
