import { Button } from '@repo/ui/button'
import { Check, Copy } from 'lucide-react'
import {
	type ComponentProps,
	cloneElement,
	isValidElement,
	type ReactNode,
	useState
} from 'react'
import { toast } from 'sonner'
import { type Components, type ExtraProps, Streamdown } from 'streamdown'
import { useTranslation } from '@/lib/i18n'
import 'streamdown/styles.css'
import './markdown.css'

const chatbotMarkdownComponents = {
	a: ChatbotMarkdownLink,
	code: ChatbotMarkdownCode,
	inlineCode: ChatbotMarkdownInlineCode,
	pre: ChatbotMarkdownPre,
	table: ChatbotMarkdownTable,
	td: ChatbotMarkdownTableCell,
	th: ChatbotMarkdownTableHeaderCell
} satisfies Components

/**
 * `isAnimating` is driven by the active stream; persisted replies render statically.
 * Streamdown's own controls render broken here (floating icons, collapsed code
 * whitespace), so `controls={false}` and a local code block owns the copy button.
 */
export function ChatbotMarkdown(props: {
	children: string
	isAnimating?: boolean
}) {
	return (
		<Streamdown
			animated={{
				animation: 'slideUp',
				duration: 300,
				sep: 'char',
				stagger: 0
			}}
			className='chatbot-markdown'
			components={chatbotMarkdownComponents}
			controls={false}
			isAnimating={props.isAnimating ?? false}
			lineNumbers={false}
			mode='streaming'
		>
			{props.children}
		</Streamdown>
	)
}

function ChatbotMarkdownLink(props: ComponentProps<'a'> & ExtraProps) {
	return (
		<a href={props.href} rel='noreferrer' target='_blank'>
			{props.children}
		</a>
	)
}

function ChatbotMarkdownPre(props: ComponentProps<'pre'> & ExtraProps) {
	if (isValidElement<{ 'data-block'?: string }>(props.children)) {
		return cloneElement(props.children, { 'data-block': 'true' })
	}

	return <>{props.children}</>
}

function ChatbotMarkdownInlineCode(props: ComponentProps<'code'> & ExtraProps) {
	return (
		<code className='chatbot-markdown-inline-code'>{props.children}</code>
	)
}

function ChatbotMarkdownCode(
	props: ComponentProps<'code'> & ExtraProps & { 'data-block'?: string }
) {
	const language = props.className
		?.split(' ')
		.find((part) => part.startsWith('language-'))
		?.slice('language-'.length)

	if (language === undefined && props['data-block'] === undefined) {
		return (
			<code className='chatbot-markdown-inline-code'>
				{props.children}
			</code>
		)
	}

	return (
		<ChatbotMarkdownCodeBlock language={language}>
			{props.children}
		</ChatbotMarkdownCodeBlock>
	)
}

function ChatbotMarkdownCodeBlock(props: {
	children: ReactNode
	language: string | undefined
}) {
	const translation = useTranslation()
	const [copied, setCopied] = useState(false)

	async function copyCode() {
		try {
			await navigator.clipboard.writeText(getTextContent(props.children))
			setCopied(true)
			setTimeout(() => setCopied(false), 1200)
			toast.success(translation.t('chatbot:thread.copy_success'))
		} catch {
			toast.error(translation.t('chatbot:thread.copy_error'))
		}
	}

	return (
		<div
			className='chatbot-markdown-code-block'
			data-language={props.language}
		>
			<div className='chatbot-markdown-code-header'>
				<span>{props.language ?? 'text'}</span>
				<Button
					aria-label={translation.t('chatbot:thread.copy')}
					onClick={copyCode}
					size='icon-xs'
					type='button'
					variant='ghost'
				>
					{copied ? <Check /> : <Copy />}
				</Button>
			</div>
			<div className='chatbot-markdown-code-scroll'>
				<pre>
					<code className='chatbot-markdown-code-content'>
						{props.children}
					</code>
				</pre>
			</div>
		</div>
	)
}

function ChatbotMarkdownTable(props: ComponentProps<'table'> & ExtraProps) {
	return (
		<div className='chatbot-markdown-table-container'>
			<table className='chatbot-markdown-table'>{props.children}</table>
		</div>
	)
}

function ChatbotMarkdownTableHeaderCell(
	props: ComponentProps<'th'> & ExtraProps
) {
	return <th style={props.style}>{props.children}</th>
}

function ChatbotMarkdownTableCell(props: ComponentProps<'td'> & ExtraProps) {
	return <td style={props.style}>{props.children}</td>
}

function getTextContent(value: ReactNode) {
	const parts: string[] = []
	const pending = [value]

	while (pending.length > 0) {
		const current = pending.pop()

		if (typeof current === 'string' || typeof current === 'number') {
			parts.push(String(current))
			continue
		}

		if (Array.isArray(current)) {
			for (let index = current.length - 1; index >= 0; index -= 1) {
				pending.push(current[index])
			}
			continue
		}

		if (isValidElement<{ children?: ReactNode }>(current)) {
			pending.push(current.props.children)
		}
	}

	return parts.join('')
}
