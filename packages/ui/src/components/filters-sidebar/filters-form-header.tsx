import { useTranslation } from '@repo/i18n'
import { X } from 'lucide-react'
import { Button } from '#ui/button'
import {
	SheetClose,
	SheetDescription,
	SheetHeader,
	SheetTitle
} from '#ui/sheet'

function FiltersFormHeader() {
	const { t } = useTranslation()

	return (
		<SheetHeader className='flex-row items-center justify-between gap-2 border-b'>
			<SheetTitle>{t('shared:filters_sidebar.title')}</SheetTitle>
			<SheetDescription className='sr-only'>
				{t('shared:filters_sidebar.title')}
			</SheetDescription>
			<SheetClose
				render={<Button size='icon-sm' type='button' variant='ghost' />}
			>
				<X />
				<span className='sr-only'>Close</span>
			</SheetClose>
		</SheetHeader>
	)
}

export { FiltersFormHeader }
