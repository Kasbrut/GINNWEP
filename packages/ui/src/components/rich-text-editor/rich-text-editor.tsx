import './code-block.css'

import {
	BlockquotePlugin,
	BoldPlugin,
	CodePlugin,
	H1Plugin,
	H2Plugin,
	H3Plugin,
	ItalicPlugin,
	StrikethroughPlugin,
	UnderlinePlugin
} from '@platejs/basic-nodes/react'
import {
	CodeBlockPlugin,
	CodeLinePlugin,
	CodeSyntaxPlugin
} from '@platejs/code-block/react'
import { LinkPlugin } from '@platejs/link/react'
import {
	BulletedListPlugin,
	ListItemContentPlugin,
	ListItemPlugin,
	ListPlugin,
	NumberedListPlugin
} from '@platejs/list-classic/react'
import { MentionInputPlugin, MentionPlugin } from '@platejs/mention/react'
import { SlashInputPlugin, SlashPlugin } from '@platejs/slash-command/react'
import { useTranslation } from '@repo/i18n'
import { common, createLowlight } from 'lowlight'
import { sanitizeUrl, TrailingBlockPlugin } from 'platejs'
import {
	ParagraphPlugin,
	Plate,
	PlateContent,
	PlateElement,
	PlateLeaf,
	type PlateLeafProps,
	usePlateEditor
} from 'platejs/react'
import {
	type ComponentProps,
	createContext,
	type KeyboardEventHandler,
	type ReactElement,
	type Ref,
	useContext,
	useImperativeHandle,
	useState
} from 'react'
import { useIsMobile } from '#hooks/use-mobile'
import { cn } from '#lib/utils'
import {
	MentionablesContext,
	MentionElement,
	MentionInputElement
} from './mention'
import { SlashInputElement, SlashToolbarItemsContext } from './slash'
import { DEFAULT_TOOLBAR, INLINE_TOOLBAR, Toolbar } from './toolbar'
import {
	EMPTY_RICH_TEXT_VALUE,
	LINK_ALLOWED_SCHEMES,
	plateValueToRichTextValue,
	type RichTextValue,
	richTextValueToPlateValue
} from './value'

export interface RichTextEditorHandle {
	focus: () => void
	getValue: () => RichTextValue
	setValue: (value: RichTextValue) => void
}

const EMPTY_VALUE = richTextValueToPlateValue(EMPTY_RICH_TEXT_VALUE)

function CodeSyntaxLeaf(
	props: PlateLeafProps<{ text: string; className?: string }>
) {
	return <PlateLeaf {...props} as='span' className={props.leaf.className} />
}

export const SpoilerRevealContext = createContext<{
	revealed: boolean
	reveal: () => void
} | null>(null)

const SPOILER_REVEALED_CLASSNAME = 'rounded bg-foreground/15 px-1 text-inherit'

function SpoilerLeaf(props: PlateLeafProps<{ text: string }>) {
	const context = useContext(SpoilerRevealContext)
	/* Provider-less consumers (static rendering outside chat) keep their own per-leaf reveal state; with a provider, reveal state is message-wide and reactive. */
	const [locallyRevealed, setLocallyRevealed] = useState(false)
	const revealed = context ? context.revealed : locallyRevealed

	if (revealed) {
		return (
			<PlateLeaf
				{...props}
				as='span'
				className={SPOILER_REVEALED_CLASSNAME}
			/>
		)
	}

	return (
		<button
			className='slate-spoiler inline cursor-pointer rounded border-0 bg-foreground px-1 align-baseline font-[inherit] text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1'
			onClick={(event) => {
				event.preventDefault()
				event.stopPropagation()
				if (context) {
					context.reveal()
				} else {
					setLocallyRevealed(true)
				}
			}}
			type='button'
		>
			<PlateLeaf {...props} as='span' />
		</button>
	)
}

const lowlight = createLowlight(common)
lowlight.registerAlias('plaintext', ['plain'])

export function getRichTextEditorPlugins(props?: {
	mode?: 'full' | 'inline'
	mentionables?: { id: string; name: string }[]
	revealSpoiler?: boolean
}) {
	const mode = props?.mode ?? 'full'
	const inlinePlugins = [
		ParagraphPlugin.withComponent((p) => (
			<PlateElement
				{...p}
				as='p'
				className='min-w-0 break-words leading-6 [overflow-wrap:anywhere]'
			/>
		)),
		BoldPlugin.withComponent((p) => <PlateLeaf {...p} as='strong' />),
		ItalicPlugin.withComponent((p) => <PlateLeaf {...p} as='em' />),
		UnderlinePlugin.withComponent((p) => <PlateLeaf {...p} as='u' />),
		StrikethroughPlugin.withComponent((p) => <PlateLeaf {...p} as='s' />),
		CodePlugin.withComponent((p) => {
			if (p.leaf.spoiler === true && props?.revealSpoiler === true) {
				return (
					<PlateLeaf
						{...p}
						as='span'
						className={SPOILER_REVEALED_CLASSNAME}
					/>
				)
			}

			if (p.leaf.spoiler === true) {
				return <SpoilerLeaf {...p} />
			}

			return (
				<PlateLeaf
					{...p}
					as='code'
					className='mx-0.5 rounded bg-current/10 px-1 py-0.5 align-baseline font-mono text-[0.85em] text-inherit'
				/>
			)
		}),
		LinkPlugin.configure({
			options: {
				allowedSchemes: LINK_ALLOWED_SCHEMES
			}
		}).withComponent((p) => (
			<PlateElement
				{...p}
				as='a'
				className='underline underline-offset-2'
				href={
					typeof p.element.url === 'string'
						? (sanitizeUrl(p.element.url, {
								allowedSchemes: LINK_ALLOWED_SCHEMES
							}) ?? undefined)
						: undefined
				}
				rel='noreferrer'
				target='_blank'
			/>
		))
	]

	if (mode === 'inline') {
		return [...inlinePlugins, TrailingBlockPlugin]
	}

	return [
		...inlinePlugins,
		H1Plugin.withComponent((p) => (
			<PlateElement
				{...p}
				as='h1'
				className='mt-4 mb-2 font-semibold text-2xl'
			/>
		)),
		H2Plugin.withComponent((p) => (
			<PlateElement
				{...p}
				as='h2'
				className='mt-3 mb-2 font-semibold text-xl'
			/>
		)),
		H3Plugin.withComponent((p) => (
			<PlateElement
				{...p}
				as='h3'
				className='mt-3 mb-1 font-semibold text-lg'
			/>
		)),
		BlockquotePlugin.withComponent((p) => (
			<PlateElement
				{...p}
				as='blockquote'
				className='my-2 border-muted-foreground/30 border-l-2 pl-4 text-muted-foreground italic'
			/>
		)),
		ListPlugin,
		BulletedListPlugin.withComponent((p) => (
			<PlateElement {...p} as='ul' className='my-2 list-disc pl-6' />
		)),
		NumberedListPlugin.withComponent((p) => (
			<PlateElement {...p} as='ol' className='my-2 list-decimal pl-6' />
		)),
		ListItemPlugin.withComponent((p) => (
			<PlateElement {...p} as='li' className='leading-relaxed' />
		)),
		ListItemContentPlugin.withComponent((p) => (
			<PlateElement {...p} as='span' />
		)),
		CodeBlockPlugin.configure({
			options: {
				defaultLanguage: 'plaintext',
				lowlight
			}
		}).withComponent((p) => (
			<PlateElement
				{...p}
				as='pre'
				className='my-2 overflow-x-auto rounded-md border border-input bg-muted p-4 font-mono text-sm'
			/>
		)),
		CodeLinePlugin.withComponent((p) => <PlateElement {...p} as='div' />),
		CodeSyntaxPlugin.withComponent(CodeSyntaxLeaf),
		MentionPlugin.withComponent(MentionElement),
		...(props?.mentionables === undefined
			? []
			: [MentionInputPlugin.withComponent(MentionInputElement)]),
		SlashPlugin,
		SlashInputPlugin.withComponent(SlashInputElement),
		TrailingBlockPlugin
	]
}

export function RichTextEditor(props: {
	value?: RichTextValue
	onChange?: (value: RichTextValue) => void
	onKeyDown?: KeyboardEventHandler<HTMLDivElement>
	disabled?: boolean
	'aria-invalid'?: ComponentProps<'div'>['aria-invalid']
	'aria-label'?: ComponentProps<'div'>['aria-label']
	mode?: 'full' | 'inline'
	mentionables?: { id: string; name: string }[]
	placeholder?: string
	className?: string
	contentClassName?: string
	editableContainerClassName?: string
	ref?: Ref<RichTextEditorHandle>
}) {
	const translation = useTranslation()
	const isMobile = useIsMobile()

	const editor = usePlateEditor({
		plugins: getRichTextEditorPlugins({
			mode: props.mode ?? 'full',
			mentionables: props.mentionables,
			revealSpoiler: true
		}),
		value: structuredClone(
			props.value ? richTextValueToPlateValue(props.value) : EMPTY_VALUE
		)
	})

	useImperativeHandle(
		props.ref,
		() => ({
			focus() {
				editor.tf.focus()
			},
			getValue() {
				return plateValueToRichTextValue(editor.children)
			},
			setValue(value) {
				editor.tf.setValue(
					structuredClone(richTextValueToPlateValue(value))
				)
				editor.tf.focus({ edge: 'endEditor' })
			}
		}),
		[editor]
	)

	return (
		<div
			aria-disabled={props.disabled || undefined}
			aria-invalid={props['aria-invalid']}
			className={cn(
				'flex w-full min-w-0 flex-col rounded-md border border-input bg-transparent shadow-xs transition-[color,box-shadow] dark:bg-input/30',
				'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40',
				props.disabled && 'cursor-not-allowed opacity-50',
				props.className
			)}
		>
			<MentionablesContext.Provider value={props.mentionables ?? []}>
				<SlashToolbarItemsContext.Provider
					value={
						props.mode === 'inline'
							? INLINE_TOOLBAR
							: DEFAULT_TOOLBAR
					}
				>
					<Plate
						editor={editor}
						onValueChange={({ value }) =>
							props.onChange?.(plateValueToRichTextValue(value))
						}
						readOnly={props.disabled}
					>
						{!isMobile && (
							<div
								aria-disabled={props.disabled || undefined}
								className={cn(
									props.disabled &&
										'pointer-events-none opacity-50'
								)}
								inert={props.disabled || undefined}
							>
								<Toolbar
									items={
										props.mode === 'inline'
											? INLINE_TOOLBAR
											: DEFAULT_TOOLBAR
									}
								/>
							</div>
						)}
						<PlateContent
							aria-disabled={props.disabled || undefined}
							aria-invalid={props['aria-invalid']}
							aria-label={
								props['aria-label'] ??
								translation.t(
									'shared:rich_text_editor.editor_label'
								)
							}
							className={cn(
								'w-full min-w-0 whitespace-pre-wrap break-words px-3 py-2 text-base leading-6 outline-none [overflow-wrap:anywhere] [word-break:break-word] md:text-sm',
								props.disabled && 'cursor-default',
								props.disabled && 'pointer-events-none',
								props.contentClassName
							)}
							onKeyDown={props.onKeyDown}
							placeholder={props.placeholder}
							readOnly={props.disabled}
							renderEditable={
								props.disabled
									? undefined
									: (editable: ReactElement) => (
											<div
												className={cn(
													'max-h-72 min-h-16 min-w-0 overflow-y-auto',
													props.editableContainerClassName
												)}
											>
												{editable}
											</div>
										)
							}
						/>
					</Plate>
				</SlashToolbarItemsContext.Provider>
			</MentionablesContext.Provider>
		</div>
	)
}
