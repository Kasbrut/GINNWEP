import { toggleCodeBlock } from '@platejs/code-block'
import { type TKey, useTranslation } from '@repo/i18n'
import {
	Code2,
	Heading1,
	Heading2,
	Heading3,
	List,
	ListOrdered,
	Quote
} from 'lucide-react'
import { KEYS } from 'platejs'
import { PlateElement, type PlateElementProps } from 'platejs/react'
import { createContext, type ReactNode, useContext } from 'react'
import {
	InlineCombobox,
	InlineComboboxContent,
	InlineComboboxEmpty,
	InlineComboboxInput,
	InlineComboboxItem
} from './inline-combobox'
import type { ToolbarItem } from './toolbar'

const SLASH_COMMANDS: {
	block: string
	icon: ReactNode
	keywords: string[]
	label: TKey
	toolbarItem: Exclude<ToolbarItem, 'separator'>
}[] = [
	{
		block: KEYS.h1,
		icon: <Heading1 />,
		keywords: ['heading', 'title', 'h1'],
		label: 'shared:rich_text_editor.blocks.h1',
		toolbarItem: 'h1'
	},
	{
		block: KEYS.h2,
		icon: <Heading2 />,
		keywords: ['heading', 'subtitle', 'h2'],
		label: 'shared:rich_text_editor.blocks.h2',
		toolbarItem: 'h2'
	},
	{
		block: KEYS.h3,
		icon: <Heading3 />,
		keywords: ['heading', 'h3'],
		label: 'shared:rich_text_editor.blocks.h3',
		toolbarItem: 'h3'
	},
	{
		block: KEYS.ulClassic,
		icon: <List />,
		keywords: ['bullet', 'unordered', 'ul'],
		label: 'shared:rich_text_editor.blocks.bulleted_list',
		toolbarItem: 'bulleted_list'
	},
	{
		block: KEYS.olClassic,
		icon: <ListOrdered />,
		keywords: ['number', 'ordered', 'ol'],
		label: 'shared:rich_text_editor.blocks.numbered_list',
		toolbarItem: 'numbered_list'
	},
	{
		block: KEYS.blockquote,
		icon: <Quote />,
		keywords: ['quote', 'citation'],
		label: 'shared:rich_text_editor.blocks.blockquote',
		toolbarItem: 'blockquote'
	},
	{
		block: KEYS.codeBlock,
		icon: <Code2 />,
		keywords: ['code', 'snippet'],
		label: 'shared:rich_text_editor.blocks.code_block',
		toolbarItem: 'code_block'
	}
]

export const SlashToolbarItemsContext = createContext<ToolbarItem[]>([])

export function SlashInputElement(props: PlateElementProps) {
	const { t } = useTranslation()
	const toolbarItems = useContext(SlashToolbarItemsContext)
	const commands = SLASH_COMMANDS.filter((command) =>
		toolbarItems.includes(command.toolbarItem)
	)

	return (
		<PlateElement {...props} as='span'>
			<InlineCombobox>
				<span className='inline-flex items-baseline text-muted-foreground'>
					<InlineComboboxInput />
				</span>
				<InlineComboboxContent>
					<InlineComboboxEmpty>
						{t('shared:rich_text_editor.slash.empty')}
					</InlineComboboxEmpty>
					{commands.map((command) => (
						<InlineComboboxItem
							key={command.label}
							keywords={command.keywords}
							onClick={() => {
								if (command.block === KEYS.codeBlock) {
									toggleCodeBlock(props.editor)
								} else {
									props.editor.tf.toggleBlock(command.block)
								}
							}}
							value={t(command.label)}
						>
							{command.icon}
							{t(command.label)}
						</InlineComboboxItem>
					))}
				</InlineComboboxContent>
			</InlineCombobox>
			{props.children}
		</PlateElement>
	)
}
