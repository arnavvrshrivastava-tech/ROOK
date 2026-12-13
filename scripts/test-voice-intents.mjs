import assert from 'node:assert/strict'
import { parseVoiceIntent } from '../src/main/voice-intents.mjs'

const expectedChromeIntent = { type: 'open-application', applicationQuery: 'chrome' }
assert.deepEqual(parseVoiceIntent('Open Chrome'), expectedChromeIntent)
assert.deepEqual(parseVoiceIntent('ROOK, open Chrome'), expectedChromeIntent)
assert.deepEqual(parseVoiceIntent('Launch Chrome'), expectedChromeIntent)
assert.deepEqual(parseVoiceIntent('Hey ROOK, open Spotify.'), {
  type: 'open-application',
  applicationQuery: 'spotify'
})
assert.deepEqual(parseVoiceIntent('Can you open my calculator?'), {
  type: 'open-application',
  applicationQuery: 'calculator'
})
assert.deepEqual(parseVoiceIntent('Start Google Chrome'), {
  type: 'open-application',
  applicationQuery: 'google chrome'
})
assert.deepEqual(parseVoiceIntent('Turn the volume up'), { type: 'unsupported' })
assert.deepEqual(parseVoiceIntent('   '), { type: 'empty' })

console.log('Natural-language voice intent parsing tests passed.')
