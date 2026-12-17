import { Button } from '@repo/ui/button'
import {
	ResponsiveAlertDialog,
	ResponsiveAlertDialogContent,
	ResponsiveAlertDialogDescription,
	ResponsiveAlertDialogHeader,
	ResponsiveAlertDialogTitle
} from '@repo/ui/components/responsive-dialog'
import { Spinner } from '@repo/ui/spinner'
import { useTranslation } from '@/lib/i18n'

export function DeleteMessagesDialog(props: {
	canDeleteForEveryone: boolean
	count: number
	onClose: () => void
	onDeleteForEveryone: () => void
	onDeleteForMe: () => void
	onOpenChangeComplete?: (open: boolean) => void
	open: boolean
	pending: boolean
	pendingTarget: 'for-everyone' | 'for-me' | undefined
}) {
	const translation = useTranslation()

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
						{translation.t('chat:thread.delete_messages_title', {
							count: props.count
						})}
					</ResponsiveAlertDialogTitle>
					<ResponsiveAlertDialogDescription>
						{translation.t(
							'chat:thread.delete_messages_description'
						)}
					</ResponsiveAlertDialogDescription>
				</ResponsiveAlertDialogHeader>
				<div className='flex flex-col gap-2'>
					<div className='flex gap-2'>
						{props.canDeleteForEveryone && (
							<Button
								className='min-w-0 flex-1'
								disabled={props.pending}
								onClick={props.onDeleteForEveryone}
								variant='destructive'
							>
								{props.pending &&
									props.pendingTarget === 'for-everyone' && (
										<Spinner />
									)}
								{translation.t(
									'chat:thread.delete_for_everyone'
								)}
							</Button>
						)}
						<Button
							className='min-w-0 flex-1'
							disabled={props.pending}
							onClick={props.onDeleteForMe}
							variant='destructive'
						>
							{props.pending &&
								props.pendingTarget === 'for-me' && <Spinner />}
							{translation.t('chat:thread.delete_for_me')}
						</Button>
					</div>
					<Button
						className='w-full'
						disabled={props.pending}
						onClick={props.onClose}
						variant='outline'
					>
						{translation.t('common:cancel')}
					</Button>
				</div>
			</ResponsiveAlertDialogContent>
		</ResponsiveAlertDialog>
	)
}
