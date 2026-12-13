/* eslint-disable @typescript-eslint/explicit-function-return-type */

import { basename, extname, isAbsolute, join } from 'node:path'
import { readdir } from 'node:fs/promises'

export async function discoverShortcuts(roots) {
  async function findShortcuts(directory, depth = 0) {
    if (depth > 12) return []

    let entries
    try {
      entries = await readdir(directory, { withFileTypes: true })
    } catch (error) {
      if (error instanceof Error && ['ENOENT', 'ENOTDIR'].includes(error.code)) return []
      throw error
    }

    const shortcuts = []
    for (const entry of entries) {
      const entryPath = join(directory, entry.name)
      if (entry.isDirectory()) {
        shortcuts.push(...(await findShortcuts(entryPath, depth + 1)))
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.lnk')) {
        shortcuts.push(entryPath)
      }
    }
    return shortcuts
  }

  return [...new Set((await Promise.all(roots.map((root) => findShortcuts(root)))).flat())]
}

const vendorPrefixes = ['google', 'microsoft', 'mozilla', 'adobe']
const commonAliases = new Map([
  ['google chrome', ['chrome']],
  ['microsoft edge', ['edge']],
  ['mozilla firefox', ['firefox']],
  ['visual studio code', ['vs code', 'code']],
  ['whatsapp', ['whatsapp desktop']]
])

export function normalizeApplicationName(value) {
  return value
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function aliasesFor(name, aliases = []) {
  const normalizedName = normalizeApplicationName(name)
  const values = new Set([normalizedName, ...aliases.map(normalizeApplicationName)])
  const firstSpace = normalizedName.indexOf(' ')
  if (firstSpace > 0 && vendorPrefixes.includes(normalizedName.slice(0, firstSpace))) {
    values.add(normalizedName.slice(firstSpace + 1))
  }
  for (const [applicationName, commonNames] of commonAliases) {
    if (normalizedName === applicationName) {
      commonNames.forEach((alias) => values.add(normalizeApplicationName(alias)))
    }
  }
  return [...values].filter(Boolean)
}

export function createApplicationRegistry(shortcuts) {
  const byName = new Map()
  for (const shortcut of shortcuts) {
    const name = shortcut.name.trim()
    const target = shortcut.launchTarget
    const targetType = shortcut.targetType ?? 'shortcut'
    const isShortcut =
      targetType === 'shortcut' && isAbsolute(target) && extname(target).toLowerCase() === '.lnk'
    const isApplicationId =
      targetType === 'app-id' &&
      target.length <= 256 &&
      /^[\p{L}\p{N}._-]+(?:![\p{L}\p{N}._-]+)?$/u.test(target)
    if (!name || (!isShortcut && !isApplicationId)) continue

    const normalizedName = normalizeApplicationName(name)
    if (!normalizedName || byName.has(normalizedName)) continue
    byName.set(normalizedName, {
      name,
      aliases: aliasesFor(name, shortcut.aliases),
      launchTarget: target,
      targetType
    })
  }
  return [...byName.values()]
}

export function createApplicationRegistryCache(discover) {
  let applications = null
  let pending = null

  async function refresh() {
    if (pending) return pending
    pending = Promise.resolve()
      .then(discover)
      .then((discovered) => {
        applications = discovered
        return discovered
      })
      .finally(() => {
        pending = null
      })
    return pending
  }

  return {
    async get() {
      if (applications !== null) return { applications, cacheHit: true }
      return { applications: await refresh(), cacheHit: false }
    },
    refresh
  }
}

function scoreAlias(query, alias) {
  if (query === alias) return 1000
  const queryWords = query.split(' ')
  const aliasWords = alias.split(' ')
  if (alias.startsWith(query)) return 800 + query.length / alias.length
  if (query.startsWith(alias)) return 700 + alias.length / query.length
  if (queryWords.every((word) => aliasWords.includes(word))) {
    return 600 + queryWords.length / aliasWords.length
  }
  return 0
}

export function findApplication(query, registry) {
  const normalizedQuery = normalizeApplicationName(query)
  if (!normalizedQuery) return null

  let best = null
  let bestScore = 0
  let tied = false
  for (const application of registry) {
    const aliasScore = Math.max(
      ...application.aliases.map((alias) => scoreAlias(normalizedQuery, alias))
    )
    const nameScore = normalizeApplicationName(application.name) === normalizedQuery ? 1200 : 0
    const score = Math.max(aliasScore, nameScore)
    if (score > bestScore) {
      best = application
      bestScore = score
      tied = false
    } else if (score > 0 && score === bestScore) {
      tied = true
    }
  }
  return tied ? null : best
}

export async function launchApplication(query, registry, openPath) {
  const application = findApplication(query, registry)
  if (!application) {
    const label = query.trim().replace(/^\p{L}/u, (letter) => letter.toUpperCase())
    return {
      success: false,
      response: `${label || 'That application'} is not installed on this computer.`
    }
  }

  const error = await openPath(application.launchTarget, application.targetType)
  if (error) {
    return {
      success: false,
      response: `${application.name} couldn't be opened: ${error}`
    }
  }
  return { success: true, response: `Opening ${application.name}.` }
}

export function shortcutNameFromPath(shortcutPath) {
  return basename(shortcutPath, extname(shortcutPath))
}
