import { Badge } from '@repo/ui/badge'
import { Button } from '@repo/ui/button'
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle
} from '@repo/ui/card'
import { ButtonLink } from '@repo/ui/components/button-link'
import { Skeleton } from '@repo/ui/skeleton'
import { CheckIcon, InfoIcon } from 'lucide-react'
import type { ReactNode } from 'react'

// Where a card's CTA leads, decided by the caller from what the buyer already
// holds: a fresh purchase, managing the plan they are on, or no buyable price.
// The change (upgrade/downgrade) flow is an inline dialog the caller passes as
// `cta`, so the card stays presentational and free of SDK wiring.
export type PricingAction =
	| { kind: 'buy'; priceCode: string }
	| { kind: 'manage'; subscriptionId?: string }
	| { kind: 'current' }
	| { kind: 'unavailable' }

/**
 * Presentational mirror of the reference pricing-section card, shared by
 * subscription plans and one-off packages: every slot is a ready-to-render
 * string, so deriving/formatting (which price to show, NET "+ VAT" pairing,
 * interval labels, translations) stays with the caller.
 */
export function PricingCard(props: {
	name: string
	description: string | null
	price?: string
	priceCaption?: string
	badge?: string
	ctaLabel?: string
	action?: PricingAction
	cta?: ReactNode
	highlighted?: boolean
	featuresLabel?: string
	features?: string[]
}) {
	return (
		<Card className={props.highlighted ? 'border-2 border-primary' : ''}>
			<CardHeader>
				<CardTitle className='text-base'>{props.name}</CardTitle>
				{props.description && (
					<CardDescription className='text-base'>
						{props.description}
					</CardDescription>
				)}
				{props.badge && (
					<Badge className='absolute top-0 right-6'>
						{props.badge}
					</Badge>
				)}
			</CardHeader>
			<CardContent className='flex flex-1 flex-col gap-6'>
				{props.price && (
					<p className='flex items-end gap-1'>
						<span className='font-medium text-5xl tracking-tight'>
							{props.price}
						</span>
						{props.priceCaption && (
							<span className='text-base text-muted-foreground'>
								{props.priceCaption}
							</span>
						)}
					</p>
				)}
				{props.cta ??
					(props.action && (
						<PricingCardCta
							action={props.action}
							highlighted={props.highlighted}
							label={props.ctaLabel}
						/>
					))}
				{props.features && props.features.length > 0 && (
					<div className='flex flex-col gap-4'>
						{props.featuresLabel && (
							<p className='font-medium text-sm'>
								{props.featuresLabel}
							</p>
						)}
						<ul className='flex flex-col gap-3'>
							{props.features.map((feature) => (
								<li
									className='flex items-center gap-2'
									key={feature}
								>
									<CheckIcon className='size-5' />
									<span className='flex-1 font-medium text-muted-foreground text-sm'>
										{feature}
									</span>
									<InfoIcon className='size-4 text-muted-foreground opacity-70' />
								</li>
							))}
						</ul>
					</div>
				)}
			</CardContent>
		</Card>
	)
}

// The CTA maps the caller's decision to a concrete destination: buy → checkout,
// manage → the subscription (its detail when the id is known, else the list),
// current/unavailable → a disabled button. The change flow arrives as the `cta`
// slot instead (an inline dialog), never through here.
function PricingCardCta(props: {
	action: PricingAction
	label?: string
	highlighted?: boolean
}) {
	const variant = props.highlighted ? 'default' : 'secondary'

	if (props.action.kind === 'buy') {
		return (
			<ButtonLink
				className='w-full'
				search={{ price: props.action.priceCode, qty: 1 }}
				size='lg'
				to='/checkout'
				variant={variant}
			>
				{props.label}
			</ButtonLink>
		)
	}

	if (props.action.kind === 'manage') {
		if (props.action.subscriptionId) {
			return (
				<ButtonLink
					className='w-full'
					params={{ id: props.action.subscriptionId }}
					size='lg'
					to='/billing/subscriptions/$id'
					variant={variant}
				>
					{props.label}
				</ButtonLink>
			)
		}
		return (
			<ButtonLink
				className='w-full'
				size='lg'
				to='/billing/subscriptions'
				variant={variant}
			>
				{props.label}
			</ButtonLink>
		)
	}

	return (
		<Button className='w-full' disabled size='lg' variant={variant}>
			{props.label}
		</Button>
	)
}

export function PricingCardSkeleton() {
	return (
		<Card>
			<CardHeader className='gap-2'>
				<Skeleton className='h-5 w-1/3' />
				<Skeleton className='h-5 w-full' />
			</CardHeader>
			<CardContent className='flex flex-1 flex-col gap-6'>
				<Skeleton className='h-12 w-2/5' />
			</CardContent>
			<CardFooter>
				<Skeleton className='h-10 w-full' />
			</CardFooter>
		</Card>
	)
}
