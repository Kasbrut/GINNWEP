import { Button } from '@repo/ui/button'
import { CommandShortcut } from '@repo/ui/command'
import { useCommandPalette } from '@repo/ui/modules/command-palette/components/command-palette-provider'
import { SearchIcon } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

export function CommandPaletteTrigger() {
	const { t } = useTranslation()
	const { setOpen } = useCommandPalette()

	return (
		<Button
			className='w-full justify-start gap-2 text-muted-foreground group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0'
			onClick={() => setOpen(true)}
			variant='outline'
		>
			<SearchIcon className='size-4 shrink-0' />
			<span className='group-data-[collapsible=icon]:hidden'>
				{t('command-palette:trigger_label')}
			</span>
			<CommandShortcut className='group-data-[collapsible=icon]:hidden'>
				{t('command-palette:shortcut_hint')}
			</CommandShortcut>
		</Button>
	)
}
