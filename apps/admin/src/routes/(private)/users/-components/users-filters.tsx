import type { AdminUserListItem } from '@repo/sdk/gen'
import { zAdminUserListItem } from '@repo/sdk/zod'
import { InlineFilterDateRange } from '@repo/ui/components/inline-filters/inline-filter-date'
import {
	InlineFilterMultiSelect,
	InlineFilterSelect
} from '@repo/ui/components/inline-filters/inline-filter-options'
import { InlineFilters } from '@repo/ui/components/inline-filters/inline-filters'
import { InlineFiltersReset } from '@repo/ui/components/inline-filters/inline-filters-reset'
import { toDateRange } from '@repo/ui/dates'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { endOfDay, startOfDay } from 'date-fns'
import { type TKey, useTranslation } from '@/lib/i18n'

type UserStatus = AdminUserListItem['status']

const STATUS_LABEL_KEYS = {
	active: 'common:active',
	banned: 'common:banned',
	deleted: 'common:deleted'
} satisfies Record<UserStatus, TKey>

type BooleanFilterValue = 'no' | 'yes'

function booleanToValue(
	value: boolean | undefined
): BooleanFilterValue | undefined {
	if (value === true) {
		return 'yes'
	}
	if (value === false) {
		return 'no'
	}
	return undefined
}

function valueToBoolean(value: string | undefined | null): boolean | undefined {
	if (value === 'yes') {
		return true
	}
	if (value === 'no') {
		return false
	}
	return undefined
}

function UsersFilters() {
	const { t } = useTranslation()
	const navigate = useNavigate()
	const { createdFrom, createdTo, emailVerified, mfaEnabled, status } =
		useSearch({
			from: '/(private)/users/'
		})

	const setFilter = (patch: {
		emailVerified?: boolean
		mfaEnabled?: boolean
		status?: UserStatus[]
		createdFrom?: string
		createdTo?: string
	}) =>
		navigate({
			to: '/users',
			search: (prev) => ({ ...prev, ...patch, page: 1 }),
			replace: true
		})

	const createdRange = toDateRange(
		createdFrom ? new Date(createdFrom) : undefined,
		createdTo ? new Date(createdTo) : undefined
	)

	const hasFilters =
		emailVerified !== undefined ||
		mfaEnabled !== undefined ||
		(status !== undefined && status.length > 0) ||
		createdFrom !== undefined ||
		createdTo !== undefined

	const resetAll = () =>
		setFilter({
			emailVerified: undefined,
			mfaEnabled: undefined,
			status: undefined,
			createdFrom: undefined,
			createdTo: undefined
		})

	return (
		<InlineFilters className='flex-1'>
			<InlineFilterSelect
				label={t('admin-users:filters.field.verified')}
				onValueChange={(next) =>
					setFilter({ emailVerified: valueToBoolean(next) })
				}
				options={[
					{
						label: t('common:verified'),
						value: 'yes'
					},
					{
						label: t('common:unverified'),
						value: 'no'
					}
				]}
				value={booleanToValue(emailVerified)}
			/>
			<InlineFilterSelect
				label={t('admin-users:filters.field.mfa')}
				onValueChange={(next) =>
					setFilter({ mfaEnabled: valueToBoolean(next) })
				}
				options={[
					{
						label: t('common:enabled'),
						value: 'yes'
					},
					{
						label: t('common:disabled'),
						value: 'no'
					}
				]}
				value={booleanToValue(mfaEnabled)}
			/>
			<InlineFilterMultiSelect
				label={t('admin-users:filters.field.status')}
				onValueChange={(next) =>
					setFilter({ status: next.length > 0 ? next : undefined })
				}
				options={zAdminUserListItem.shape.status.options.map(
					(value) => ({
						label: t(STATUS_LABEL_KEYS[value]),
						value
					})
				)}
				value={status ?? []}
			/>
			<InlineFilterDateRange
				label={t('admin-users:filters.field.created_at')}
				onValueChange={(range) =>
					setFilter({
						createdFrom: range?.from
							? startOfDay(range.from).toISOString()
							: undefined,
						createdTo: range?.to
							? endOfDay(range.to).toISOString()
							: undefined
					})
				}
				value={createdRange}
			/>
			{hasFilters && <InlineFiltersReset onReset={resetAll} />}
		</InlineFilters>
	)
}

export { UsersFilters }
