import type { RichTextEditorHandle } from '@repo/ui/components/rich-text-editor/rich-text-editor'
import {
	createRichTextValue,
	EMPTY_RICH_TEXT_VALUE,
	type RichTextEntity,
	type RichTextValue,
	trimRichTextValue
} from '@repo/ui/components/rich-text-editor/value'
import { useIsMobile } from '@repo/ui/hooks/use-mobile'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export function useComposerTextEditor(input: { selectionActive: boolean }) {
	const isMobile = useIsMobile()
	const [textState, setTextState] = useState({
		changed: false,
		empty: true
	})
	const editorRef = useRef<RichTextEditorHandle>(null)
	const savedTextRef = useRef<RichTextValue>(EMPTY_RICH_TEXT_VALUE)
	const editBaselineRef = useRef<{
		content: string
		entities: string
	} | null>(null)
	const pendingEditorValueRef = useRef<RichTextValue | null>(null)
	const focusEditorRef = useRef(false)
	const wasHiddenRef = useRef(input.selectionActive)

	useEffect(() => {
		const wasHidden = wasHiddenRef.current
		wasHiddenRef.current = input.selectionActive
		if (wasHidden && !input.selectionActive && !isMobile) {
			editorRef.current?.focus()
		}
	}, [input.selectionActive, isMobile])

	useLayoutEffect(() => {
		const pending = pendingEditorValueRef.current
		if (pending && editorRef.current) {
			editorRef.current.setValue(pending)
			pendingEditorValueRef.current = null
		}
		if (focusEditorRef.current) {
			focusEditorRef.current = false
			const frame = requestAnimationFrame(() => {
				editorRef.current?.focus()
			})
			return () => cancelAnimationFrame(frame)
		}
	})

	function setStableTextState(next: typeof textState) {
		setTextState((current) =>
			current.changed === next.changed && current.empty === next.empty
				? current
				: next
		)
	}

	function setEditorValue(value: RichTextValue) {
		pendingEditorValueRef.current = value
		if (editorRef.current) {
			editorRef.current.setValue(value)
			pendingEditorValueRef.current = null
		}
	}

	function focusEditorAfterCommit() {
		focusEditorRef.current = true
		editorRef.current?.focus()
	}

	function applyTextValue(value: RichTextValue) {
		editBaselineRef.current = null
		setEditorValue(value)
		const empty = getChatTextPayload(value).content.length === 0
		setStableTextState({ changed: !empty, empty })
	}

	function restoreSavedText() {
		applyTextValue(savedTextRef.current)
	}

	function resetText() {
		savedTextRef.current = EMPTY_RICH_TEXT_VALUE
		applyTextValue(EMPTY_RICH_TEXT_VALUE)
	}

	function saveCurrentText() {
		if (editorRef.current) {
			savedTextRef.current = editorRef.current.getValue()
		}
	}

	function setEditText(input: {
		content: string
		entities: RichTextEntity[] | null | undefined
	}) {
		const value = createRichTextValue(input.content, input.entities)
		editBaselineRef.current = getComparablePayload(value)
		setEditorValue(value)
		setStableTextState({
			changed: false,
			empty: getChatTextPayload(value).content.length === 0
		})
	}

	function updateTextState(value: RichTextValue) {
		if (editBaselineRef.current === null) {
			savedTextRef.current = value
		}
		const payload = getComparablePayload(value)
		const empty = payload.content.length === 0
		const changed =
			editBaselineRef.current === null
				? !empty
				: payload.content !== editBaselineRef.current.content ||
					payload.entities !== editBaselineRef.current.entities
		setStableTextState({ changed, empty })
	}

	return {
		focus: focusEditorAfterCommit,
		getValue: () => editorRef.current?.getValue() ?? EMPTY_RICH_TEXT_VALUE,
		ref: editorRef,
		restoreSavedText,
		resetText,
		saveCurrentText,
		setEditText,
		textState,
		updateTextState
	}
}

export function getChatTextPayload(value: RichTextValue) {
	const payload = trimRichTextValue(value)

	return {
		content: payload.content,
		entities: payload.entities.length > 0 ? payload.entities : undefined
	}
}

function getComparablePayload(value: RichTextValue) {
	const payload = getChatTextPayload(value)

	return {
		content: payload.content,
		entities: JSON.stringify(payload.entities ?? [])
	}
}
