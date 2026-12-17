import { Button } from '@repo/ui/button'
import { Pencil } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

/** The shared "Edit" trigger for an editable section header. */
function EditButton(props: { onClick: () => void }) {
	const { t } = useTranslation()
	return (
		<Button
			className='gap-1.5 text-muted-foreground'
			onClick={props.onClick}
			size='sm'
			type='button'
			variant='link'
		>
			<Pencil className='size-3.5' />
			{t('common:edit')}
		</Button>
	)
}

export { EditButton }
