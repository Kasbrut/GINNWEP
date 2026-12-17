import { useTranslation } from '@repo/i18n'
import { Filter } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Badge } from '#ui/badge'
import { Button } from '#ui/button'
import { Sheet, SheetContent, SheetTrigger } from '#ui/sheet'

interface FiltersSidebarProps {
	count?: number
	children: (props: { onClose: () => void }) => ReactNode
}

function FiltersSidebar({ count = 0, children }: FiltersSidebarProps) {
	const { t } = useTranslation()
	const [open, setOpen] = useState(false)

	return (
		<Sheet onOpenChange={setOpen} open={open}>
			<SheetTrigger
				render={
					<Button variant='outline'>
						<Filter />
						{t('shared:filters_sidebar.title')}
						{count > 0 && <Badge>{count}</Badge>}
					</Button>
				}
			/>
			<SheetContent showCloseButton={false} side='right'>
				{children({ onClose: () => setOpen(false) })}
			</SheetContent>
		</Sheet>
	)
}

export { FiltersSidebar }
export type { FiltersSidebarProps }
