import { Button } from '@repo/ui/button'
import { Checkbox } from '@repo/ui/checkbox'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from '@repo/ui/dialog'
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger
} from '@repo/ui/tooltip'
import { formatError } from '@repo/ui/utils'
import { Copy, Download } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'

function BackupCodesDialog(props: {
	backupCodes: string[] | null
	open: boolean
	onOpenChange: (open: boolean) => void
}) {
	const { backupCodes } = props
	return (
		<Dialog onOpenChange={props.onOpenChange} open={props.open}>
			{/* size to the codes grid; the sm: override keeps it off DialogContent's default sm:max-w-lg */}
			<DialogContent className='w-fit max-w-[calc(100%-2rem)] sm:max-w-[calc(100%-2rem)]'>
				{backupCodes && (
					<BackupCodesDialogContent
						backupCodes={backupCodes}
						onClose={() => props.onOpenChange(false)}
					/>
				)}
			</DialogContent>
		</Dialog>
	)
}

function BackupCodesDialogContent(props: {
	backupCodes: string[]
	onClose: () => void
}) {
	const { t } = useTranslation()
	const [acknowledged, setAcknowledged] = useState(false)
	return (
		<>
			<DialogHeader className='max-w-md'>
				<DialogTitle>
					{t('profile:security.access.two_factor.backup_codes_title')}
				</DialogTitle>
				<DialogDescription>
					{t('profile:security.access.two_factor.backup_codes_label')}
				</DialogDescription>
			</DialogHeader>
			<ul className='grid w-max min-w-0 max-w-full grid-cols-2 gap-1 font-mono text-xs sm:grid-cols-3 md:grid-cols-4'>
				{props.backupCodes.map((code) => (
					<li
						className='min-w-0 break-all rounded bg-muted px-2 py-1'
						key={code}
					>
						{code}
					</li>
				))}
			</ul>
			<BackupCodesActions backupCodes={props.backupCodes} />
			<div className='flex items-center gap-2'>
				<Checkbox
					checked={acknowledged}
					id='backup-codes-ack'
					onCheckedChange={(value) => setAcknowledged(value === true)}
				/>
				<label
					className='select-none text-muted-foreground text-sm'
					htmlFor='backup-codes-ack'
				>
					{t(
						'profile:security.access.two_factor.backup_codes_acknowledge'
					)}
				</label>
			</div>
			<DialogFooter>
				<Button disabled={!acknowledged} onClick={props.onClose}>
					{t('profile:security.access.two_factor.backup_codes_done')}
				</Button>
			</DialogFooter>
		</>
	)
}

function BackupCodesActions(props: { backupCodes: string[] }) {
	const { t } = useTranslation()
	const codesText = props.backupCodes.join('\n')
	const copyLabel = t('profile:security.access.two_factor.backup_codes_copy')
	const downloadLabel = t(
		'profile:security.access.two_factor.backup_codes_download'
	)

	const handleCopy = async () => {
		try {
			await navigator.clipboard.writeText(codesText)
			toast.success(
				t('profile:security.access.two_factor.backup_codes_copied')
			)
		} catch (error) {
			toast.error(formatError(error))
		}
	}

	const handleDownload = () => {
		const blob = new Blob([codesText], { type: 'text/plain' })
		const url = URL.createObjectURL(blob)
		const link = document.createElement('a')
		link.href = url
		link.download = 'two-factor-backup-codes.txt'
		link.click()
		URL.revokeObjectURL(url)
	}

	return (
		<TooltipProvider delay={300}>
			<div className='flex gap-2'>
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								aria-label={downloadLabel}
								onClick={handleDownload}
								size='icon-sm'
								type='button'
								variant='outline'
							/>
						}
					>
						<Download />
					</TooltipTrigger>
					<TooltipContent>{downloadLabel}</TooltipContent>
				</Tooltip>
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								aria-label={copyLabel}
								onClick={handleCopy}
								size='icon-sm'
								type='button'
								variant='outline'
							/>
						}
					>
						<Copy />
					</TooltipTrigger>
					<TooltipContent>{copyLabel}</TooltipContent>
				</Tooltip>
			</div>
		</TooltipProvider>
	)
}

export { BackupCodesDialog }
