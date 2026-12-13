/* eslint-disable @typescript-eslint/explicit-function-return-type */

import { existsSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { resolve } from 'node:path'
import { app } from 'electron'
import { initWhisper } from '@fugood/whisper.node'

const modelPath = resolve('resources/models/ggml-base.bin')
const samplePath = resolve('resources/voice-test/jfk.wav')
const language = process.env['ROOK_WHISPER_LANGUAGE'] ?? 'auto'

async function main() {
  if (!existsSync(modelPath)) {
    throw new Error('Missing local model. Run npm run voice:download-model first.')
  }
  if (!existsSync(samplePath)) {
    throw new Error('Missing test speech at resources/voice-test/jfk.wav.')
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
      maxThreads: 4,
      ...(language === 'en' ? { maxLen: 48 } : {}),
      temperature: 0
    })
    const result = await promise
    console.info(
      `[ROOK performance] stage=whisper.cpp durationMs=${Math.round(performance.now() - transcriptionStartedAt)}`
    )
    if (result.isAborted || !result.result.trim()) {
      throw new Error('whisper.cpp returned no transcript for the Electron test.')
    }
    console.log(`Electron main-process transcription (${result.language ?? 'language unknown'}):`)
    console.log(result.result.trim())
  } finally {
    await context.release()
    app.quit()
  }
}

main().catch((error) => {
  console.error(error)
  app.exit(1)
})
