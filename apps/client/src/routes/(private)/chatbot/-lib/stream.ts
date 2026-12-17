import {
	isTextUIPart,
	parseJsonEventStream,
	readUIMessageStream,
	type UIMessageChunk,
	uiMessageChunkSchema
} from 'ai'

/**
 * Consume a chatbot UI-message SSE stream, reporting the persisted assistant id
 * (seeded from the `start` frame) and its accumulating text. The backend's
 * `{ type: 'error', errorText }` frame is delivered through `onError` — it does not
 * throw — so it is captured and rethrown once the stream drains. Frames that fail
 * `uiMessageChunkSchema` (e.g. a chunk type this `ai` version doesn't model) are
 * skipped rather than treated as fatal, so a stray frame can't discard an otherwise
 * complete reply; the backend's error frame remains the authoritative failure signal.
 */
export async function consumeChatbotStream(input: {
	stream: ReadableStream<Uint8Array>
	onProgress: (progress: { messageId: string; text: string }) => void
}) {
	const reader = parseJsonEventStream({
		stream: input.stream,
		schema: uiMessageChunkSchema
	}).getReader()

	const chunks = new ReadableStream<UIMessageChunk>({
		async pull(controller) {
			const result = await reader.read()
			if (result.done) {
				controller.close()
				return
			}
			if (result.value.success) {
				controller.enqueue(result.value.value)
			}
		}
	})

	let streamError: unknown
	for await (const message of readUIMessageStream({
		stream: chunks,
		onError: (error) => {
			streamError = error
		}
	})) {
		input.onProgress({
			messageId: message.id,
			text: message.parts
				.filter(isTextUIPart)
				.map((part) => part.text)
				.join('')
		})
	}

	if (streamError !== undefined) {
		throw streamError
	}
}
