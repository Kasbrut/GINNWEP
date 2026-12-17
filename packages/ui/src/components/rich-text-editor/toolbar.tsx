import { toggleCodeBlock } from '@platejs/code-block'
import {
	useListToolbarButton,
	useListToolbarButtonState
} from '@platejs/list-classic/react'
import { type TKey, useTranslation } from '@repo/i18n'
import {
	Bold,
	Code2,
	EyeOff,
	Heading1,
	Heading2,
	Heading3,
	Italic,
	List,
	ListOrdered,
	Quote,
	Strikethrough,
	Underline as UnderlineIcon
} from 'lucide-react'
import { KEYS, type TElement } from 'platejs'
import {
	useEditorRef,
	useEditorSelector,
	useMarkToolbarButton,
	useMarkToolbarButtonState
} from 'platejs/react'
import type { ReactNode } from 'react'
import { cn } from '#lib/utils'
import { Button } from '#ui/button'
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '#ui/select'
import { Separator } from '#ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '#ui/tooltip'

const ITEMS = {
	bold: {
		kind: 'mark',
		icon: <Bold />,
		label: 'shared:rich_text_editor.toolbar.bold',
		nodeType: KEYS.bold
	},
	italic: {
		kind: 'mark',
		icon: <Italic />,
		label: 'shared:rich_text_editor.toolbar.italic',
		nodeType: KEYS.italic
	},
	underline: {
		kind: 'mark',
		icon: <UnderlineIcon />,
		label: 'shared:rich_text_editor.toolbar.underline',
		nodeType: KEYS.underline
	},
	strikethrough: {
		kind: 'mark',
		icon: <Strikethrough />,
		label: 'shared:rich_text_editor.toolbar.strikethrough',
		nodeType: KEYS.strikethrough
	},
	code: {
		kind: 'mark',
		icon: <Code2 />,
		label: 'shared:rich_text_editor.toolbar.code',
		nodeType: KEYS.code
	},
	spoiler: {
		kind: 'mark',
		icon: <EyeOff />,
		label: 'shared:rich_text_editor.toolbar.spoiler',
		nodeType: 'spoiler'
	},
	h1: {
		kind: 'block',
		icon: <Heading1 />,
		label: 'shared:rich_text_editor.blocks.h1',
		nodeType: KEYS.h1
	},
	h2: {
		kind: 'block',
		icon: <Heading2 />,
		label: 'shared:rich_text_editor.blocks.h2',
		nodeType: KEYS.h2
	},
	h3: {
		kind: 'block',
		icon: <Heading3 />,
		label: 'shared:rich_text_editor.blocks.h3',
		nodeType: KEYS.h3
	},
	blockquote: {
		kind: 'block',
		icon: <Quote />,
		label: 'shared:rich_text_editor.blocks.blockquote',
		nodeType: KEYS.blockquote
	},
	code_block: {
		kind: 'block',
		icon: <Code2 />,
		label: 'shared:rich_text_editor.blocks.code_block',
		nodeType: KEYS.codeBlock
	},
	bulleted_list: {
		kind: 'list',
		icon: <List />,
		label: 'shared:rich_text_editor.blocks.bulleted_list',
		nodeType: KEYS.ulClassic
	},
	numbered_list: {
		kind: 'list',
		icon: <ListOrdered />,
		label: 'shared:rich_text_editor.blocks.numbered_list',
		nodeType: KEYS.olClassic
	}
} as const satisfies Record<
	string,
	{
		kind: 'mark' | 'block' | 'list'
		icon: ReactNode
		label: TKey
		nodeType: string
	}
>

export type ToolbarItem = keyof typeof ITEMS | 'separator'

export const DEFAULT_TOOLBAR: ToolbarItem[] = [
	'bold',
	'italic',
	'underline',
	'separator',
	'h1',
	'h2',
	'h3',
	'blockquote',
	'separator',
	'bulleted_list',
	'numbered_list',
	'code_block'
]

export const INLINE_TOOLBAR: ToolbarItem[] = [
	'bold',
	'italic',
	'underline',
	'strikethrough',
	'code',
	'spoiler'
]

export function Toolbar(props: { items: ToolbarItem[] }) {
	return (
		<div className='flex flex-wrap items-center gap-0.5 px-2 py-1'>
			{props.items.map((name, i) => {
				if (name === 'separator') {
					return (
						<Separator
							className='mx-1 h-4'
							// biome-ignore lint/suspicious/noArrayIndexKey: separators have no state and toolbar items are fixed config
							key={i}
							orientation='vertical'
						/>
					)
				}
				const item = ITEMS[name]
				const ToolbarButton = {
					mark: MarkToolbarButton,
					block: BlockToolbarButton,
					list: ListToolbarButton
				}[item.kind]
				return (
					<ToolbarButton
						icon={item.icon}
						key={name}
						label={item.label}
						nodeType={item.nodeType}
					/>
				)
			})}
			<CodeBlockLanguageSelect />
		</div>
	)
}

function ToolbarIconButton(props: {
	pressed?: boolean
	onClick: () => void
	onMouseDown?: (e: React.MouseEvent<HTMLButtonElement>) => void
	icon: ReactNode
	label: TKey
}) {
	const { t } = useTranslation()
	const label = t(props.label)
	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						aria-label={label}
						aria-pressed={props.pressed}
						className={cn(
							'size-7',
							props.pressed && 'bg-muted text-foreground'
						)}
						onClick={props.onClick}
						onMouseDown={props.onMouseDown}
						size='icon-sm'
						type='button'
						variant='ghost'
					/>
				}
			>
				{props.icon}
			</TooltipTrigger>
			<TooltipContent>{label}</TooltipContent>
		</Tooltip>
	)
}

function MarkToolbarButton(props: {
	icon: ReactNode
	label: TKey
	nodeType: string
}) {
	if (props.nodeType === 'spoiler') {
		return <SpoilerToolbarButton icon={props.icon} label={props.label} />
	}

	if (props.nodeType === KEYS.code) {
		return <CodeMarkToolbarButton {...props} />
	}

	return <DefaultMarkToolbarButton {...props} />
}

function CodeMarkToolbarButton(props: {
	icon: ReactNode
	label: TKey
	nodeType: string
}) {
	const editor = useEditorRef()
	const state = useMarkToolbarButtonState({ nodeType: props.nodeType })
	const button = useMarkToolbarButton(state)
	/* Spoilers ride the code mark with a spoiler flag; the code button must not light up for them, and clicking it converts the spoiler to plain inline code instead of toggling the shared code mark off. */
	const isSpoiler = useEditorSelector((e) => e.api.hasMark('spoiler'), [])
	return (
		<ToolbarIconButton
			icon={props.icon}
			label={props.label}
			{...button.props}
			onClick={() => {
				if (isSpoiler) {
					editor.tf.removeMark('spoiler')
					editor.tf.addMark('code', true)
					editor.tf.focus()
				} else {
					button.props.onClick()
				}
			}}
			pressed={button.props.pressed && !isSpoiler}
		/>
	)
}

function DefaultMarkToolbarButton(props: {
	icon: ReactNode
	label: TKey
	nodeType: string
}) {
	const state = useMarkToolbarButtonState({ nodeType: props.nodeType })
	const button = useMarkToolbarButton(state)
	return (
		<ToolbarIconButton
			icon={props.icon}
			label={props.label}
			{...button.props}
		/>
	)
}

function SpoilerToolbarButton(props: { icon: ReactNode; label: TKey }) {
	const editor = useEditorRef()
	const pressed = useEditorSelector((e) => e.api.hasMark('spoiler'), [])

	return (
		<ToolbarIconButton
			icon={props.icon}
			label={props.label}
			onClick={() => {
				if (pressed) {
					editor.tf.removeMark('spoiler')
					editor.tf.removeMark('code')
				} else {
					editor.tf.addMark('code', true)
					editor.tf.addMark('spoiler', true)
				}
				editor.tf.focus()
			}}
			onMouseDown={(e) => e.preventDefault()}
			pressed={pressed}
		/>
	)
}

function BlockToolbarButton(props: {
	icon: ReactNode
	label: TKey
	nodeType: string
}) {
	const editor = useEditorRef()
	const pressed = useEditorSelector(
		(e) =>
			e.api.some({
				match: (n) => (n as TElement).type === props.nodeType
			}),
		[props.nodeType]
	)
	return (
		<ToolbarIconButton
			icon={props.icon}
			label={props.label}
			onClick={() => {
				if (props.nodeType === KEYS.codeBlock) {
					toggleCodeBlock(editor)
				} else {
					editor.tf.toggleBlock(props.nodeType)
				}
			}}
			onMouseDown={(e) => e.preventDefault()}
			pressed={pressed}
		/>
	)
}

function ListToolbarButton(props: {
	icon: ReactNode
	label: TKey
	nodeType: string
}) {
	const state = useListToolbarButtonState({ nodeType: props.nodeType })
	const button = useListToolbarButton(state)
	return (
		<ToolbarIconButton
			icon={props.icon}
			label={props.label}
			{...button.props}
		/>
	)
}

const CODE_BLOCK_LANGUAGES = [
	{
		label: 'shared:rich_text_editor.code_block_languages.plain',
		value: 'plaintext'
	},
	{
		label: 'shared:rich_text_editor.code_block_languages.ts',
		value: 'ts'
	},
	{
		label: 'shared:rich_text_editor.code_block_languages.js',
		value: 'js'
	},
	{
		label: 'shared:rich_text_editor.code_block_languages.python',
		value: 'python'
	},
	{
		label: 'shared:rich_text_editor.code_block_languages.bash',
		value: 'bash'
	},
	{
		label: 'shared:rich_text_editor.code_block_languages.json',
		value: 'json'
	},
	{
		label: 'shared:rich_text_editor.code_block_languages.html',
		value: 'html'
	},
	{
		label: 'shared:rich_text_editor.code_block_languages.css',
		value: 'css'
	},
	{
		label: 'shared:rich_text_editor.code_block_languages.md',
		value: 'md'
	}
] as const satisfies { label: TKey; value: string }[]

function CodeBlockLanguageSelect() {
	const { t } = useTranslation()
	const editor = useEditorRef()
	const entry = useEditorSelector(
		(e) =>
			e.api.node<TElement & { lang?: string }>({
				match: (n) => (n as TElement).type === KEYS.codeBlock
			}),
		[]
	)

	if (!entry) {
		return null
	}

	return (
		<Select
			items={Object.fromEntries(
				CODE_BLOCK_LANGUAGES.map((language) => [
					language.value,
					t(language.label)
				])
			)}
			onValueChange={(next) => {
				if (!next) {
					return
				}

				editor.tf.setNodes({ lang: next }, { at: entry[1] })
			}}
			value={
				entry[0].lang === 'plain'
					? 'plaintext'
					: (entry[0].lang ?? 'plaintext')
			}
		>
			<SelectTrigger
				className='ml-auto text-xs data-[size=sm]:h-7'
				size='sm'
			>
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				<SelectGroup>
					{CODE_BLOCK_LANGUAGES.map((language) => (
						<SelectItem key={language.value} value={language.value}>
							{t(language.label)}
						</SelectItem>
					))}
				</SelectGroup>
			</SelectContent>
		</Select>
	)
}
