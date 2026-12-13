import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import type { JarvisApi, VoiceRecognitionEvent } from '../shared/types'

// Custom APIs for renderer
const api: JarvisApi = {
  getSystemSnapshot: () => ipcRenderer.invoke('jarvis:get-system-snapshot'),
  runQuickAction: (action) => ipcRenderer.invoke('jarvis:run-quick-action', action),
  startVoiceRecognition: (mode, commandId) =>
    ipcRenderer.invoke('rook:voice:start', mode, commandId),
  sendVoiceAudio: (audio) => ipcRenderer.send('rook:voice:audio', audio),
  stopVoiceRecognition: (commandId) => ipcRenderer.invoke('rook:voice:stop', commandId),
  runVoiceCommand: (transcript, commandId) =>
    ipcRenderer.invoke('rook:voice:command', transcript, commandId),
  onVoiceRecognitionEvent: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: VoiceRecognitionEvent): void => {
      callback(payload)
    }
    ipcRenderer.on('rook:voice:event', listener)
    return () => ipcRenderer.removeListener('rook:voice:event', listener)
  }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('jarvis', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.jarvis = api
}
