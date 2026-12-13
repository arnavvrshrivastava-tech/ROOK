import { randomUUID } from 'crypto'
import { existsSync } from 'fs'
import { mkdtemp, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { performance } from 'perf_hooks'
import { initWhisper } from '@fugood/whisper.node'
import type { VoiceInputMode, VoiceRecognitionEvent } from '../shared/types'
import { encodePcm16Wav, validatePcm16Wav } from './audio-wav.mjs'
import { logPerformanceStage } from './performance'

const MAX_RECORDING_BYTES = 5 * 60 * 16000 * 2
const MAX_AUDIO_CHUNK_BYTES = 64 * 1024

type WhisperContext = Awaited<ReturnType<typeof initWhisper>>

export interface VoiceStopResult {
  audioChunkCount: number
  transcript: string
}

export class OfflineVoiceEngine {
  private context: WhisperContext | null = null
  private audioChunks: Buffer[] | null = null
  private audioByteCount = 0
  private audioChunkCount = 0
  private hasSignal = false
  private audioEventSent = false
  private mode: VoiceInputMode = 'dictation'

  constructor(
    private readonly modelPath: string,
    private readonly emit: (event: VoiceRecognitionEvent) => void
  ) {}

  async start(mode: VoiceInputMode = 'dictation', commandId?: string): Promise<void> {
    if (this.audioChunks) throw new Error('A push-to-talk recording is already active.')
    if (!existsSync(this.modelPath)) {
      throw new Error(
        `Offline speech model was not found at "${this.modelPath}". Run npm run voice:download-model, then restart ROOK.`
      )
    }

    const modelWasCached = this.context !== null
    const modelStartedAt = performance.now()
    try {
      if (!this.context) {
        console.info('[ROOK voice] Loading local whisper.cpp multilingual base model.')
        this.context = await initWhisper(
          { filePath: this.modelPath, useGpu: false, maxModelBytes: 200 * 1024 * 1024 },
          'default'
        )
        console.info('[ROOK voice] Local whisper.cpp model is ready.')
      }
    } finally {
      logPerformanceStage('whisper.model', performance.now() - modelStartedAt, commandId, {
        mode,
        reused: modelWasCached
      })
    }

    this.audioChunks = []
    this.audioByteCount = 0
    this.audioChunkCount = 0
    this.hasSignal = false
    this.audioEventSent = false
    this.mode = mode
  }

  addAudio(audio: ArrayBuffer): void {
    if (!this.audioChunks) return
    if (
      audio.byteLength === 0 ||
      audio.byteLength > MAX_AUDIO_CHUNK_BYTES ||
      audio.byteLength % 2 !== 0
    ) {
      throw new Error('Rejected an invalid microphone PCM audio chunk.')
    }
    if (this.audioByteCount + audio.byteLength > MAX_RECORDING_BYTES) {
      throw new Error('Push-to-talk recording reached the five-minute limit. Stop and try again.')
    }

    const chunk = Buffer.from(audio)
    this.audioChunks.push(chunk)
    this.audioByteCount += chunk.length
    this.audioChunkCount += 1

    if (!this.hasSignal) {
      for (let offset = 0; offset < chunk.length; offset += 2) {
        if (Math.abs(chunk.readInt16LE(offset)) > 16) {
          this.hasSignal = true
          break
        }
      }
    }

    if (this.hasSignal && !this.audioEventSent) {
      this.audioEventSent = true
      this.emit({ type: 'audio-received' })
      console.info('[ROOK voice] Capturing microphone PCM for local transcription.', {
        sampleRate: 16000,
        channels: 1,
        bytes: this.audioByteCount
      })
    }
  }

  async stop(commandId?: string): Promise<VoiceStopResult> {
    const chunks = this.audioChunks
    this.audioChunks = null
    const audioChunkCount = this.audioChunkCount
    const hasSignal = this.hasSignal
    const mode = this.mode
    this.audioChunkCount = 0
    this.audioByteCount = 0
    this.hasSignal = false
    this.audioEventSent = false
    this.mode = 'dictation'

    if (!chunks || chunks.length === 0 || !hasSignal) {
      return { audioChunkCount, transcript: '' }
    }
    if (!this.context) throw new Error('The local speech model is not initialized.')

    const prepareStartedAt = performance.now()
    const wav = encodePcm16Wav(Buffer.concat(chunks))
    validatePcm16Wav(wav)

    const temporaryDirectory = await mkdtemp(join(tmpdir(), 'rook-voice-'))
    const wavPath = join(temporaryDirectory, `${randomUUID()}.wav`)
    try {
      await writeFile(wavPath, wav)
      logPerformanceStage('whisper.prepare', performance.now() - prepareStartedAt, commandId)
      console.info('[ROOK voice] Validated temporary PCM WAV.', {
        bytes: wav.length,
        sampleRate: 16000,
        channels: 1,
        bitsPerSample: 16
      })

      const { promise } = this.context.transcribeFile(wavPath, {
        language: mode === 'command' ? 'en' : 'auto',
        maxThreads: 4,
        ...(mode === 'command' ? { maxLen: 48 } : {}),
        temperature: 0
      })
      const transcriptionStartedAt = performance.now()
      let success = false
      let result: Awaited<typeof promise>
      try {
        result = await promise
        success = true
      } finally {
        logPerformanceStage('whisper.cpp', performance.now() - transcriptionStartedAt, commandId, {
          success
        })
      }
      if (result.isAborted) throw new Error('Offline speech transcription was interrupted.')

      const transcript = result.result.trim()
      console.info('[ROOK voice] Local whisper.cpp transcription completed.', {
        transcriptLength: transcript.length,
        detectedLanguage: result.language ?? 'unavailable'
      })
      return { audioChunkCount, transcript }
    } finally {
      await rm(temporaryDirectory, { recursive: true, force: true })
    }
  }

  async cancel(): Promise<void> {
    this.audioChunks = null
    this.audioByteCount = 0
    this.audioChunkCount = 0
    this.hasSignal = false
    this.audioEventSent = false
    this.mode = 'dictation'
  }

  async dispose(): Promise<void> {
    await this.cancel()
    const context = this.context
    this.context = null
    if (context) await context.release()
  }
}
