declare module '@fugood/whisper.node' {
  export interface WhisperTranscription {
    result: string
    language?: string
    segments: Array<{ text: string; t0: number; t1: number }>
    isAborted: boolean
  }

  export interface WhisperContext {
    transcribeFile(
      filePath: string,
      options?: {
        language?: string
        maxThreads?: number
        maxLen?: number
        temperature?: number
      }
    ): { stop: () => Promise<void>; promise: Promise<WhisperTranscription> }
    release(): Promise<void>
  }

  export function initWhisper(
    options: { filePath: string; useGpu?: boolean; maxModelBytes?: number },
    variant?: 'default' | 'vulkan' | 'cuda'
  ): Promise<WhisperContext>
}
