import { Button } from '@repo/ui/button'
import { WaveformBars } from '@repo/ui/components/waveform-bars'
import { getSupportedRecordingMimeType, transcodeToMp3 } from '@repo/ui/media'
import { formatError, formatMediaDuration } from '@repo/ui/utils'
import { Loader2, Square, Trash2 } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { toast } from 'sonner'
import { type TFunction, useTranslation } from '@/lib/i18n'

export function VoiceRecorder(props: {
	onCancel: () => void
	onFinish: (file: File, durationMs: number) => void
}) {
	const translation = useTranslation()
	const cancelButtonRef = useRef<HTMLButtonElement>(null)
	const stopButtonRef = useRef<HTMLButtonElement>(null)
	const sessionRef = useRef<RecordingSession>(createRecordingSession())
	const [durationMs, setDurationMs] = useState(0)
	const [encoding, setEncoding] = useState(false)

	const handleFinish = useEffectEvent((file: File, durationMs: number) =>
		props.onFinish(file, durationMs)
	)
	const handleCancel = useEffectEvent(() => props.onCancel())
	const handleEncodingStart = useEffectEvent(() => setEncoding(true))
	const handleError = useEffectEvent((error: unknown) => {
		toast.error(formatRecordingError(translation.t, error))
		handleCancel()
	})

	const begin = useEffectEvent(async () => {
		const session = sessionRef.current
		let maybeStream: MediaStream | null = null

		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				audio: true
			})
			maybeStream = stream

			if (session.discarded) {
				stopAllTracks(stream)
				return
			}

			const mimeType = getSupportedRecordingMimeType()
			if (!mimeType) {
				stopAllTracks(stream)
				handleCancel()
				return
			}

			startRecorderSession(
				session,
				stream,
				mimeType,
				{
					onFinish: handleFinish,
					onEncodingStart: handleEncodingStart,
					onError: handleError
				},
				(ms) => setDurationMs(ms)
			)
		} catch (error) {
			cleanupFailedBegin(session, maybeStream)
			if (session.discarded) {
				return
			}
			handleError(error)
		}
	})

	useEffect(() => {
		const session = createRecordingSession()
		sessionRef.current = session
		begin()
		return () => {
			session.discarded = true
			if (session.timerId !== null) {
				window.clearInterval(session.timerId)
				session.timerId = null
			}
			if (stopRecorder(session)) {
				return
			}
			releaseAudioGraph(session)
		}
	}, [])

	// Focus the primary control for the current phase so keyboard users keep a
	// tab stop and Escape-to-cancel keeps bubbling when the button row swaps.
	useEffect(() => {
		const target = encoding
			? cancelButtonRef.current
			: stopButtonRef.current
		target?.focus()
	}, [encoding])

	function getAmplitude() {
		const analyser = sessionRef.current.analyser
		if (!analyser) {
			return 0
		}
		const data = new Uint8Array(analyser.fftSize)
		analyser.getByteTimeDomainData(data)
		let sumSquares = 0
		for (const value of data) {
			const normalized = (value - 128) / 128
			sumSquares += normalized * normalized
		}
		return Math.sqrt(sumSquares / data.length)
	}

	return (
		<>
			<div className='min-h-12 px-3 pt-2 pb-1'>
				{encoding ? (
					<div className='flex min-h-9 items-center gap-3 text-muted-foreground'>
						<Loader2 aria-hidden className='size-4 animate-spin' />
						<span className='text-[0.6875rem]'>
							{translation.t(
								'chat:composer.processing_recording'
							)}
						</span>
					</div>
				) : (
					<div className='grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 text-foreground'>
						<span
							aria-hidden
							className='flex size-9 shrink-0 items-center justify-center rounded-md bg-foreground/10'
						>
							<span className='size-2.5 animate-pulse rounded-full bg-destructive' />
						</span>
						<LiveRecordingWaveform getAmplitude={getAmplitude} />
						<span
							aria-label={translation.t(
								'chat:composer.recording_duration'
							)}
							className='col-start-2 mt-1 text-[0.6875rem] text-muted-foreground tabular-nums'
							role='timer'
						>
							{formatMediaDuration(durationMs)}
						</span>
					</div>
				)}
			</div>
			<div className='flex items-center gap-1 px-2 py-1.5'>
				<Button
					aria-label={translation.t('chat:composer.cancel_recording')}
					onClick={props.onCancel}
					ref={cancelButtonRef}
					size='icon-sm'
					type='button'
					variant='ghost'
				>
					<Trash2 className='text-destructive' />
				</Button>
				{!encoding && (
					<Button
						aria-label={translation.t(
							'chat:composer.stop_recording'
						)}
						className='ml-auto'
						onClick={() => stopRecorder(sessionRef.current)}
						ref={stopButtonRef}
						size='icon-sm'
						type='button'
						variant='default'
					>
						<Square className='fill-current' />
					</Button>
				)}
			</div>
		</>
	)
}

function LiveRecordingWaveform(props: { getAmplitude: () => number }) {
	const [levels, setLevels] = useState<number[]>([])
	const sample = useEffectEvent(() => props.getAmplitude())

	useEffect(() => {
		const interval = window.setInterval(() => {
			const level = Math.min(1, sample() * 4)
			setLevels((current) => [...current, level].slice(-600))
		}, 80)
		return () => window.clearInterval(interval)
	}, [])

	return <WaveformBars playedFraction={0} samples={levels} tone='neutral' />
}

function stopAllTracks(stream: MediaStream) {
	for (const track of stream.getTracks()) {
		track.stop()
	}
}

function stopRecorder(session: RecordingSession) {
	if (session.recorder === null || session.recorder.state === 'inactive') {
		return false
	}
	session.recorder.stop()
	return true
}

function releaseAudioGraph(session: RecordingSession) {
	if (session.audioContext !== null) {
		session.audioContext.close()
		session.audioContext = null
	}
	session.analyser = null
}

function startRecorderSession(
	session: RecordingSession,
	stream: MediaStream,
	mimeType: string,
	handlers: {
		onFinish: (file: File, durationMs: number) => void
		onEncodingStart: () => void
		onError: (error: unknown) => void
	},
	onTick: (ms: number) => void
) {
	const recorder = new MediaRecorder(stream, { mimeType })
	const audioContext = new AudioContext()
	const analyser = audioContext.createAnalyser()
	analyser.fftSize = 1024
	audioContext.createMediaStreamSource(stream).connect(analyser)
	if (audioContext.state === 'suspended') {
		audioContext.resume().catch(() => undefined)
	}

	session.audioContext = audioContext
	session.analyser = analyser
	session.chunks = []
	session.recorder = recorder

	recorder.addEventListener('dataavailable', (event) => {
		if (event.data.size > 0) {
			session.chunks.push(event.data)
		}
	})

	recorder.addEventListener(
		'stop',
		() => applyRecorderStop(session, stream, mimeType, handlers),
		{ once: true }
	)

	session.startedAt = Date.now()
	onTick(0)
	session.timerId = window.setInterval(
		() => onTick(Date.now() - session.startedAt),
		200
	)

	recorder.start()
}

function cleanupFailedBegin(
	session: RecordingSession,
	stream: MediaStream | null
) {
	releaseAudioGraph(session)
	if (stream !== null) {
		stopAllTracks(stream)
	}
}

function applyRecorderStop(
	session: RecordingSession,
	stream: MediaStream,
	mimeType: string,
	handlers: {
		onFinish: (file: File, durationMs: number) => void
		onEncodingStart: () => void
		onError: (error: unknown) => void
	}
) {
	for (const track of stream.getTracks()) {
		track.stop()
	}
	if (session.timerId !== null) {
		window.clearInterval(session.timerId)
		session.timerId = null
	}
	const durationMs = Date.now() - session.startedAt
	releaseAudioGraph(session)
	if (session.discarded) {
		return
	}

	const uploadMimeType = mimeType.split(';')[0]
	const blob = new Blob(session.chunks, { type: uploadMimeType })

	// mp4/AAC is already iOS-native; ship it as recorded.
	if (uploadMimeType === 'audio/mp4') {
		handlers.onFinish(
			new File([blob], 'voice-message.m4a', { type: uploadMimeType }),
			durationMs
		)
		return
	}

	// WebM/Ogg cannot play on iOS: transcode MP3 before handing off.
	handlers.onEncodingStart()
	transcodeToMp3(blob)
		.then((file) => {
			if (session.discarded) {
				return
			}
			handlers.onFinish(file, durationMs)
		})
		.catch((error: unknown) => {
			if (session.discarded) {
				return
			}
			handlers.onError(error)
		})
}

function formatRecordingError(t: TFunction, error: unknown) {
	if (error instanceof DOMException) {
		if (error.name === 'NotAllowedError') {
			return t('chat:composer.microphone_permission_denied')
		}

		if (error.name === 'NotFoundError') {
			return t('chat:composer.microphone_not_found')
		}
	}

	return formatError(error)
}

interface RecordingSession {
	analyser: AnalyserNode | null
	audioContext: AudioContext | null
	chunks: Blob[]
	discarded: boolean
	recorder: MediaRecorder | null
	startedAt: number
	timerId: number | null
}

// Explicit return type: without it, TS infers each null-initialized field as
// literal `null` (not e.g. `AnalyserNode | null`), breaking every consumer.
function createRecordingSession(): RecordingSession {
	return {
		analyser: null,
		audioContext: null,
		chunks: [],
		discarded: false,
		recorder: null,
		startedAt: 0,
		timerId: null
	}
}
