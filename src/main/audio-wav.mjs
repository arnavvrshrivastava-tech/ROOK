/* eslint-disable @typescript-eslint/explicit-function-return-type */

/** @returns {Buffer} */
export function encodePcm16Wav(pcm) {
  if (!Buffer.isBuffer(pcm) || pcm.length === 0 || pcm.length % 2 !== 0) {
    throw new Error('PCM audio must contain a non-empty even number of bytes.')
  }

  const wav = Buffer.allocUnsafe(44 + pcm.length)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write('WAVE', 8)
  wav.write('fmt ', 12)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(16000, 24)
  wav.writeUInt32LE(32000, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(pcm.length, 40)
  pcm.copy(wav, 44)
  return wav
}

/** @returns {void} */
export function validatePcm16Wav(wav) {
  if (
    !Buffer.isBuffer(wav) ||
    wav.length < 46 ||
    wav.toString('ascii', 0, 4) !== 'RIFF' ||
    wav.toString('ascii', 8, 12) !== 'WAVE' ||
    wav.toString('ascii', 12, 16) !== 'fmt ' ||
    wav.toString('ascii', 36, 40) !== 'data' ||
    wav.readUInt32LE(4) !== wav.length - 8 ||
    wav.readUInt32LE(16) !== 16 ||
    wav.readUInt16LE(20) !== 1 ||
    wav.readUInt16LE(22) !== 1 ||
    wav.readUInt32LE(24) !== 16000 ||
    wav.readUInt32LE(28) !== 32000 ||
    wav.readUInt16LE(32) !== 2 ||
    wav.readUInt16LE(34) !== 16 ||
    wav.readUInt32LE(40) !== wav.length - 44 ||
    wav.readUInt32LE(40) % 2 !== 0
  ) {
    throw new Error('Audio did not produce a valid 16 kHz mono PCM16 WAV file.')
  }
}
