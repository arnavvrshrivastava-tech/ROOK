/* eslint-disable @typescript-eslint/explicit-function-return-type */

const actionWords = new Set(['open', 'launch', 'start'])
const ignoredWords = new Set([
  'a',
  'an',
  'app',
  'application',
  'can',
  'could',
  'for',
  'hey',
  'me',
  'my',
  'please',
  'the',
  'you'
])

function normalizeWords(value) {
  return value
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
}

export function parseVoiceIntent(transcript) {
  const words = normalizeWords(transcript)
  if (words.length === 0) return { type: 'empty' }

  const withoutWakeWord =
    words[0] === 'hey' && (words[1] === 'rook' || words[1] === 'jarvis')
      ? words.slice(2)
      : words[0] === 'rook' || words[0] === 'jarvis'
        ? words.slice(1)
        : words
  const actionIndex = withoutWakeWord.findIndex((word) => actionWords.has(word))
  if (actionIndex < 0) return { type: 'unsupported' }

  const applicationQuery = withoutWakeWord
    .filter((_, index) => index !== actionIndex)
    .filter((word) => !ignoredWords.has(word))
    .join(' ')
  if (!applicationQuery) return { type: 'unsupported' }

  return { type: 'open-application', applicationQuery }
}
