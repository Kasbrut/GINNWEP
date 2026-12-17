import { useDebouncedInput } from '@repo/ui/hooks/use-debounced-input'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput
} from '@repo/ui/input-group'
import { Search, X } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { CHATBOT_SEARCH_MAX_QUERY_LENGTH } from '@/routes/(private)/chatbot/-query/query-options'

export function ConversationSearchField(props: {
	onQueryChange: (query: string) => void
	value: string
}) {
	const translation = useTranslation()
	const { clear, onChange, value } = useDebouncedInput({
		delay: 500,
		onDebouncedChange: props.onQueryChange,
		value: props.value
	})

	return (
		<InputGroup>
			<InputGroupAddon>
				<Search />
			</InputGroupAddon>
			<InputGroupInput
				aria-label={translation.t('chatbot:list.search_label')}
				className='select-text'
				maxLength={CHATBOT_SEARCH_MAX_QUERY_LENGTH}
				onChange={(event) => onChange(event.target.value)}
				onKeyDown={(event) => event.key === 'Escape' && clear()}
				placeholder={translation.t('chatbot:list.search_placeholder')}
				value={value}
			/>
			{value.length > 0 && (
				<InputGroupAddon align='inline-end'>
					<InputGroupButton
						aria-label={translation.t('chatbot:list.search_clear')}
						onClick={clear}
					>
						<X />
					</InputGroupButton>
				</InputGroupAddon>
			)}
		</InputGroup>
	)
}
