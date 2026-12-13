import { createWriteStream } from 'node:fs'
import { mkdir, rename, rm, stat } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const modelUrl = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin'
const modelPath = fileURLToPath(new URL('../resources/models/ggml-base.bin', import.meta.url))
const partialPath = `${modelPath}.download`
const expectedMinimumSize = 100 * 1024 * 1024
const expectedMaximumSize = 200 * 1024 * 1024

await mkdir(dirname(modelPath), { recursive: true })

try {
  const response = await fetch(modelUrl)
  if (!response.ok || !response.body) {
    throw new Error(`Model download failed with HTTP ${response.status}.`)
  }

  await pipeline(Readable.fromWeb(response.body), createWriteStream(partialPath))
  const downloaded = await stat(partialPath)
  if (downloaded.size < expectedMinimumSize || downloaded.size > expectedMaximumSize) {
    throw new Error(`Downloaded model has an unexpected size (${downloaded.size} bytes).`)
  }

  await rename(partialPath, modelPath)
  console.log(`Downloaded multilingual Whisper base model to ${resolve(modelPath)}.`)
  console.log(`Model size: ${(downloaded.size / 1024 / 1024).toFixed(1)} MiB.`)
} catch (error) {
  await rm(partialPath, { force: true })
  throw error
}
