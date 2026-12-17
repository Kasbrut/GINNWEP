import type { ImagePayload } from '@repo/sdk/gen'
import { Avatar, AvatarFallback } from '@repo/ui/avatar'
import { Checkbox } from '@repo/ui/checkbox'
import {
	InfiniteVirtualList,
	VirtualListSkeleton,
	VirtualListState
} from '@repo/ui/components/infinite-virtual-list'
import { UserAvatar } from '@repo/ui/components/user-avatar'
import { useDebouncedCallback } from '@repo/ui/hooks/use-debounced-callback'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput
} from '@repo/ui/input-group'
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemMedia,
	ItemTitle
} from '@repo/ui/item'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Mail, Search } from 'lucide-react'
import { type Ref, useState } from 'react'
import { useTranslation } from '@/lib/i18n'
import { CONTACT_EMAIL_SCHEMA } from '@/modules/chat/lib/conversation-rules'
import {
	frequentContactsQueryOptions,
	USER_SEARCH_MAX_QUERY_LENGTH,
	usersSearchQueryOptions
} from '@/modules/chat/query/query-options'

/** Shared shape the single/multi pickers hand back and the create/add forms store: enough to render a row and start a conversation, decoupled from the SDK search/summary types. */
export interface ContactPick {
	email: string
	image: ImagePayload | null
	name: string
}

export function ContactSearchList(
	props:
		| {
				disabled?: boolean
				mode: 'single'
				onPick: (contact: ContactPick) => void
		  }
		| {
				excludeEmails?: Set<string>
				maxSelected?: number
				mode: 'multi'
				onValueChange: (value: ContactPick[]) => void
				searchInputRef?: Ref<HTMLInputElement>
				value: ContactPick[]
		  }
) {
	const translation = useTranslation()
	const [input, setInput] = useState('')
	const [query, setQuery] = useState('')
	const debouncedQuery = useDebouncedCallback(setQuery, 300)
	// Both factories run every render; only the one matching the search state
	// feeds the list, mirroring the established dual-query picker pattern.
	const frequentQuery = useInfiniteQuery(frequentContactsQueryOptions())
	const searchQuery = useInfiniteQuery(usersSearchQueryOptions(query))

	function changeInput(value: string) {
		const trimmed = value.trim()

		setInput(value)
		if (trimmed.length === 0) {
			debouncedQuery.cancel()
			setQuery('')
			return
		}

		debouncedQuery.run(trimmed)
	}

	function resetSearch() {
		debouncedQuery.cancel()
		setInput('')
		setQuery('')
	}

	const trimmedInput = input.trim()
	// Search intent follows the raw input, not the debounced query: while the
	// debounce settles the (still disabled or stale-keyed) search query is
	// pending, so the list shows the skeleton instead of a false empty state.
	const showingSearch = trimmedInput.length > 0
	const activeQuery = showingSearch ? searchQuery : frequentQuery
	const needle = trimmedInput.toLowerCase()
	const excludeEmails =
		props.mode === 'multi' ? props.excludeEmails : undefined
	const maxReached =
		props.mode === 'multi' &&
		props.maxSelected !== undefined &&
		props.value.length >= props.maxSelected
	// Below the search threshold the loaded frequent list is filtered in place so
	// it reacts from the first keystroke; above it the server search drives rows.
	// Excluded emails (e.g. existing group members) are dropped from whatever is
	// loaded; no pagination backfill.
	const contacts = (
		showingSearch
			? (searchQuery.data ?? [])
			: (frequentQuery.data ?? []).filter(
					(contact) =>
						needle.length === 0 ||
						contact.name.toLowerCase().includes(needle) ||
						contact.email.toLowerCase().includes(needle)
				)
	).filter((contact) => !excludeEmails?.has(contact.email.toLowerCase()))
	const alreadyListed =
		contacts.some((contact) => contact.email.toLowerCase() === needle) ||
		(props.mode === 'multi' &&
			(props.value.some(
				(member) => member.email.toLowerCase() === needle
			) ||
				(excludeEmails?.has(needle) ?? false)))
	const emailEntry =
		CONTACT_EMAIL_SCHEMA.safeParse(trimmedInput).success && !alreadyListed
			? trimmedInput
			: null
	// Selected entries that the current list no longer renders (free-typed
	// emails, users picked under a search that's since been cleared) would
	// otherwise vanish, so they get pinned as checked rows at the top; entries
	// still visible below keep their in-place checkbox and are excluded here to
	// avoid a duplicate row.
	const renderedEmails = new Set(
		contacts.map((contact) => contact.email.toLowerCase())
	)
	const pinnedSelected =
		props.mode === 'multi'
			? props.value.filter(
					(member) => !renderedEmails.has(member.email.toLowerCase())
				)
			: []
	// Normalize every row to a ContactPick up front (email entries synthesize one
	// from the typed address); only free-typed rows — the email entry, or a pin
	// whose name is its own address — get the Mail-icon avatar.
	const rows = [
		...pinnedSelected.map((member) => ({
			contact: member,
			freeEmail: member.name === member.email,
			kind: 'pinned' as const
		})),
		...(emailEntry
			? [
					{
						contact: {
							email: emailEntry,
							image: null,
							name: emailEntry
						},
						freeEmail: true,
						kind: 'email-entry' as const
					}
				]
			: []),
		...contacts.map((contact) => ({
			contact,
			freeEmail: false,
			kind: 'contact' as const
		}))
	]

	return (
		<div className='flex min-h-0 flex-1 flex-col'>
			<div className='p-3'>
				<InputGroup>
					<InputGroupAddon>
						<Search />
					</InputGroupAddon>
					<InputGroupInput
						maxLength={USER_SEARCH_MAX_QUERY_LENGTH}
						onChange={(event) => changeInput(event.target.value)}
						onKeyDown={(event) => {
							// The picker lives inside forms; Enter must never
							// implicitly submit them mid-search.
							if (event.key === 'Enter') {
								event.preventDefault()
							}
						}}
						placeholder={translation.t('chat:people.search_people')}
						ref={
							props.mode === 'multi'
								? props.searchInputRef
								: undefined
						}
						value={input}
					/>
				</InputGroup>
			</div>
			<InfiniteVirtualList
				className='min-h-0 flex-1 px-2 pb-2'
				empty={
					<VirtualListState className='px-2 py-6'>
						{translation.t('chat:people.people_empty')}
					</VirtualListState>
				}
				estimateSize={() => 56}
				getItemKey={(row) =>
					row.kind === 'email-entry'
						? 'email-entry'
						: row.contact.email
				}
				header={
					!showingSearch && contacts.length > 0 ? (
						<div className='px-3 pt-1 pb-1 font-medium text-muted-foreground text-xs uppercase tracking-wide'>
							{translation.t('chat:people.suggested_contacts')}
						</div>
					) : undefined
				}
				items={rows}
				query={activeQuery}
				skeleton={
					<VirtualListSkeleton
						className='px-2 py-2'
						itemClassName='h-14'
						rows={6}
					/>
				}
			>
				{(row) => {
					if (props.mode === 'single') {
						return (
							<ContactRow
								contact={row.contact}
								disabled={props.disabled ?? false}
								freeEmail={row.freeEmail}
								onActivate={() => props.onPick(row.contact)}
								selection='none'
							/>
						)
					}

					// A free-typed address isn't in the selection yet: a tap-to-add
					// row with no checkbox that clears the search once added, so it
					// re-appears pinned and checked at the top.
					if (row.kind === 'email-entry') {
						return (
							<ContactRow
								contact={row.contact}
								disabled={maxReached}
								freeEmail
								onActivate={() => {
									props.onValueChange([
										...props.value,
										row.contact
									])
									resetSearch()
								}}
								selection='none'
							/>
						)
					}

					const rowEmail = row.contact.email.toLowerCase()
					const selected = props.value.some(
						(item) => item.email.toLowerCase() === rowEmail
					)

					return (
						<ContactRow
							contact={row.contact}
							disabled={!selected && maxReached}
							freeEmail={row.freeEmail}
							// Keep the query so several matches can be picked from
							// one search, like Telegram/WhatsApp.
							onActivate={() =>
								props.onValueChange(
									selected
										? props.value.filter(
												(item) =>
													item.email.toLowerCase() !==
													rowEmail
											)
										: [...props.value, row.contact]
								)
							}
							selection={selected ? 'checked' : 'unchecked'}
						/>
					)
				}}
			</InfiniteVirtualList>
		</div>
	)
}

function ContactRow(props: {
	contact: ContactPick
	disabled: boolean
	freeEmail?: boolean
	onActivate: () => void
	selection: 'checked' | 'none' | 'unchecked'
}) {
	return (
		<div className='pb-1'>
			<Item
				className='cursor-pointer gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50'
				render={
					<button
						aria-pressed={
							props.selection === 'none'
								? undefined
								: props.selection === 'checked'
						}
						disabled={props.disabled}
						onClick={props.onActivate}
						type='button'
					/>
				}
				size='sm'
			>
				<ItemMedia>
					{props.freeEmail ? (
						<FreeEmailAvatar />
					) : (
						<UserAvatar
							image={props.contact.image}
							name={props.contact.name}
						/>
					)}
				</ItemMedia>
				<ItemContent className='min-w-0 gap-0'>
					<ItemTitle className='min-w-0 max-w-full'>
						<span className='block truncate'>
							{props.contact.name}
						</span>
					</ItemTitle>
					{!props.freeEmail && (
						<ItemDescription>
							<span className='block truncate'>
								{props.contact.email}
							</span>
						</ItemDescription>
					)}
				</ItemContent>
				{props.selection !== 'none' && (
					<ItemActions>
						<Checkbox
							aria-hidden
							checked={props.selection === 'checked'}
							className='pointer-events-none'
							disabled={props.disabled}
							render={<span />}
							tabIndex={-1}
						/>
					</ItemActions>
				)}
			</Item>
		</div>
	)
}

// Same fallback circle as every UserAvatar beside it; the Mail icon marks an
// unknown, free-typed address.
function FreeEmailAvatar() {
	return (
		<Avatar>
			<AvatarFallback>
				<Mail className='size-4' />
			</AvatarFallback>
		</Avatar>
	)
}
