export type QuickActionId = 'whatsapp' | 'chrome' | 'youtube' | 'file-explorer' | 'downloads'

export interface SystemSnapshot {
  cpuUsagePercent: number | null
  memoryUsagePercent: number
  memoryUsedBytes: number
  memoryTotalBytes: number
  networkConnected: boolean
  uptimeSeconds: number
}

export type VoiceErrorCategory = 'model' | 'engine' | 'audio' | 'transcription'

export interface VoiceRecognitionEvent {
  type: 'audio-received' | 'error'
  category?: VoiceErrorCategory
  message?: string
}

export type VoiceStartResult =
  { success: true } | { success: false; error: { category: VoiceErrorCategory; message: string } }

export interface VoiceStopResult {
  audioChunkCount: number
  transcript: string
}

export type VoiceInputMode = 'dictation' | 'command'

export interface VoiceCommandResult {
  success: boolean
  response: string
}

export interface JarvisApi {
  getSystemSnapshot(): Promise<SystemSnapshot>
  runQuickAction(action: QuickActionId): Promise<void>
  startVoiceRecognition(mode: VoiceInputMode, commandId?: string): Promise<VoiceStartResult>
  sendVoiceAudio(audio: ArrayBuffer): void
  stopVoiceRecognition(commandId?: string): Promise<VoiceStopResult>
  runVoiceCommand(transcript: string, commandId?: string): Promise<VoiceCommandResult>
  onVoiceRecognitionEvent(callback: (event: VoiceRecognitionEvent) => void): () => void
}
