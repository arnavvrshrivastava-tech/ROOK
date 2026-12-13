import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseVoiceIntent } from '../src/main/voice-intents.mjs'
import {
  createApplicationRegistry,
  createApplicationRegistryCache,
  discoverShortcuts,
  findApplication,
  launchApplication
} from '../src/main/application-registry.mjs'

const directory = await mkdtemp(join(tmpdir(), 'rook-app-discovery-'))
const shortcutsDirectory = join(directory, 'Programs')
try {
  await mkdir(join(shortcutsDirectory, 'Utilities'), { recursive: true })
  await writeFile(join(shortcutsDirectory, 'Google Chrome.lnk'), '')
  await writeFile(join(shortcutsDirectory, 'Utilities', 'Notepad.lnk'), '')
  await writeFile(join(shortcutsDirectory, 'readme.txt'), '')
  const foundShortcuts = await discoverShortcuts([shortcutsDirectory, join(directory, 'missing')])
  assert.deepEqual(foundShortcuts.sort(), [
    join(shortcutsDirectory, 'Google Chrome.lnk'),
    join(shortcutsDirectory, 'Utilities', 'Notepad.lnk')
  ])
} finally {
  await rm(directory, { recursive: true, force: true })
}

const registry = createApplicationRegistry([
  { name: 'Google Chrome', launchTarget: join('C:\\ProgramData', 'Chrome.lnk') },
  {
    name: 'Calculator',
    launchTarget: 'Microsoft.WindowsCalculator_8wekyb3d8bbwe!App',
    targetType: 'app-id'
  },
  { name: 'Notepad', launchTarget: join('C:\\ProgramData', 'Notepad.lnk') },
  { name: 'Spotify', launchTarget: join('C:\\ProgramData', 'Spotify.lnk') },
  { name: 'Broken Target', launchTarget: 'not-a-shortcut.exe' },
  { name: 'Unsafe Relative', launchTarget: 'Spotify.lnk' },
  { name: 'Unsafe App ID', launchTarget: '..\\powershell', targetType: 'app-id' }
])

assert.equal(registry.length, 4)
assert.equal(findApplication('chrome', registry)?.name, 'Google Chrome')
assert.equal(findApplication('calculator', registry)?.name, 'Calculator')
assert.equal(findApplication('notepad', registry)?.name, 'Notepad')
assert.equal(findApplication('spotify', registry)?.name, 'Spotify')
assert.equal(findApplication('not installed', registry), null)
const overlappingAliases = createApplicationRegistry([
  { name: 'Google Chrome', launchTarget: join('C:\\ProgramData', 'Google Chrome.lnk') },
  { name: 'Chrome', launchTarget: join('C:\\ProgramData', 'Chrome.lnk') }
])
assert.equal(findApplication('chrome', overlappingAliases)?.name, 'Chrome')

let discoveryCount = 0
const cache = createApplicationRegistryCache(async () => {
  discoveryCount += 1
  return registry
})
const firstLookup = await cache.get()
const repeatedLookup = await cache.get()
assert.equal(firstLookup.cacheHit, false)
assert.equal(repeatedLookup.cacheHit, true)
assert.equal(discoveryCount, 1)
await cache.refresh()
assert.equal(discoveryCount, 2)

const calculatorIntent = parseVoiceIntent('Can you open my calculator?')
assert.equal(calculatorIntent.type, 'open-application')
if (calculatorIntent.type !== 'open-application') {
  throw new Error('Expected calculator phrase to produce an app-launch intent.')
}
const calculatorTargets = []
const openedCalculator = await launchApplication(
  calculatorIntent.applicationQuery,
  registry,
  async (target, targetType) => {
    calculatorTargets.push({ target, targetType })
    return ''
  }
)
assert.deepEqual(openedCalculator, { success: true, response: 'Opening Calculator.' })
assert.deepEqual(calculatorTargets, [
  {
    target: 'Microsoft.WindowsCalculator_8wekyb3d8bbwe!App',
    targetType: 'app-id'
  }
])

let repeatedChromeLaunches = 0
for (const phrase of ['Open Chrome', 'Open Chrome', 'ROOK, open Chrome', 'Launch Chrome']) {
  const intent = parseVoiceIntent(phrase)
  assert.equal(intent.type, 'open-application')
  if (intent.type !== 'open-application') throw new Error('Expected a Chrome launch intent.')
  const result = await launchApplication(intent.applicationQuery, registry, async () => {
    repeatedChromeLaunches += 1
    return ''
  })
  assert.deepEqual(result, { success: true, response: 'Opening Google Chrome.' })
}
assert.equal(repeatedChromeLaunches, 4)

const openedTargets = []
const launched = await launchApplication('Chrome', registry, async (target) => {
  openedTargets.push(target)
  return ''
})
assert.deepEqual(launched, { success: true, response: 'Opening Google Chrome.' })
assert.deepEqual(openedTargets, [registry[0].launchTarget])

const unavailable = await launchApplication('Paint', registry, async () => '')
assert.deepEqual(unavailable, {
  success: false,
  response: 'Paint is not installed on this computer.'
})

const failed = await launchApplication('Notepad', registry, async () => 'Access denied')
assert.deepEqual(failed, {
  success: false,
  response: "Notepad couldn't be opened: Access denied"
})

console.log('Application registry, matching, and launch outcome tests passed.')
