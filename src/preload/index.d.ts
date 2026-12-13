import { ElectronAPI } from '@electron-toolkit/preload'
import type { JarvisApi } from '../shared/types'

declare global {
  interface Window {
    electron: ElectronAPI
    jarvis: JarvisApi
  }
}
