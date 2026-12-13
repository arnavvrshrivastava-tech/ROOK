export type VoiceIntent =
  | { type: 'empty' }
  | { type: 'unsupported' }
  | { type: 'open-application'; applicationQuery: string }

export function parseVoiceIntent(transcript: string): VoiceIntent
