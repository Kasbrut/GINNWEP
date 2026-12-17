import type { AdminExportUsersData } from '@repo/sdk/gen'
import { Button } from '@repo/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger
} from '@repo/ui/dropdown-menu'
import { Spinner } from '@repo/ui/spinner'
import { ChevronDown, Download, FileSpreadsheet, FileText } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

type ExportFormat = AdminExportUsersData['body']['format']

function TableExportMenu(props: {
	pending: boolean
	onSelectFormat: (format: ExportFormat) => void
}) {
	const { t } = useTranslation()

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						disabled={props.pending}
						size='sm'
						type='button'
						variant='outline'
					>
						{props.pending ? <Spinner /> : <Download />}
						{t('admin-exports:dialog.button')}
						<ChevronDown />
					</Button>
				}
			/>
			<DropdownMenuContent align='end' className='w-40'>
				<DropdownMenuItem
					disabled={props.pending}
					onClick={() => props.onSelectFormat('csv')}
				>
					<FileText />
					{t('admin-exports:dialog.format.csv')}
				</DropdownMenuItem>
				<DropdownMenuItem
					disabled={props.pending}
					onClick={() => props.onSelectFormat('xlsx')}
				>
					<FileSpreadsheet />
					{t('admin-exports:dialog.format.xlsx')}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

export { TableExportMenu }
