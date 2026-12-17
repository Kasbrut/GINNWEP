import { Badge } from '@repo/ui/badge'
import { PackageMinus } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { daysOfStockLeft, LOW_STOCK_DAYS } from '@/routes/(pina)/-lib/schedule'
import type { Medicine } from '@/routes/(pina)/-stores/medicine-store'

/** Nothing until the box runs low, then how many days it still lasts. */
export function LowStockBadge(props: { medicine: Medicine }) {
	const { t } = useTranslation()
	const days = daysOfStockLeft(props.medicine)

	if (days === null || days > LOW_STOCK_DAYS) {
		return null
	}

	return (
		<Badge className='h-6 bg-poster-hull text-poster-foam'>
			<PackageMinus aria-hidden='true' />
			{t('pina:stock.low', { count: days })}
		</Badge>
	)
}
