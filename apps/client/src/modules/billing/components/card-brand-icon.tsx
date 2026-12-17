import { CreditCardIcon } from 'lucide-react'

// Brand marks are logos: their colors are fixed by the brand, not the theme.
function VisaMark() {
	return (
		<svg aria-hidden='true' className='h-4 w-9' viewBox='0 0 48 16'>
			<text
				fill='#1A1F71'
				fontFamily='ui-sans-serif, system-ui, sans-serif'
				fontSize='13'
				fontStyle='italic'
				fontWeight='800'
				textAnchor='middle'
				x='24'
				y='13'
			>
				VISA
			</text>
		</svg>
	)
}

function MastercardMark() {
	return (
		<svg aria-hidden='true' className='h-5 w-8' viewBox='0 0 32 20'>
			<circle cx='12' cy='10' fill='#EB001B' r='9' />
			<circle cx='20' cy='10' fill='#F79E1B' r='9' />
			<path
				d='M16 2.7a9 9 0 0 1 0 14.6 9 9 0 0 1 0-14.6Z'
				fill='#FF5F00'
			/>
		</svg>
	)
}

function AmexMark() {
	return (
		<svg aria-hidden='true' className='h-5 w-9' viewBox='0 0 48 20'>
			<rect fill='#2E77BC' height='20' rx='3' width='48' />
			<text
				fill='#fff'
				fontFamily='ui-sans-serif, system-ui, sans-serif'
				fontSize='10'
				fontWeight='700'
				textAnchor='middle'
				x='24'
				y='14'
			>
				AMEX
			</text>
		</svg>
	)
}

function brandMark(brand: string | null) {
	switch (brand?.toLowerCase()) {
		case 'visa':
			return <VisaMark />
		case 'mastercard':
			return <MastercardMark />
		case 'amex':
		case 'american_express':
			return <AmexMark />
		default:
			return <CreditCardIcon className='size-4 text-muted-foreground' />
	}
}

/**
 * Leading brand mark for a saved payment method. `brand` is the free-form
 * lowercase string from the BE (e.g. `visa`); unknown brands and non-card
 * methods fall back to a generic card glyph.
 */
export function CardBrandIcon(props: { brand: string | null }) {
	return (
		<span className='flex h-9 w-13 shrink-0 items-center justify-center rounded-md border border-border bg-card'>
			{brandMark(props.brand)}
		</span>
	)
}
