import { type ComponentProps, createContext, type ReactNode, use } from 'react'
import { useIsMobile } from '#hooks/use-mobile'
import { cn } from '#lib/utils'
import {
	AlertDialog,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle
} from '#ui/alert-dialog'
import { Button } from '#ui/button'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from '#ui/dialog'
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerHeader,
	DrawerTitle
} from '#ui/drawer'
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle
} from '#ui/sheet'

/** Dialog on desktop, bottom Drawer on mobile — parts read this to pick their primitive. */
const ResponsiveDialogContext = createContext(false)

export function ResponsiveDialog(props: {
	children: ReactNode
	onOpenChange?: (open: boolean) => void
	onOpenChangeComplete?: (open: boolean) => void
	open?: boolean
}) {
	if (useIsMobile()) {
		return (
			<ResponsiveDialogContext value={true}>
				{/* vaul's onAnimationEnd is its onOpenChangeComplete: it fires with the settled open state after the drawer animation. */}
				<Drawer
					onAnimationEnd={props.onOpenChangeComplete}
					onOpenChange={props.onOpenChange}
					open={props.open}
				>
					{props.children}
				</Drawer>
			</ResponsiveDialogContext>
		)
	}

	return (
		<ResponsiveDialogContext value={false}>
			<Dialog
				onOpenChange={props.onOpenChange}
				onOpenChangeComplete={props.onOpenChangeComplete}
				open={props.open}
			>
				{props.children}
			</Dialog>
		</ResponsiveDialogContext>
	)
}

export function ResponsiveDialogContent(
	props: Omit<ComponentProps<typeof DialogContent>, 'className'> & {
		className?: string
	}
) {
	if (use(ResponsiveDialogContext)) {
		return (
			<DrawerContent className={cn('gap-4 p-4', props.className)}>
				{props.children}
			</DrawerContent>
		)
	}

	return <DialogContent {...props} />
}

export function ResponsiveDialogHeader(props: ComponentProps<'div'>) {
	return <DialogHeader {...props} />
}

export function ResponsiveDialogFooter(props: ComponentProps<'div'>) {
	return <DialogFooter {...props} />
}

export function ResponsiveDialogTitle(
	props: Omit<ComponentProps<typeof DialogTitle>, 'className'> & {
		className?: string
	}
) {
	if (use(ResponsiveDialogContext)) {
		return (
			<DrawerTitle className={props.className}>
				{props.children}
			</DrawerTitle>
		)
	}

	return <DialogTitle {...props} />
}

export function ResponsiveDialogDescription(
	props: Omit<ComponentProps<typeof DialogDescription>, 'className'> & {
		className?: string
	}
) {
	if (use(ResponsiveDialogContext)) {
		return (
			<DrawerDescription className={props.className}>
				{props.children}
			</DrawerDescription>
		)
	}

	return <DialogDescription {...props} />
}

/** AlertDialog on desktop, bottom Drawer on mobile — for destructive confirmations. */
const ResponsiveAlertDialogContext = createContext(false)

export function ResponsiveAlertDialog(props: {
	children: ReactNode
	onOpenChange?: (open: boolean) => void
	onOpenChangeComplete?: (open: boolean) => void
	open?: boolean
}) {
	if (useIsMobile()) {
		return (
			<ResponsiveAlertDialogContext value={true}>
				<Drawer
					onAnimationEnd={props.onOpenChangeComplete}
					onOpenChange={props.onOpenChange}
					open={props.open}
				>
					{props.children}
				</Drawer>
			</ResponsiveAlertDialogContext>
		)
	}

	return (
		<ResponsiveAlertDialogContext value={false}>
			<AlertDialog
				onOpenChange={props.onOpenChange}
				onOpenChangeComplete={props.onOpenChangeComplete}
				open={props.open}
			>
				{props.children}
			</AlertDialog>
		</ResponsiveAlertDialogContext>
	)
}

export function ResponsiveAlertDialogContent(
	props: Omit<ComponentProps<typeof AlertDialogContent>, 'className'> & {
		className?: string
	}
) {
	if (use(ResponsiveAlertDialogContext)) {
		return (
			<DrawerContent className={cn('gap-4 p-4', props.className)}>
				{props.children}
			</DrawerContent>
		)
	}

	return <AlertDialogContent {...props} />
}

export function ResponsiveAlertDialogHeader(props: ComponentProps<'div'>) {
	const Header = use(ResponsiveAlertDialogContext)
		? DrawerHeader
		: AlertDialogHeader

	return <Header {...props} />
}

export function ResponsiveAlertDialogFooter(props: ComponentProps<'div'>) {
	const Footer = use(ResponsiveAlertDialogContext)
		? DrawerFooter
		: AlertDialogFooter

	return <Footer {...props} />
}

export function ResponsiveAlertDialogTitle(
	props: Omit<ComponentProps<typeof AlertDialogTitle>, 'className'> & {
		className?: string
	}
) {
	if (use(ResponsiveAlertDialogContext)) {
		return (
			<DrawerTitle className={props.className}>
				{props.children}
			</DrawerTitle>
		)
	}

	return <AlertDialogTitle {...props} />
}

export function ResponsiveAlertDialogDescription(
	props: Omit<ComponentProps<typeof AlertDialogDescription>, 'className'> & {
		className?: string
	}
) {
	if (use(ResponsiveAlertDialogContext)) {
		return (
			<DrawerDescription className={props.className}>
				{props.children}
			</DrawerDescription>
		)
	}

	return <AlertDialogDescription {...props} />
}

export function ResponsiveConfirmDialog(props: {
	cancelLabel: string
	confirmLabel: string
	description: string
	onClose: () => void
	onConfirm: () => void
	onOpenChangeComplete?: (open: boolean) => void
	open: boolean
	pending: boolean
	title: string
	variant?: ComponentProps<typeof Button>['variant']
}) {
	return (
		<ResponsiveAlertDialog
			onOpenChange={(open) => {
				if (!(open || props.pending)) {
					props.onClose()
				}
			}}
			onOpenChangeComplete={props.onOpenChangeComplete}
			open={props.open}
		>
			<ResponsiveAlertDialogContent className='sm:max-w-md'>
				<ResponsiveAlertDialogHeader>
					<ResponsiveAlertDialogTitle>
						{props.title}
					</ResponsiveAlertDialogTitle>
					<ResponsiveAlertDialogDescription>
						{props.description}
					</ResponsiveAlertDialogDescription>
				</ResponsiveAlertDialogHeader>
				<ResponsiveAlertDialogFooter>
					<Button
						disabled={props.pending}
						onClick={props.onClose}
						variant='outline'
					>
						{props.cancelLabel}
					</Button>
					<Button
						disabled={props.pending}
						onClick={props.onConfirm}
						variant={props.variant ?? 'destructive'}
					>
						{props.confirmLabel}
					</Button>
				</ResponsiveAlertDialogFooter>
			</ResponsiveAlertDialogContent>
		</ResponsiveAlertDialog>
	)
}

/** Side Sheet on desktop, bottom Drawer on mobile — for create/edit panels. */
const ResponsiveSheetContext = createContext(false)

export function ResponsiveSheet(props: {
	children: ReactNode
	onOpenChange?: (open: boolean) => void
	open?: boolean
}) {
	const isMobile = useIsMobile()
	const Root = isMobile ? Drawer : Sheet

	return (
		<ResponsiveSheetContext value={isMobile}>
			<Root onOpenChange={props.onOpenChange} open={props.open}>
				{props.children}
			</Root>
		</ResponsiveSheetContext>
	)
}

export function ResponsiveSheetContent(
	props: Omit<ComponentProps<typeof SheetContent>, 'className'> & {
		className?: string
	}
) {
	if (use(ResponsiveSheetContext)) {
		return (
			<DrawerContent className={props.className}>
				{props.children}
			</DrawerContent>
		)
	}

	return <SheetContent {...props} />
}

export function ResponsiveSheetHeader(props: ComponentProps<'div'>) {
	const Header = use(ResponsiveSheetContext) ? DrawerHeader : SheetHeader

	return <Header {...props} />
}

export function ResponsiveSheetFooter(props: ComponentProps<'div'>) {
	const Footer = use(ResponsiveSheetContext) ? DrawerFooter : SheetFooter

	return <Footer {...props} />
}

export function ResponsiveSheetTitle(
	props: Omit<ComponentProps<typeof SheetTitle>, 'className'> & {
		className?: string
	}
) {
	if (use(ResponsiveSheetContext)) {
		return (
			<DrawerTitle className={props.className}>
				{props.children}
			</DrawerTitle>
		)
	}

	return <SheetTitle {...props} />
}

export function ResponsiveSheetDescription(
	props: Omit<ComponentProps<typeof SheetDescription>, 'className'> & {
		className?: string
	}
) {
	if (use(ResponsiveSheetContext)) {
		return (
			<DrawerDescription className={props.className}>
				{props.children}
			</DrawerDescription>
		)
	}

	return <SheetDescription {...props} />
}
