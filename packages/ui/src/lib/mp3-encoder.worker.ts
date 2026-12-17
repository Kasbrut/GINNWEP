import { Mp3Encoder } from '@breezystack/lamejs'

self.onmessage = (
	event: MessageEvent<{ pcm: Float32Array; sampleRate: number }>
) => {
	const pcm = event.data.pcm
	const sampleRate = event.data.sampleRate

	try {
		const samples = new Int16Array(pcm.length)

		for (let index = 0; index < pcm.length; index++) {
			const clamped = Math.max(-1, Math.min(1, pcm[index] ?? 0))
			samples[index] = clamped < 0 ? clamped * 0x80_00 : clamped * 0x7f_ff
		}

		const encoder = new Mp3Encoder(1, sampleRate, 64)
		const frameSize = 1152
		const chunks: Uint8Array[] = []

		for (let offset = 0; offset < samples.length; offset += frameSize) {
			const encoded = encoder.encodeBuffer(
				samples.subarray(offset, offset + frameSize)
			)
			if (encoded.length > 0) {
				chunks.push(encoded)
			}
		}

		const flushed = encoder.flush()
		if (flushed.length > 0) {
			chunks.push(flushed)
		}

		let total = 0
		for (const chunk of chunks) {
			total += chunk.length
		}
		const mp3 = new Uint8Array(total)
		let position = 0
		for (const chunk of chunks) {
			mp3.set(chunk, position)
			position += chunk.length
		}
		self.postMessage({ mp3 })
	} catch (error) {
		self.postMessage({
			error:
				error instanceof Error ? error.message : 'MP3 encoding failed'
		})
	}
}
