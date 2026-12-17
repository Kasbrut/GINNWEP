import type { BillingCatalogArticle } from '@repo/sdk/gen'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@repo/ui/empty'
import { useQuery } from '@tanstack/react-query'
import { ShoppingBagIcon } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { formatNet } from '@/modules/billing/lib/money'
import { articlesQueryOptions } from '@/modules/billing/query/query-options'
import { PricingCard, PricingCardSkeleton } from './pricing-card'
import { SectionError } from './section-error'

export function PackagesSection() {
	const { t } = useTranslation()
	const articlesQuery = useQuery(articlesQueryOptions())
	const articles = articlesQuery.data

	if (articlesQuery.isPending) {
		return (
			<div className='grid gap-4 md:grid-cols-2 lg:grid-cols-3'>
				{SKELETON_SLOTS.map((slot) => (
					<PricingCardSkeleton key={slot} />
				))}
			</div>
		)
	}

	if (articlesQuery.isError && articles === undefined) {
		return (
			<SectionError
				onRetry={() => {
					articlesQuery.refetch()
				}}
			/>
		)
	}

	if (!articles || articles.length === 0) {
		return (
			<Empty>
				<EmptyHeader>
					<EmptyMedia variant='icon'>
						<ShoppingBagIcon />
					</EmptyMedia>
					<EmptyTitle>{t('billing:catalog.empty')}</EmptyTitle>
				</EmptyHeader>
			</Empty>
		)
	}

	return (
		<div className='grid gap-4 md:grid-cols-2 lg:grid-cols-3'>
			{articles.map((article) => {
				const price = lowestOneTimePrice(article)

				return (
					<PricingCard
						action={
							price
								? { kind: 'buy', priceCode: price.priceCode }
								: { kind: 'unavailable' }
						}
						ctaLabel={t('billing:catalog.buy')}
						description={article.description}
						key={article.code}
						name={article.name}
						price={
							price
								? formatNet(price.amountMinor, price.currency)
								: undefined
						}
						priceCaption={
							price ? t('billing:catalog.vat_note') : undefined
						}
					/>
				)
			})}
		</div>
	)
}

const SKELETON_SLOTS = [0, 1, 2] as const

/** The article's cheapest one-time price — drives the package price line. */
function lowestOneTimePrice(article: BillingCatalogArticle) {
	const oneTime = article.prices.filter(
		(price) => price.priceType === 'one_time'
	)
	if (oneTime.length === 0) {
		return null
	}
	return oneTime.reduce((cheapest, price) =>
		price.amountMinor < cheapest.amountMinor ? price : cheapest
	)
}
