import { existsSync } from 'fs'
import { execFile, spawn } from 'child_process'
import { app, shell } from 'electron'
import { join } from 'path'
import { promisify } from 'util'
import {
  createApplicationRegistryCache,
  createApplicationRegistry,
  discoverShortcuts,
  findApplication,
  launchApplication,
  shortcutNameFromPath
} from './application-registry.mjs'
import type { ApplicationShortcut } from './application-registry.mjs'
import { logPerformanceStage } from './performance'

const startMenuRelativePath = join('Microsoft', 'Windows', 'Start Menu', 'Programs')
const runFile = promisify(execFile)
const getStartAppsScript = 'Get-StartApps | Select-Object Name, AppID | ConvertTo-Json -Compress'

async function discoverRegisteredApplications(): Promise<ApplicationShortcut[]> {
  const powershellPath = join(
    process.env['WINDIR'] ?? 'C:\\Windows',
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe'
  )
  if (!existsSync(powershellPath)) {
    throw new Error(
      'Windows PowerShell was not found; installed applications could not be enumerated.'
    )
  }

  const { stdout } = await runFile(
    powershellPath,
    ['-NoProfile', '-NonInteractive', '-Command', getStartAppsScript],
    { windowsHide: true, timeout: 10_000, maxBuffer: 2 * 1024 * 1024 }
  )
  const result: unknown = JSON.parse(stdout)
  const entries = Array.isArray(result) ? result : result ? [result] : []
  return entries.flatMap((entry): ApplicationShortcut[] => {
    if (
      typeof entry !== 'object' ||
      entry === null ||
      !('Name' in entry) ||
      !('AppID' in entry) ||
      typeof entry.Name !== 'string' ||
      typeof entry.AppID !== 'string'
    ) {
      return []
    }
    return [{ name: entry.Name, launchTarget: entry.AppID, targetType: 'app-id' }]
  })
}

async function discoverWindowsApplications(): Promise<ApplicationShortcut[]> {
  if (process.platform !== 'win32') return []

  const roots = [
    join(process.env['PROGRAMDATA'] ?? 'C:\\ProgramData', startMenuRelativePath),
    join(app.getPath('appData'), startMenuRelativePath)
  ]
  const [shortcutPaths, registeredApplications] = await Promise.all([
    discoverShortcuts(roots),
    discoverRegisteredApplications()
  ])
  const shortcuts = shortcutPaths
    .filter((shortcutPath) => existsSync(shortcutPath))
    .map((launchTarget) => ({
      name: shortcutNameFromPath(launchTarget),
      launchTarget,
      targetType: 'shortcut' as const
    }))
  return [...shortcuts, ...registeredApplications]
}

const applicationRegistryCache = createApplicationRegistryCache<ApplicationShortcut[]>(
  discoverWindowsApplications
)

function openApplicationTarget(target: string, targetType: 'shortcut' | 'app-id'): Promise<string> {
  if (targetType === 'shortcut') {
    if (!existsSync(target)) return Promise.resolve('The application shortcut no longer exists.')
    return shell.openPath(target)
  }

  const explorerPath = join(process.env['WINDIR'] ?? 'C:\\Windows', 'explorer.exe')
  if (!existsSync(explorerPath)) return Promise.resolve('Windows Explorer was not found.')
  return new Promise((resolve, reject) => {
    const child = spawn(explorerPath, [`shell:AppsFolder\\${target}`], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true
    })
    child.once('error', reject)
    child.once('spawn', () => {
      child.unref()
      resolve('')
    })
  })
}

export async function launchDiscoveredApplication(
  query: string,
  commandId?: string
): Promise<{
  success: boolean
  response: string
}> {
  if (process.platform !== 'win32') {
    return { success: false, response: 'Application launching is only supported on Windows.' }
  }

  const discoveryStartedAt = performance.now()
  const firstLookup = await applicationRegistryCache.get()
  let applications = firstLookup.applications
  const cacheHit = firstLookup.cacheHit
  logPerformanceStage('application.discovery', performance.now() - discoveryStartedAt, commandId, {
    cacheHit,
    applicationCount: applications.length
  })

  let registry = createApplicationRegistry(applications)
  if (!findApplication(query, registry)) {
    const refreshStartedAt = performance.now()
    applications = await applicationRegistryCache.refresh()
    logPerformanceStage(
      'application.discovery.refresh',
      performance.now() - refreshStartedAt,
      commandId,
      { applicationCount: applications.length }
    )
    registry = createApplicationRegistry(applications)
  }

  const launchStartedAt = performance.now()
  try {
    return await launchApplication(query, registry, openApplicationTarget)
  } finally {
    logPerformanceStage('application.launch', performance.now() - launchStartedAt, commandId)
  }
}
