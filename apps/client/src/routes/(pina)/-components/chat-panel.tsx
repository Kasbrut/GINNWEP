import { Button } from '@repo/ui/button'
import { Input } from '@repo/ui/input'
import { cn } from '@repo/ui/utils'
import { SendHorizontal } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { type TKey, useTranslation } from '@/lib/i18n'
import { CHAT_PRESETS } from '@/routes/(pina)/-lib/chat-presets'
import {
	GRANDCHILDREN,
	type GrandchildId
} from '@/routes/(pina)/-lib/grandchildren'
import {
	askPreset,
	type ChatMessage,
	markRead,
	sendText,
	useChatStore,
	useTypingStore
} from '@/routes/(pina)/-stores/chat-store'
import { Porthole } from './porthole'

export function ChatPanel(props: { grandchildId: GrandchildId }) {
	const { t } = useTranslation()
	const messages = useChatStore((state) => state.messages)
	const typing = useTypingStore((state) => state.who)
	const endRef = useRef<HTMLLIElement>(null)
	const [draft, setDraft] = useState('')

	// Everything on screen counts as read, including what arrives while it is open.
	useEffect(() => {
		markRead(props.grandchildId, messages.length)
		endRef.current?.scrollIntoView({ block: 'end' })
	}, [props.grandchildId, messages.length])

	const handleSubmit = (event: FormEvent) => {
		event.preventDefault()
		const text = draft.trim()

		if (text) {
			sendText(props.grandchildId, text)
			setDraft('')
		}
	}

	return (
		<div className='flex min-h-0 flex-1 flex-col gap-3 px-4 pb-4'>
			<ul
				aria-label={t('pina:chat.title')}
				aria-live='polite'
				className='flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto rounded-2xl bg-poster-glass/40 p-3'
				role='log'
			>
				<li className='mx-auto rounded-full bg-poster-foam px-3 py-0.5 font-bold text-xs'>
					{t('pina:chat.today')}
				</li>
				{messages.map((message) => (
					<li key={message.id}>
						<Message
							isMine={message.by === props.grandchildId}
							message={message}
						/>
					</li>
				))}
				{typing && (
					<li
						className='flex items-end gap-2'
						ref={(node) => node?.scrollIntoView({ block: 'end' })}
					>
						<Porthole
							className='size-9 shrink-0 border-3'
							grandchildId={typing}
						/>
						<p className='flex items-center gap-1 rounded-2xl rounded-bl-md border-2 border-poster-ink bg-poster-foam px-3.5 py-3'>
							<span className='sr-only'>
								{t('pina:chat.typing', {
									name: GRANDCHILDREN[typing].name
								})}
							</span>
							{[0, 150, 300].map((delay) => (
								<span
									aria-hidden='true'
									className='size-2 rounded-full bg-poster-ink motion-safe:animate-bounce'
									key={delay}
									style={{ animationDelay: `${delay}ms` }}
								/>
							))}
						</p>
					</li>
				)}
				<li aria-hidden='true' ref={endRef} />
			</ul>
			<section aria-labelledby='quick-questions'>
				<h3 className='mb-1.5 font-bold text-sm' id='quick-questions'>
					{t('pina:chat.quick')}
				</h3>
				<ul className='-mx-4 flex gap-2 overflow-x-auto px-4 pb-1'>
					{CHAT_PRESETS.map((preset) => (
						<li key={preset.id}>
							<button
								className='w-max max-w-64 rounded-full rounded-br-md border-2 border-poster-ink bg-poster-foam px-3.5 py-2 text-left text-sm shadow-[0_2px_0_var(--color-poster-ink)] outline-none hover:bg-poster-glass focus-visible:ring-4 focus-visible:ring-poster-sea active:translate-y-px'
								onClick={() =>
									askPreset(props.grandchildId, preset.id)
								}
								type='button'
							>
								{t(preset.ask)}
							</button>
						</li>
					))}
				</ul>
			</section>
			<form className='flex gap-2' onSubmit={handleSubmit}>
				<Input
					aria-label={t('pina:chat.input_label')}
					className='h-11 flex-1 rounded-full border-2 border-poster-ink bg-poster-foam px-4 text-base'
					onChange={(event) => setDraft(event.target.value)}
					placeholder={t('pina:chat.input_placeholder')}
					value={draft}
				/>
				<Button
					aria-label={t('pina:chat.send')}
					className='size-11 rounded-full border-2 border-poster-ink bg-poster-sea text-poster-foam shadow-[0_2px_0_var(--color-poster-ink)] hover:bg-poster-sea/90'
					disabled={!draft.trim()}
					type='submit'
				>
					<SendHorizontal aria-hidden='true' className='size-5' />
				</Button>
			</form>
		</div>
	)
}

function Message(props: { isMine: boolean; message: ChatMessage }) {
	const { t } = useTranslation()
	const { body, by, at } = props.message
	const name = GRANDCHILDREN[by].name

	if (body.kind === 'event') {
		return (
			<p className='mx-auto w-fit max-w-full rounded-full bg-poster-glass px-3 py-1 text-center text-sm'>
				{t(EVENT_KEYS[body.event], {
					name,
					medicine: body.medicine,
					time: at
				})}
			</p>
		)
	}

	const preset =
		body.kind === 'ask' || body.kind === 'reply'
			? CHAT_PRESETS.find((item) => item.id === body.presetId)
			: undefined

	return (
		<div
			className={cn(
				'flex items-end gap-2',
				props.isMine && 'flex-row-reverse'
			)}
		>
			<Porthole className='size-9 shrink-0 border-3' grandchildId={by} />
			<div
				className={cn(
					'max-w-[80%] rounded-2xl border-2 border-poster-ink px-3 py-2',
					props.isMine
						? 'rounded-br-md bg-poster-sky'
						: 'rounded-bl-md bg-poster-foam'
				)}
			>
				<p className='font-bold text-xs'>
					{name} · {at}
				</p>
				<p>
					{preset &&
						t(body.kind === 'ask' ? preset.ask : preset.reply)}
				</p>
			</div>
		</div>
	)
}

const EVENT_KEYS = {
	given: 'pina:chat.event.given',
	skipped: 'pina:chat.event.skipped',
	undone: 'pina:chat.event.undone'
} as const satisfies Record<'given' | 'skipped' | 'undone', TKey>
