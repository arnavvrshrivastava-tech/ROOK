import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { initWhisper } from '@fugood/whisper.node'

const modelPath = resolve('resources/models/ggml-base.bin')
const samplePath = resolve('resources/voice-test/jfk.wav')
const maxThreads = Number.parseInt(process.env['ROOK_WHISPER_THREADS'] ?? '4', 10)
const language = process.env['ROOK_WHISPER_LANGUAGE'] ?? 'auto'
const beamSize = Number.parseInt(process.env['ROOK_WHISPER_BEAM_SIZE'] ?? '5', 10)
if (!existsSync(modelPath)) {
  throw new Error('Missing local model. Run npm run voice:download-model first.')
}
if (!existsSync(samplePath)) {
  throw new Error(
    'Missing offline test WAV at resources/voice-test/jfk.wav. Place a short mono speech recording there.'
  )
}

const modelStartedAt = performance.now()
const context = await initWhisper(
  { filePath: modelPath, useGpu: false, maxModelBytes: 200 * 1024 * 1024 },
  'default'
)
console.info(
  `[ROOK performance] stage=whisper.model-load durationMs=${Math.round(performance.now() - modelStartedAt)}`
)
try {
  const transcriptionStartedAt = performance.now()
  const { promise } = context.transcribeFile(samplePath, {
    language,
    maxThreads,
    maxLen: 48,
    beamSize,
    temperature: 0
  })
  const result = await promise
  console.info(
    `[ROOK performance] stage=whisper.cpp durationMs=${Math.round(performance.now() - transcriptionStartedAt)}`
  )
  if (result.isAborted || !result.result.trim()) {
    throw new Error('whisper.cpp returned no transcript for the offline test recording.')
  }
  console.log(`Offline whisper.cpp transcription (${result.language ?? 'language unknown'}):`)
  console.log(result.result.trim())
} finally {
  await context.release()
}
