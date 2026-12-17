import { useTranslation } from '@repo/i18n'
import { Button } from '#ui/button'

/**
 * Ghost button that clears every inline filter at once. Place at the end
 * of an `<InlineFilters>` row. Render conditionally (e.g. only when at
 * least one filter is applied) from the call site — the component does
 * not own the visibility logic.
 *
 * The consumer owns the reset action — typically a `navigate` call that
 * strips all filter search params.
 */
export function InlineFiltersReset(props: { onReset: () => void }) {
	const { t } = useTranslation()

	return (
		<Button onClick={props.onReset} type='button' variant='ghost'>
			{t('shared:inline_filters.clear_all')}
		</Button>
	)
}
