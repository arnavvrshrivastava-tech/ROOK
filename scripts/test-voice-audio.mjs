import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { encodePcm16Wav, validatePcm16Wav } from '../src/main/audio-wav.mjs'

const pcm = Buffer.alloc(16000 * 2)
for (let sampleIndex = 0; sampleIndex < pcm.length / 2; sampleIndex += 1) {
  const sample = Math.round(Math.sin((2 * Math.PI * 440 * sampleIndex) / 16000) * 12000)
  pcm.writeInt16LE(sample, sampleIndex * 2)
}

const directory = await mkdtemp(join(tmpdir(), 'rook-wav-test-'))
const wavPath = join(directory, 'audio.wav')
try {
  const wav = encodePcm16Wav(pcm)
  validatePcm16Wav(wav)
  await writeFile(wavPath, wav)
  const onDisk = await readFile(wavPath)
  validatePcm16Wav(onDisk)
  assert.equal(onDisk.length, 44 + pcm.length)
  console.log('Valid mono 16 kHz PCM16 WAV created, written, and verified.')
} finally {
  await rm(directory, { recursive: true, force: true })
}
