import {
	ElementApi,
	sanitizeUrl,
	type TElement,
	TextApi,
	type TText,
	type Value
} from 'platejs'

export const LINK_ALLOWED_SCHEMES = ['http', 'https']

export type RichTextEntity =
	| {
			type:
				| 'bold'
				| 'italic'
				| 'underline'
				| 'strikethrough'
				| 'code'
				| 'spoiler'
			offset: number
			length: number
	  }
	| {
			type: 'link'
			offset: number
			length: number
			url: string
	  }

export interface RichTextValue {
	content: string
	entities: RichTextEntity[]
}

type RichTextMark = Exclude<RichTextEntity['type'], 'link'>

const NON_WHITESPACE_PATTERN = /\S/
const TRAILING_WHITESPACE_PATTERN = /\s*$/
const VISIBLE_URL_PATTERN =
	/(?:https?:\/\/|www\.)[^\s<>()]+|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?:\/[^\s<>()]*)?/gi
const TRAILING_URL_PUNCTUATION_PATTERN = /[.,!?;:]+$/

const RICH_TEXT_MARKS = [
	'bold',
	'italic',
	'underline',
	'strikethrough',
	'code',
	'spoiler'
] as const satisfies RichTextMark[]

export const EMPTY_RICH_TEXT_VALUE: RichTextValue = {
	content: '',
	entities: []
}

export function createRichTextValue(
	content: string,
	entities: RichTextEntity[] | null = []
) {
	if (content.length === 0) {
		return EMPTY_RICH_TEXT_VALUE
	}

	return {
		content,
		entities: mergeEntities([
			...(entities ?? []),
			...getVisibleUrlEntities(content)
		])
	} satisfies RichTextValue
}

export function trimRichTextValue(value: RichTextValue) {
	const start = value.content.search(NON_WHITESPACE_PATTERN)

	if (start === -1) {
		return EMPTY_RICH_TEXT_VALUE
	}

	const end = value.content.search(TRAILING_WHITESPACE_PATTERN)
	const content = value.content.slice(start, end)
	const entities = value.entities.flatMap((entity) => {
		const offset = Math.max(entity.offset, start)
		const limit = Math.min(entity.offset + entity.length, end)
		const length = limit - offset

		if (length <= 0) {
			return []
		}

		if (
			entity.type === 'link' &&
			!isVisibleUrlEntity(content, entity.url, offset - start, length)
		) {
			return []
		}

		return [
			{
				...entity,
				offset: offset - start,
				length
			}
		]
	})

	return {
		content,
		entities: mergeEntities([
			...entities,
			...getVisibleUrlEntities(content)
		])
	} satisfies RichTextValue
}

export function richTextValueToPlateValue(value: RichTextValue) {
	const entities = [...value.entities].sort(
		(a, b) => a.offset - b.offset || b.length - a.length
	)

	return [
		{
			type: 'p',
			children: buildPlateChildren(
				value.content,
				entities,
				0,
				value.content.length
			)
		}
	] satisfies Value
}

export function plateValueToRichTextValue(value: Value) {
	const parts = value.map((node) => plateNodeToRichTextParts(node))
	const content = parts.map((part) => part.content).join('\n')
	const entities: RichTextEntity[] = []
	let offset = 0

	for (const part of parts) {
		entities.push(
			...part.entities.map((entity) => ({
				...entity,
				offset: entity.offset + offset
			}))
		)
		offset += part.content.length + 1
	}

	return {
		content,
		entities: mergeEntities(entities)
	} satisfies RichTextValue
}

function buildPlateChildren(
	content: string,
	entities: RichTextEntity[],
	start: number,
	end: number
): Array<TElement | TText> {
	const children: Array<TElement | TText> = []
	const boundaries = [start, end]

	for (const entity of entities) {
		const entityStart = Math.max(start, entity.offset)
		const entityEnd = Math.min(end, entity.offset + entity.length)

		if (entityStart < entityEnd) {
			boundaries.push(entityStart, entityEnd)
		}
	}

	const sortedBoundaries = Array.from(new Set(boundaries)).toSorted(
		(a, b) => a - b
	)

	for (let index = 0; index < sortedBoundaries.length - 1; index++) {
		const segmentStart = sortedBoundaries[index]
		const segmentEnd = sortedBoundaries[index + 1]

		if (!(segmentStart !== undefined && segmentEnd !== undefined)) {
			continue
		}

		const segmentContent = content.slice(segmentStart, segmentEnd)
		const segmentEntities = entities.filter(
			(entity) =>
				entity.offset <= segmentStart &&
				entity.offset + entity.length >= segmentEnd
		)
		let textNode: TText = { text: segmentContent }

		for (const entity of segmentEntities) {
			if (entity.type !== 'link') {
				textNode = { ...textNode, [entity.type]: true }
				if (entity.type === 'spoiler') {
					textNode = { ...textNode, code: true }
				}
			}
		}

		const link = segmentEntities.find((entity) => entity.type === 'link')
		const safeUrl = getSafeLinkUrl(link)

		if (safeUrl) {
			children.push({
				type: 'a',
				url: safeUrl,
				children: [textNode]
			})
		} else {
			children.push(textNode)
		}
	}

	if (children.length === 0) {
		return [{ text: '' }]
	}

	return children
}

function plateNodeToRichTextParts(node: TElement | TText): RichTextValue {
	if (TextApi.isText(node)) {
		return {
			content: node.text,
			entities: getTextNodeEntities(node)
		} satisfies RichTextValue
	}

	const parts = node.children.map((child) => plateNodeToRichTextParts(child))
	const content = parts.map((part) => part.content).join('')
	const entities: RichTextEntity[] = []
	let offset = 0

	for (const part of parts) {
		entities.push(
			...part.entities.map((entity) => ({
				...entity,
				offset: entity.offset + offset
			}))
		)
		offset += part.content.length
	}

	if (ElementApi.isElement(node) && node.type === 'a') {
		const url = getElementUrl(node)
		if (url && content.length > 0) {
			entities.push({
				type: 'link',
				offset: 0,
				length: content.length,
				url
			})
		}
	}

	return {
		content,
		entities: mergeEntities(entities)
	} satisfies RichTextValue
}

function getTextNodeEntities(node: TText) {
	if (node.text.length === 0) {
		return []
	}

	return RICH_TEXT_MARKS.flatMap((mark) => {
		if (node[mark] !== true) {
			return []
		}

		if (mark === 'code' && node.spoiler === true) {
			return []
		}

		return [{ type: mark, offset: 0, length: node.text.length }]
	})
}

function getElementUrl(element: TElement) {
	const url = element.url
	return typeof url === 'string' ? url : undefined
}

function getSafeLinkUrl(entity: RichTextEntity | undefined) {
	if (entity?.type !== 'link') {
		return null
	}

	// Validate only: sanitizeUrl returns the normalized `URL.href`, which would
	// rewrite stored urls on a load-save round-trip and mark untouched content
	// as changed.
	return sanitizeUrl(entity.url, { allowedSchemes: LINK_ALLOWED_SCHEMES })
		? entity.url
		: null
}

function getVisibleUrlEntities(content: string) {
	return Array.from(content.matchAll(VISIBLE_URL_PATTERN)).flatMap(
		(match) => {
			const rawUrl = match[0]
			const offset = match.index

			if (offset === undefined) {
				return []
			}

			const visibleUrl = rawUrl.replace(
				TRAILING_URL_PUNCTUATION_PATTERN,
				''
			)

			if (visibleUrl.length === 0) {
				return []
			}

			return [
				{
					type: 'link',
					offset,
					length: visibleUrl.length,
					url: getVisibleUrlHref(visibleUrl)
				}
			] satisfies RichTextEntity[]
		}
	)
}

function getVisibleUrlHref(url: string) {
	return url.startsWith('http://') || url.startsWith('https://')
		? url
		: `https://${url}`
}

function isVisibleUrlEntity(
	content: string,
	url: string,
	offset: number,
	length: number
) {
	const visibleUrl = content.slice(offset, offset + length)
	return url === visibleUrl || url === getVisibleUrlHref(visibleUrl)
}

function mergeEntities(entities: RichTextEntity[]) {
	return entities
		.toSorted(compareMergeableEntities)
		.reduce<RichTextEntity[]>((merged, entity) => {
			const previous = merged.at(-1)

			if (
				previous &&
				previous.type === entity.type &&
				previous.offset === entity.offset &&
				previous.length === entity.length &&
				getEntityUrl(previous) === getEntityUrl(entity)
			) {
				return merged
			}

			if (
				previous &&
				previous.type === entity.type &&
				previous.offset + previous.length === entity.offset &&
				getEntityUrl(previous) === getEntityUrl(entity)
			) {
				previous.length += entity.length
				return merged
			}

			merged.push({ ...entity })
			return merged
		}, [])
}

function compareMergeableEntities(
	first: RichTextEntity,
	second: RichTextEntity
) {
	if (first.type !== second.type) {
		return first.type.localeCompare(second.type)
	}

	const firstUrl = getEntityUrl(first)
	const secondUrl = getEntityUrl(second)

	if (firstUrl !== secondUrl) {
		return (firstUrl ?? '').localeCompare(secondUrl ?? '')
	}

	return first.offset - second.offset || first.length - second.length
}

function getEntityUrl(entity: RichTextEntity) {
	return entity.type === 'link' ? entity.url : undefined
}
