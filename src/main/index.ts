import { app, shell, BrowserWindow, ipcMain, session } from 'electron'
import { cpus, freemem, networkInterfaces, totalmem, uptime } from 'os'
import { performance } from 'perf_hooks'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { OfflineVoiceEngine } from './offline-voice'
import { parseVoiceIntent } from './voice-intents.mjs'
import { launchDiscoveredApplication } from './windows-applications'
import { logPerformanceStage } from './performance'
import type {
  QuickActionId,
  SystemSnapshot,
  VoiceErrorCategory,
  VoiceRecognitionEvent,
  VoiceStartResult
} from '../shared/types'

let mainWindow: BrowserWindow | null = null
let voiceEngine: OfflineVoiceEngine | null = null
let voiceEngineDisposing = false

const quickActionIds: readonly string[] = [
  'whatsapp',
  'chrome',
  'youtube',
  'file-explorer',
  'downloads'
]

function isQuickActionId(action: unknown): action is QuickActionId {
  return typeof action === 'string' && quickActionIds.includes(action)
}

function isTrustedRendererUrl(url: string): boolean {
  const expectedUrl = is.dev
    ? process.env['ELECTRON_RENDERER_URL']
    : pathToFileURL(join(__dirname, '../renderer/index.html')).href
  if (!expectedUrl) return false

  try {
    const actual = new URL(url)
    const expected = new URL(expectedUrl)
    if (actual.protocol !== expected.protocol) return false
    if (actual.protocol === 'file:') {
      return actual.pathname.toLowerCase() === expected.pathname.toLowerCase()
    }

    return (
      actual.origin === expected.origin &&
      actual.pathname === expected.pathname &&
      actual.username === expected.username &&
      actual.password === expected.password
    )
  } catch {
    return false
  }
}

function getMicrophonePermissionDecision(
  webContents: Electron.WebContents | null,
  details: { isMainFrame: boolean; requestingUrl?: string }
): { allowed: boolean; reason: string; rendererUrl: string } {
  const rendererUrl = webContents?.getURL() ?? ''
  if (!webContents) return { allowed: false, reason: 'missing-web-contents', rendererUrl }
  if (webContents.id !== mainWindow?.webContents.id) {
    return { allowed: false, reason: 'not-rook-main-window', rendererUrl }
  }
  if (!details.isMainFrame) return { allowed: false, reason: 'not-main-frame', rendererUrl }
  if (!isTrustedRendererUrl(rendererUrl)) {
    return { allowed: false, reason: 'untrusted-renderer-url', rendererUrl }
  }
  if (details.requestingUrl && !isTrustedRendererUrl(details.requestingUrl)) {
    return { allowed: false, reason: 'untrusted-request-url', rendererUrl }
  }

  return { allowed: true, reason: 'trusted-rook-main-frame', rendererUrl }
}

function isTrustedVoiceIpcSender(
  event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent
): boolean {
  const frame = event.senderFrame
  const trusted =
    event.sender.id === mainWindow?.webContents.id &&
    Boolean(frame === event.sender.mainFrame && frame && isTrustedRendererUrl(frame.url))
  if (!trusted) {
    console.error('[ROOK voice] Rejected voice IPC from an untrusted renderer.', {
      senderId: event.sender.id,
      senderUrl: frame?.url ?? 'unavailable',
      isMainFrame: frame === event.sender.mainFrame
    })
  }
  return trusted
}

function emitVoiceEvent(event: VoiceRecognitionEvent): void {
  mainWindow?.webContents.send('rook:voice:event', event)
}

function emitVoiceError(category: VoiceErrorCategory, message: string): void {
  emitVoiceEvent({ type: 'error', category, message })
}

function getNetworkConnected(): boolean {
  return Object.values(networkInterfaces()).some(
    (interfaces) =>
      interfaces?.some((address) => !address.internal && address.address.length > 0) ?? false
  )
}

async function getSystemSnapshot(): Promise<SystemSnapshot> {
  const firstSample = cpus()
  await new Promise((resolve) => setTimeout(resolve, 120))
  const secondSample = cpus()
  let idleDelta = 0
  let totalDelta = 0

  for (let index = 0; index < Math.min(firstSample.length, secondSample.length); index += 1) {
    const first = firstSample[index].times
    const second = secondSample[index].times
    idleDelta += second.idle - first.idle
    totalDelta +=
      second.user -
      first.user +
      (second.nice - first.nice) +
      (second.sys - first.sys) +
      (second.irq - first.irq) +
      (second.idle - first.idle)
  }

  const memoryTotalBytes = totalmem()
  const memoryUsedBytes = memoryTotalBytes - freemem()
  return {
    cpuUsagePercent: totalDelta > 0 ? Math.round((1 - idleDelta / totalDelta) * 100) : null,
    memoryUsagePercent:
      memoryTotalBytes > 0 ? Math.round((memoryUsedBytes / memoryTotalBytes) * 100) : 0,
    memoryUsedBytes,
    memoryTotalBytes,
    networkConnected: getNetworkConnected(),
    uptimeSeconds: uptime()
  }
}

async function runQuickAction(action: QuickActionId): Promise<void> {
  switch (action) {
    case 'whatsapp':
      await shell.openExternal('https://web.whatsapp.com/')
      return
    case 'youtube':
      await shell.openExternal('https://www.youtube.com/')
      return
    case 'downloads': {
      const error = await shell.openPath(app.getPath('downloads'))
      if (error) throw new Error(`Unable to open Downloads: ${error}`)
      return
    }
    case 'file-explorer': {
      const error = await shell.openPath(app.getPath('home'))
      if (error) throw new Error(`Unable to open File Explorer: ${error}`)
      return
    }
    case 'chrome': {
      const result = await launchDiscoveredApplication('chrome')
      if (!result.success) throw new Error(result.response)
      return
    }
  }
}

function getPerformanceCommandId(value: unknown): string | undefined {
  return typeof value === 'string' && /^[\w-]{1,64}$/.test(value) ? value : undefined
}

async function handleVoiceCommand(
  transcript: unknown,
  commandId?: string
): Promise<{ success: boolean; response: string }> {
  if (typeof transcript !== 'string' || transcript.length > 500) {
    return { success: false, response: 'I could not process that voice command.' }
  }

  const intentStartedAt = performance.now()
  const intent = parseVoiceIntent(transcript)
  logPerformanceStage('intent.recognition', performance.now() - intentStartedAt, commandId)
  if (intent.type === 'empty') {
    return { success: false, response: "I couldn't understand that command." }
  }
  if (intent.type === 'unsupported') {
    return { success: false, response: "I can't perform that command yet." }
  }

  return launchDiscoveredApplication(intent.applicationQuery, commandId)
}

function createWindow(): void {
  // Create the browser window.
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 980,
    minHeight: 650,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })
  mainWindow.on('closed', () => {
    mainWindow = null
    if (voiceEngine) {
      void voiceEngine.dispose().catch((error: unknown) => {
        console.error('[ROOK voice] Unable to release the local voice engine.', error)
      })
    }
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  const modelPath = is.dev
    ? join(app.getAppPath(), 'resources', 'models', 'ggml-base.bin')
    : join(process.resourcesPath, 'models', 'ggml-base.bin')
  voiceEngine = new OfflineVoiceEngine(modelPath, emitVoiceEvent)

  // Set app user model id for windows
  electronApp.setAppUserModelId('com.electron')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // IPC test
  session.defaultSession.setPermissionCheckHandler((webContents, permission, _origin, details) => {
    if (permission !== 'media') return false
    if (details.mediaType === 'video') {
      console.error('[ROOK microphone] Electron permission check denied.', {
        reason: 'video-capture-not-allowed',
        mediaType: details.mediaType,
        requestingUrl: details.requestingUrl ?? 'unavailable',
        rendererUrl: webContents?.getURL() ?? 'unavailable',
        isMainFrame: details.isMainFrame
      })
      return false
    }

    const decision = getMicrophonePermissionDecision(webContents, details)
    if (!decision.allowed) {
      console.error('[ROOK microphone] Electron permission check denied.', {
        reason: decision.reason,
        requestingUrl: details.requestingUrl ?? 'unavailable',
        rendererUrl: decision.rendererUrl,
        isMainFrame: details.isMainFrame,
        mediaType: details.mediaType
      })
    } else {
      console.info('[ROOK microphone] Electron permission check allowed.', {
        rendererUrl: decision.rendererUrl,
        mediaType: details.mediaType
      })
    }
    return decision.allowed
  })
  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback, details) => {
      if (permission !== 'media') {
        callback(false)
        return
      }

      const decision = getMicrophonePermissionDecision(webContents, details)
      const mediaTypes = 'mediaTypes' in details ? details.mediaTypes : undefined
      const audioOnly =
        mediaTypes === undefined || (mediaTypes.length === 1 && mediaTypes[0] === 'audio')
      const allowed = decision.allowed && audioOnly
      if (!allowed) {
        console.error('[ROOK microphone] Electron permission request denied.', {
          reason: audioOnly ? decision.reason : 'not-audio-only-request',
          requestingUrl: details.requestingUrl ?? 'unavailable',
          rendererUrl: decision.rendererUrl,
          isMainFrame: details.isMainFrame,
          mediaTypes: mediaTypes ?? 'unavailable'
        })
      } else {
        console.info('[ROOK microphone] Electron permission request allowed.', {
          rendererUrl: decision.rendererUrl,
          mediaTypes
        })
      }
      callback(allowed)
    }
  )
  ipcMain.handle('jarvis:get-system-snapshot', getSystemSnapshot)
  ipcMain.handle('jarvis:run-quick-action', async (_event, action: unknown) => {
    if (!isQuickActionId(action)) {
      throw new Error('Unsupported JARVIS quick action.')
    }
    await runQuickAction(action)
  })
  ipcMain.handle('rook:voice:command', async (event, transcript: unknown, commandId: unknown) => {
    if (!isTrustedVoiceIpcSender(event)) {
      return { success: false, response: 'Voice commands can only run in the trusted ROOK window.' }
    }
    return handleVoiceCommand(transcript, getPerformanceCommandId(commandId))
  })
  ipcMain.handle(
    'rook:voice:start',
    async (event, mode: unknown, commandId: unknown): Promise<VoiceStartResult> => {
      if (!isTrustedVoiceIpcSender(event)) {
        return {
          success: false,
          error: {
            category: 'engine',
            message: 'Voice input can only be started by the trusted ROOK window.'
          }
        }
      }
      if (mode !== 'dictation' && mode !== 'command') {
        return {
          success: false,
          error: { category: 'engine', message: 'Unsupported voice input mode.' }
        }
      }
      if (!voiceEngine) {
        return {
          success: false,
          error: { category: 'engine', message: 'The local voice engine is not available.' }
        }
      }
      try {
        await voiceEngine.start(mode, getPerformanceCommandId(commandId))
        return { success: true }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const missingModel = message.includes('Offline speech model was not found')
        console.error('[ROOK voice] Unable to start local voice capture.', {
          name: error instanceof Error ? error.name : 'UnknownError',
          message
        })
        return {
          success: false,
          error: {
            category: missingModel ? 'model' : 'engine',
            message: missingModel ? message : `Unable to initialize local whisper.cpp: ${message}`
          }
        }
      }
    }
  )
  ipcMain.on('rook:voice:audio', (event, audio: unknown) => {
    if (!isTrustedVoiceIpcSender(event)) return
    if (
      !(audio instanceof ArrayBuffer) ||
      audio.byteLength > 64 * 1024 ||
      audio.byteLength % 2 !== 0
    ) {
      console.error('[ROOK voice] Rejected invalid microphone audio payload.')
      emitVoiceError('audio', 'ROOK received an invalid microphone PCM audio chunk.')
      return
    }
    try {
      voiceEngine?.addAudio(audio)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('[ROOK voice] Failed to accept microphone audio.', { message })
      emitVoiceError('audio', message)
    }
  })
  ipcMain.handle('rook:voice:stop', async (event, commandId: unknown) => {
    if (!isTrustedVoiceIpcSender(event)) {
      return { audioChunkCount: 0, transcript: '' }
    }
    if (!voiceEngine) return { audioChunkCount: 0, transcript: '' }
    const performanceCommandId = getPerformanceCommandId(commandId)
    const transcriptionStartedAt = performance.now()
    try {
      return await voiceEngine.stop(performanceCommandId)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('[ROOK voice] Local transcription failed.', {
        name: error instanceof Error ? error.name : 'UnknownError',
        message
      })
      throw new Error(`Offline transcription failed: ${message}`, { cause: error })
    } finally {
      logPerformanceStage(
        'whisper.total',
        performance.now() - transcriptionStartedAt,
        performanceCommandId
      )
    }
  })

  createWindow()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', (event) => {
  if (voiceEngineDisposing) {
    event.preventDefault()
    return
  }
  if (!voiceEngine) return

  event.preventDefault()
  voiceEngineDisposing = true
  const engine = voiceEngine
  voiceEngine = null
  void engine.dispose().then(
    () => app.quit(),
    (error: unknown) => {
      console.error('[ROOK voice] Unable to release the local speech model.', error)
      app.quit()
    }
  )
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
