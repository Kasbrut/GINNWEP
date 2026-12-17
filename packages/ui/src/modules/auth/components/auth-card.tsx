import type { ReactNode } from 'react'

// Content column of a single auth screen: constrains width and stacks header +
// body with the auth rhythm. Composed by each screen inside the shell's
// (centered) form cell, so the structure stays explicit in the screen.
export function AuthCard(props: { children: ReactNode }) {
	return (
		<div className='flex w-full max-w-sm flex-col gap-8'>
			{props.children}
		</div>
	)
}

export function AuthCardHeader(props: {
	title: string
	description?: string
	/** Sized by the caller — a lucide icon, a brand img, anything. */
	icon?: ReactNode
}) {
	return (
		<div className='flex flex-col items-center gap-2 text-center'>
			{props.icon}
			<h1 className='font-bold text-xl'>{props.title}</h1>
			{props.description != null && (
				<p className='text-muted-foreground text-sm'>
					{props.description}
				</p>
			)}
		</div>
	)
}

// Stacks a screen's body under the header: the form, plus any separator +
// alternate sign-in below it.
export function AuthCardBody(props: { children: ReactNode }) {
	return <div className='flex flex-col gap-5'>{props.children}</div>
}
