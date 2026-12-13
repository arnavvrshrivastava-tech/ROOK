export interface ApplicationShortcut {
  name: string
  launchTarget: string
  targetType?: 'shortcut' | 'app-id'
  aliases?: string[]
}

export interface DiscoveredApplication {
  name: string
  aliases: string[]
  launchTarget: string
  targetType: 'shortcut' | 'app-id'
}

export interface ApplicationLaunchResult {
  success: boolean
  response: string
}

export interface ApplicationRegistryCache<T> {
  get(): Promise<{ applications: T; cacheHit: boolean }>
  refresh(): Promise<T>
}

export function discoverShortcuts(roots: string[]): Promise<string[]>
export function normalizeApplicationName(value: string): string
export function createApplicationRegistry(shortcuts: ApplicationShortcut[]): DiscoveredApplication[]
export function findApplication(
  query: string,
  registry: DiscoveredApplication[]
): DiscoveredApplication | null
export function launchApplication(
  query: string,
  registry: DiscoveredApplication[],
  openPath: (target: string, targetType: DiscoveredApplication['targetType']) => Promise<string>
): Promise<ApplicationLaunchResult>
export function shortcutNameFromPath(shortcutPath: string): string
export function createApplicationRegistryCache<T>(
  discover: () => Promise<T>
): ApplicationRegistryCache<T>
