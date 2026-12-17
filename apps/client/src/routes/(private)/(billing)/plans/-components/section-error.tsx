import { Button } from '@repo/ui/button'
import {
	Empty,
	EmptyContent,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle
} from '@repo/ui/empty'
import { AlertCircleIcon } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

/** In-page failure state for a pricing section: generic message + retry. */
export function SectionError(props: { onRetry: () => void }) {
	const { t } = useTranslation()

	return (
		<Empty>
			<EmptyHeader>
				<EmptyMedia variant='icon'>
					<AlertCircleIcon />
				</EmptyMedia>
				<EmptyTitle>{t('billing:errors.generic')}</EmptyTitle>
			</EmptyHeader>
			<EmptyContent>
				<Button onClick={props.onRetry} variant='outline'>
					{t('common:app_fallbacks.try_again')}
				</Button>
			</EmptyContent>
		</Empty>
	)
}
