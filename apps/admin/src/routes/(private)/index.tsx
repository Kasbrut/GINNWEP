import { AdminAbility } from '@repo/sdk/backoffice-abilities'
import { Card, CardDescription, CardFooter, CardHeader } from '@repo/ui/card'
import { ButtonLink } from '@repo/ui/components/button-link'
import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ArrowRight, ShieldCheck, Users } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from '@/lib/i18n'
import { Can } from '@/modules/permissions/components/can'
import { meQueryOptions } from '@/query/query-options'

export const Route = createFileRoute('/(private)/')({
	component: AdminHome,
	staticData: {
		breadcrumb: 'admin:home.page_title'
	}
})

function AdminHome() {
	const { t } = useTranslation()
	const { data: user } = useSuspenseQuery(meQueryOptions())

	return (
		<main className='flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4 md:p-6'>
			<header className='flex flex-col gap-2'>
				<h1 className='font-semibold text-2xl tracking-tight'>
					{t('admin:home.welcome', {
						name: user.name || user.email
					})}
				</h1>
				<p className='text-muted-foreground text-sm'>
					{t('admin:home.welcome_subtitle')}
				</p>
			</header>

			<div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'>
				<Can permissions={[AdminAbility.UsersManage]}>
					<UsersStatCard />
				</Can>
				<Can permissions={[AdminAbility.AdminsManage]}>
					<AdminsStatCard />
				</Can>
			</div>
		</main>
	)
}

function StatCard(props: {
	icon: ReactElement
	label: string
	action: ReactNode
}) {
	return (
		<Card className='h-full justify-between'>
			<CardHeader>
				<CardDescription className='flex items-center gap-2'>
					{props.icon}
					{props.label}
				</CardDescription>
			</CardHeader>
			<CardFooter>{props.action}</CardFooter>
		</Card>
	)
}

function UsersStatCard() {
	const { t } = useTranslation()

	return (
		<StatCard
			action={
				<ButtonLink size='sm' to='/users' variant='outline'>
					{t('admin:home.cards.users.cta')}
					<ArrowRight />
				</ButtonLink>
			}
			icon={<Users className='size-4' />}
			label={t('admin:home.cards.users.label')}
		/>
	)
}

function AdminsStatCard() {
	const { t } = useTranslation()

	return (
		<StatCard
			action={
				<ButtonLink size='sm' to='/admins' variant='outline'>
					{t('admin:home.cards.admins.cta')}
					<ArrowRight />
				</ButtonLink>
			}
			icon={<ShieldCheck className='size-4' />}
			label={t('admin:home.cards.admins.label')}
		/>
	)
}
