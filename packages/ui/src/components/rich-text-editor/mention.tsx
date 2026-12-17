import { getMentionOnSelectItem } from '@platejs/mention'
import { useTranslation } from '@repo/i18n'
import type { TElement } from 'platejs'
import { PlateElement, type PlateElementProps } from 'platejs/react'
import { createContext, useContext, useState } from 'react'
import {
	InlineCombobox,
	InlineComboboxContent,
	InlineComboboxEmpty,
	InlineComboboxInput,
	InlineComboboxItem
} from './inline-combobox'

export const MentionablesContext = createContext<
	{ id: string; name: string }[]
>([])

const onSelectMention = getMentionOnSelectItem()

export function MentionElement(
	props: PlateElementProps<TElement & { value: string }>
) {
	return (
		<PlateElement
			{...props}
			as='span'
			attributes={{
				...props.attributes,
				contentEditable: false,
				'data-slate-value': props.element.value
			}}
			className='inline-block cursor-default rounded-sm bg-primary/10 px-1 align-baseline font-medium text-primary'
		>
			@{props.element.value}
			{props.children}
		</PlateElement>
	)
}

export function MentionInputElement(props: PlateElementProps) {
	const { t } = useTranslation()
	const mentionables = useContext(MentionablesContext)
	const [search, setSearch] = useState('')

	return (
		<PlateElement {...props} as='span'>
			<InlineCombobox setValue={setSearch} trigger='@'>
				<span className='inline-flex items-baseline rounded-sm bg-primary/10 px-1 align-baseline text-primary ring-ring focus-within:ring-2'>
					<InlineComboboxInput />
				</span>
				<InlineComboboxContent>
					<InlineComboboxEmpty>
						{t('shared:rich_text_editor.mention.empty')}
					</InlineComboboxEmpty>
					{mentionables.map((mentionable) => (
						<InlineComboboxItem
							key={mentionable.id}
							onClick={() =>
								onSelectMention(
									props.editor,
									{
										key: mentionable.id,
										text: mentionable.name
									},
									search
								)
							}
							value={mentionable.name}
						>
							{mentionable.name}
						</InlineComboboxItem>
					))}
				</InlineComboboxContent>
			</InlineCombobox>
			{props.children}
		</PlateElement>
	)
}
