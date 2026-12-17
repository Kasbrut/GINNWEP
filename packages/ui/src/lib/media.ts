export async function getMediaDurationMs(file: File, kind: 'video' | 'audio') {
	const media = document.createElement(kind)
	media.preload = 'metadata'
	media.muted = true
	media.src = URL.createObjectURL(file)
	const failure = `${kind === 'video' ? 'Video' : 'Audio'} metadata unavailable`

	try {
		await waitForMediaEvent(media, 'loadedmetadata', failure)

		// MediaRecorder writes no duration header, so browsers report Infinity
		// until a seek past the end forces them to compute it (crbug.com/642012).
		if (media.duration === Number.POSITIVE_INFINITY) {
			media.currentTime = Number.MAX_SAFE_INTEGER
			await waitForMediaEvent(media, 'durationchange', failure)
		}

		if (!Number.isFinite(media.duration)) {
			throw new Error(failure)
		}

		return Math.round(media.duration * 1000)
	} finally {
		URL.revokeObjectURL(media.src)
	}
}

function waitForMediaEvent(
	media: HTMLMediaElement,
	event: string,
	failure: string
) {
	return new Promise<void>((resolve, reject) => {
		// Some browsers/corrupt files fire neither the awaited event nor `error`
		// (notably after the Infinity-duration seek); bound the wait so the
		// caller's `finally` can still revoke the object url.
		const timer = window.setTimeout(() => {
			cleanup()
			reject(new Error(failure))
		}, 10_000)

		function cleanup() {
			window.clearTimeout(timer)
			media.removeEventListener(event, onEvent)
			media.removeEventListener('error', onError)
		}
		function onEvent() {
			cleanup()
			resolve()
		}
		function onError() {
			cleanup()
			reject(new Error(failure))
		}

		media.addEventListener(event, onEvent, { once: true })
		media.addEventListener('error', onError, { once: true })
	})
}

export async function getAudioWaveform(file: File) {
	const arrayBuffer = await file.arrayBuffer()
	// Offline context: decodeAudioData resamples to the context's 8kHz rate,
	// keeping decoded PCM small for long recordings, and it neither occupies a
	// hardware audio slot nor needs close().
	const context = new OfflineAudioContext(1, 1, 8000)

	try {
		const audioBuffer = await context.decodeAudioData(arrayBuffer)
		const channelData = audioBuffer.getChannelData(0)
		const sampleCount = Math.min(512, Math.ceil(audioBuffer.duration * 20))
		const samples: number[] = []

		for (let index = 0; index < sampleCount; index++) {
			const start = Math.floor((index / sampleCount) * channelData.length)
			const end = Math.max(
				start + 1,
				Math.floor(((index + 1) / sampleCount) * channelData.length)
			)
			let peak = 0

			for (let sampleIndex = start; sampleIndex < end; sampleIndex++) {
				peak = Math.max(peak, Math.abs(channelData[sampleIndex] ?? 0))
			}

			samples.push(Math.min(1, peak))
		}

		return samples
	} catch {
		return []
	}
}

export function getSupportedRecordingMimeType() {
	if (typeof MediaRecorder === 'undefined') {
		return null
	}

	// Prefer iOS-native mp4/AAC where the browser can record it (Safari always,
	// Chromium where supported); fall back to WebM/Ogg, which the composer
	// transcodes to MP3 before upload because iOS cannot open those containers.
	return (
		[
			'audio/mp4;codecs=mp4a.40.2',
			'audio/mp4',
			'audio/webm;codecs=opus',
			'audio/webm',
			'audio/ogg;codecs=opus',
			'audio/ogg'
		].find((type) => MediaRecorder.isTypeSupported(type)) ?? null
	)
}

export async function transcodeToMp3(blob: Blob) {
	const arrayBuffer = await blob.arrayBuffer()
	// Decode on main thread: AudioContext is unavailable in workers, and the
	// recording browser can always decode its own Opus/PCM. A fixed 48kHz
	// context avoids a source-rate probe; 48kHz is a valid MP3 sample rate.
	const context = new OfflineAudioContext(1, 1, 48_000)
	const audioBuffer = await context.decodeAudioData(arrayBuffer)
	const mono = downmixToMono(audioBuffer)

	const worker = new Worker(
		new URL('./mp3-encoder.worker.ts', import.meta.url),
		{ type: 'module' }
	)

	try {
		const mp3 = await new Promise<Uint8Array<ArrayBuffer>>(
			(resolve, reject) => {
				worker.onmessage = (
					event: MessageEvent<
						{ mp3: Uint8Array<ArrayBuffer> } | { error: string }
					>
				) => {
					if ('error' in event.data) {
						reject(new Error(event.data.error))
						return
					}
					resolve(event.data.mp3)
				}
				worker.onerror = () => {
					reject(new Error('MP3 encoding failed'))
				}

				worker.postMessage(
					{ pcm: mono, sampleRate: audioBuffer.sampleRate },
					[mono.buffer]
				)
			}
		)

		return new File([mp3], 'voice-message.mp3', { type: 'audio/mpeg' })
	} finally {
		worker.terminate()
	}
}

function downmixToMono(buffer: AudioBuffer) {
	if (buffer.numberOfChannels === 1) {
		// Aliases the AudioBuffer's live storage; the caller transfers this
		// buffer to the worker (postMessage transfer list), detaching it, so
		// `buffer` (the AudioBuffer) must not be read after that postMessage.
		return buffer.getChannelData(0)
	}

	const mixed = new Float32Array(buffer.length)

	for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
		const data = buffer.getChannelData(channel)
		for (let index = 0; index < buffer.length; index++) {
			mixed[index] += (data[index] ?? 0) / buffer.numberOfChannels
		}
	}

	return mixed
}
