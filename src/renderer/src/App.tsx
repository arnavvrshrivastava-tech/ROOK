import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import type { QuickActionId, SystemSnapshot, VoiceRecognitionEvent } from '../../shared/types'

type IconName =
  | 'sparkles'
  | 'plus'
  | 'home'
  | 'history'
  | 'tasks'
  | 'settings'
  | 'extensions'
  | 'mic'
  | 'send'
  | 'whatsapp'
  | 'chrome'
  | 'youtube'
  | 'folder'
  | 'download'
  | 'chevron'
  | 'user'
  | 'eye'
type NavId = 'eye' | 'home' | 'new-chat' | 'history' | 'tasks' | 'settings' | 'extensions'
type MessageRole = 'assistant' | 'user'
type VoiceInteractionMode = 'dictation' | 'command'
type ThemeId = 'midnight' | 'crimson' | 'cyber-blue' | 'nebula' | 'matrix' | 'arctic'
type AppMode = 'eye' | 'dashboard' | 'chat'

interface AppearancePreferences {
  theme: ThemeId
  eyeColor: string
  accentColor: string
  backgroundColor: string | null
  glowIntensity: number
  animationIntensity: number
  interfaceTransparency: number
  backgroundEffects: boolean
}

type AppearanceStyle = React.CSSProperties & {
  '--rook-eye-color': string
  '--jarvis-eye-glow-opacity': string
  '--jarvis-eye-glow-low': string
  '--jarvis-eye-glow-high': string
  '--jarvis-glow-blur': string
  '--jarvis-glow-blur-strong': string
  '--jarvis-ring-duration': string
  '--jarvis-listening-ring-duration': string
  '--jarvis-thinking-ring-duration': string
  '--jarvis-eye-duration': string
  '--jarvis-listening-eye-duration': string
  '--jarvis-thinking-eye-duration': string
  '--jarvis-speech-duration': string
  '--dashboard-accent': string
  '--color-bg': string
  '--surface-alpha': string
}

const defaultAppearance: AppearancePreferences = {
  theme: 'cyber-blue',
  eyeColor: '#16e57e',
  accentColor: '#14b8ff',
  backgroundColor: null,
  glowIntensity: 72,
  animationIntensity: 58,
  interfaceTransparency: 12,
  backgroundEffects: true
}

const eyeColorPresets = [
  { label: 'Crimson Red', value: '#ff1a1a' },
  { label: 'Cyber Blue', value: '#14b8ff' },
  { label: 'Emerald Green', value: '#16e57e' },
  { label: 'Violet', value: '#a855f7' },
  { label: 'Amber', value: '#ffad1f' },
  { label: 'Ice White', value: '#eaf6ff' }
] as const

const themeOptions: { id: ThemeId; label: string }[] = [
  { id: 'midnight', label: 'Midnight Black' },
  { id: 'crimson', label: 'Crimson Protocol' },
  { id: 'cyber-blue', label: 'Cyber Blue' },
  { id: 'nebula', label: 'Nebula Purple' },
  { id: 'matrix', label: 'Matrix Green' },
  { id: 'arctic', label: 'Arctic White' }
]

interface ChatMessage {
  id: string
  role: MessageRole
  text: string
  time: string
}

interface Conversation {
  id: string
  title: string
  updatedAt: number
  messages: ChatMessage[]
}

interface ActivityItem {
  id: string
  title: string
  detail: string
  time: string
  status: 'completed'
}

const emptyMessages: ChatMessage[] = []

const navigationItems: {
  id: Exclude<NavId, 'new-chat' | 'home' | 'eye'>
  label: string
  icon: IconName
}[] = [
  { id: 'history', label: 'Conversation History', icon: 'history' },
  { id: 'tasks', label: 'Tasks', icon: 'tasks' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
  { id: 'extensions', label: 'Extensions', icon: 'extensions' }
]

function Icon({ name, size = 18 }: { name: IconName; size?: number }): React.JSX.Element {
  const shapes: Record<IconName, React.JSX.Element> = {
    sparkles: (
      <>
        <path d="M12 3.5 13.7 9l5.3 2-5.3 1.8L12 18l-1.8-5.2L5 11l5.2-2L12 3.5Z" />
        <path d="m19.2 14.8.8 2.4 2.3.8-2.3.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8.8-2.4Z" />
        <path d="m5 3 .6 1.7L7.4 5.3l-1.8.6L5 7.7l-.6-1.8-1.8-.6 1.8-.6L5 3Z" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    home: <path d="m3.5 10 8.5-7 8.5 7v9.5h-6v-6h-5v6h-6Z" />,
    history: (
      <>
        <path d="M3.5 12a8.5 8.5 0 1 0 2.4-5.9L3.5 8.5" />
        <path d="M3.5 4.5v4h4M12 7.5V12l3 2" />
      </>
    ),
    tasks: (
      <>
        <rect x="4" y="4.5" width="16" height="16" rx="3" />
        <path d="m8 12 2.3 2.3L16 8.8M8 3.5v2M16 3.5v2" />
      </>
    ),
    settings: (
      <>
        <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
        <path d="m19.4 15 .1.1a1.8 1.8 0 1 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3 .9v.3a1.8 1.8 0 1 1-3.6 0v-.2a1.8 1.8 0 0 0-3-.9l-.2.1a1.8 1.8 0 1 1-2.5-2.5l.2-.1a1.8 1.8 0 0 0-.9-3H3.7a1.8 1.8 0 1 1 0-3.6h.2a1.8 1.8 0 0 0 .9-3l-.1-.2a1.8 1.8 0 1 1 2.5-2.5l.1.2a1.8 1.8 0 0 0 3-.9V3.7a1.8 1.8 0 1 1 3.6 0v.2a1.8 1.8 0 0 0 3 .9l.1-.1a1.8 1.8 0 1 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 .9 3h.2a1.8 1.8 0 1 1 0 3.6h-.2a1.8 1.8 0 0 0-.9 1.1Z" />
      </>
    ),
    extensions: (
      <>
        <path d="M12 3.5 14 8l4.5 2-4.5 2L12 16.5 10 12l-4.5-2L10 8l2-4.5Z" />
        <path d="m19 15 .8 1.8 1.7.7-1.7.7L19 20l-.8-1.8-1.7-.7 1.7-.7L19 15Z" />
      </>
    ),
    mic: (
      <>
        <rect x="9" y="3.5" width="6" height="11" rx="3" />
        <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6" />
      </>
    ),
    send: (
      <>
        <path d="m21 3-7.2 18-3.5-7.3L3 10.2 21 3Z" />
        <path d="M10.3 13.7 15 9" />
      </>
    ),
    whatsapp: (
      <>
        <path d="M20.2 11.7a8.2 8.2 0 0 1-12.1 7.2L3.5 20l1.2-4.4a8.2 8.2 0 1 1 15.5-3.9Z" />
        <path d="M8.2 7.9c.3-.6.7-.5 1-.5l.8 1.8c.1.3 0 .5-.2.7l-.5.6c.7 1.4 1.7 2.4 3.1 3.1l.6-.6c.2-.2.4-.3.7-.2l1.7.8c.3.1.4.4.3.7-.2 1-1 1.5-2 1.5-2.7-.2-6.1-3.2-6.6-5.8-.2-.9.2-1.6 1.1-2.1Z" />
      </>
    ),
    chrome: (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="3.5" />
        <path d="M3.5 8h9m-4.5 12 4.5-8m8-3.5-4.5 8" />
      </>
    ),
    youtube: (
      <>
        <rect x="3" y="5.5" width="18" height="13" rx="4" />
        <path d="m10 9 5 3-5 3Z" />
      </>
    ),
    folder: (
      <path d="M3 7.5a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
    ),
    download: (
      <>
        <path d="M12 3.5v11m-4-4 4 4 4-4" />
        <path d="M4.5 16v3h15v-3" />
      </>
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
    user: (
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
      </>
    ),
    eye: (
      <>
        <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    )
  }

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shapes[name]}
    </svg>
  )
}

type EyesSize = 'sidebar' | 'welcome' | 'message' | 'eye-mode' | 'eye-mode'
type EyesState = 'idle' | 'listening' | 'thinking' | 'executing' | 'speaking' | 'offline'

function RookEyes({
  size,
  state = 'idle'
}: {
  size: EyesSize
  state?: EyesState
}): React.JSX.Element {
  return (
    <svg
      className={`rook-eyes rook-eyes--${size} rook-eyes--${state}`}
      viewBox="0 0 320 144"
      aria-hidden="true"
      focusable="false"
    >
      <path className="rook-eyes__socket" d="M18 45 136 16l25 16-48 61L39 83Z" />
      <path className="rook-eyes__socket" d="m302 45-118-29-25 16 48 61 74-10Z" />
      <path
        className="rook-eyes__light rook-eyes__light--left"
        d="m34 46 94-22 15 10-38 47-59-8Z"
      />
      <path
        className="rook-eyes__light rook-eyes__light--right"
        d="m286 46-94-22-15 10 38 47 59-8Z"
      />
      <path className="rook-eyes__core" d="m46 47 77-18-32 38-41-6Z" />
      <path className="rook-eyes__core" d="m274 47-77-18 32 38 41-6Z" />
      <path className="rook-eyes__glint" d="m48 41 73-17m151 17-73-17" />
      <path className="rook-eyes__scan" d="M35 69h104m146 0H181" />
    </svg>
  )
}

function getTimeLabel(): string {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function isThemeId(value: unknown): value is ThemeId {
  return themeOptions.some((theme) => theme.id === value)
}

function getThemeId(value: unknown): ThemeId {
  if (value === 'light') return 'arctic'
  if (value === 'ocean') return 'cyber-blue'
  return isThemeId(value) ? value : defaultAppearance.theme
}

function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
}

function getThemeBackground(theme: ThemeId): string {
  const backgrounds: Record<ThemeId, string> = {
    midnight: '#090c10',
    crimson: '#100809',
    'cyber-blue': '#07121b',
    nebula: '#100b18',
    matrix: '#06100b',
    arctic: '#edf1f4'
  }
  return backgrounds[theme]
}

function getInitialAppearance(): AppearancePreferences {
  const saved = window.localStorage.getItem('jarvis-appearance')
  if (saved === null) {
    const legacyTheme = window.localStorage.getItem('jarvis-theme')
    return {
      ...defaultAppearance,
      theme: legacyTheme === 'ember' ? 'crimson' : getThemeId(legacyTheme)
    }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(saved)
  } catch (error) {
    console.error('Unable to read saved ROOK appearance preferences.', error)
    return defaultAppearance
  }

  if (typeof parsed !== 'object' || parsed === null) {
    console.error('Saved ROOK appearance preferences have an invalid format.')
    return defaultAppearance
  }

  const preferences = parsed as Record<string, unknown>
  return {
    theme: getThemeId(preferences.theme),
    eyeColor: isHexColor(preferences.eyeColor) ? preferences.eyeColor : defaultAppearance.eyeColor,
    accentColor: isHexColor(preferences.accentColor)
      ? preferences.accentColor
      : defaultAppearance.accentColor,
    backgroundColor:
      preferences.backgroundColor === null || preferences.backgroundColor === undefined
        ? defaultAppearance.backgroundColor
        : isHexColor(preferences.backgroundColor)
          ? preferences.backgroundColor
          : defaultAppearance.backgroundColor,
    glowIntensity:
      typeof preferences.glowIntensity === 'number' &&
      Number.isFinite(preferences.glowIntensity) &&
      preferences.glowIntensity >= 0 &&
      preferences.glowIntensity <= 100
        ? preferences.glowIntensity
        : defaultAppearance.glowIntensity,
    animationIntensity:
      typeof preferences.animationIntensity === 'number' &&
      Number.isFinite(preferences.animationIntensity) &&
      preferences.animationIntensity >= 0 &&
      preferences.animationIntensity <= 100
        ? preferences.animationIntensity
        : defaultAppearance.animationIntensity,
    interfaceTransparency:
      typeof preferences.interfaceTransparency === 'number' &&
      Number.isFinite(preferences.interfaceTransparency) &&
      preferences.interfaceTransparency >= 0 &&
      preferences.interfaceTransparency <= 100
        ? preferences.interfaceTransparency
        : defaultAppearance.interfaceTransparency,
    backgroundEffects:
      typeof preferences.backgroundEffects === 'boolean'
        ? preferences.backgroundEffects
        : defaultAppearance.backgroundEffects
  }
}

function getInitialConversations(): Conversation[] {
  const saved = window.localStorage.getItem('jarvis-conversations')
  if (!saved) return []

  try {
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) throw new Error('Expected a conversation list.')
    return parsed.filter((item): item is Conversation => {
      if (typeof item !== 'object' || item === null) return false
      const conversation = item as Record<string, unknown>
      return (
        typeof conversation.id === 'string' &&
        typeof conversation.title === 'string' &&
        typeof conversation.updatedAt === 'number' &&
        Array.isArray(conversation.messages) &&
        conversation.messages.every((message: unknown) => {
          if (typeof message !== 'object' || message === null) return false
          const entry = message as Record<string, unknown>
          return (
            typeof entry.id === 'string' &&
            (entry.role === 'assistant' || entry.role === 'user') &&
            typeof entry.text === 'string' &&
            typeof entry.time === 'string'
          )
        })
      )
    })
  } catch (error) {
    console.error('Unable to read saved ROOK conversations.', error)
    return []
  }
}

function getInitialActivity(): ActivityItem[] {
  const saved = window.localStorage.getItem('jarvis-activity')
  if (!saved) return []

  try {
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) throw new Error('Expected an activity list.')
    return parsed.filter(
      (item): item is ActivityItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.detail === 'string' &&
        typeof item.time === 'string' &&
        item.status === 'completed'
    )
  } catch (error) {
    console.error('Unable to read saved ROOK activity.', error)
    return []
  }
}

function formatBytes(bytes: number): string {
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`
}

function formatUptime(seconds: number): string {
  const wholeSeconds = Math.floor(seconds)
  const days = Math.floor(wholeSeconds / 86400)
  const hours = Math.floor((wholeSeconds % 86400) / 3600)
  const minutes = Math.floor((wholeSeconds % 3600) / 60)
  return days > 0 ? `${days}d ${hours}h` : hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`
}

function getGreeting(date: Date): string {
  const hour = date.getHours()
  return hour < 12 ? 'GOOD MORNING' : hour < 18 ? 'GOOD AFTERNOON' : 'GOOD EVENING'
}

function getEyeStatusLabel(state: EyesState): string {
  const labels: Record<EyesState, string> = {
    idle: 'READY',
    listening: 'LISTENING',
    thinking: 'THINKING',
    executing: 'EXECUTING',
    speaking: 'SPEAKING',
    offline: 'OFFLINE'
  }
  return labels[state]
}

function getInitialReducedMotion(): boolean {
  const savedPreference = window.localStorage.getItem('jarvis-reduce-motion')
  return savedPreference === null
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : savedPreference === 'true'
}

function logRendererPerformance(
  stage: string,
  durationMs: number,
  commandId?: string,
  details: Record<string, string | number | boolean> = {}
): void {
  console.info(
    '[ROOK performance]',
    JSON.stringify({
      ...(commandId ? { commandId } : {}),
      stage,
      durationMs: Math.round(durationMs * 10) / 10,
      ...details
    })
  )
}

function monotonicNow(): number {
  return performance.now()
}

function App(): React.JSX.Element {
  const [conversations, setConversations] = useState<Conversation[]>(getInitialConversations)
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [mode, setMode] = useState<AppMode>('eye')
  const [input, setInput] = useState('')
  const [activeNav, setActiveNav] = useState<NavId>('eye')
  const [notice, setNotice] = useState<string | null>(null)
  const [appearance, setAppearance] = useState<AppearancePreferences>(getInitialAppearance)
  const theme = appearance.theme
  const [reduceMotion, setReduceMotion] = useState(getInitialReducedMotion)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [eyeState, setEyeState] = useState<EyesState>('idle')
  const [mobilePanelsOpen, setMobilePanelsOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [systemSnapshot, setSystemSnapshot] = useState<SystemSnapshot | null>(null)
  const [systemInfoUnavailable, setSystemInfoUnavailable] = useState(false)
  const [batteryPercent, setBatteryPercent] = useState<number | null>(null)
  const [batteryCharging, setBatteryCharging] = useState<boolean | null>(null)
  const [voiceSessionActive, setVoiceSessionActive] = useState(false)
  const [voiceStatus, setVoiceStatus] = useState<'idle' | 'listening' | 'processing' | 'error'>(
    'idle'
  )
  const [activities, setActivities] = useState<ActivityItem[]>(getInitialActivity)
  const [clock, setClock] = useState(() => new Date())
  const previousVisualModeRef = useRef<'eye' | 'dashboard'>('eye')
  const microphoneStreamRef = useRef<MediaStream | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const audioSourceRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const audioProcessorRef = useRef<ScriptProcessorNode | null>(null)
  const audioSilenceGainRef = useRef<GainNode | null>(null)
  const microphoneCaptureEnabledRef = useRef(false)
  const voiceStartPendingRef = useRef(false)
  const voiceCaptureActiveRef = useRef(false)
  const voiceStopPendingRef = useRef(false)
  const voiceModeRef = useRef<VoiceInteractionMode>('dictation')
  const voiceCommandIdRef = useRef<string | null>(null)
  const microphoneSetupStartedAtRef = useRef<number | null>(null)
  const audioCaptureStartedAtRef = useRef<number | null>(null)
  const capturedAudioBytesRef = useRef(0)
  const voiceRequestIdRef = useRef(0)
  const voiceUnmountedRef = useRef(false)
  const faceTimersRef = useRef<number[]>([])
  const messageEndRef = useRef<HTMLDivElement>(null)
  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeConversationId
  )
  const messages = activeConversation?.messages ?? emptyMessages
  const recentConversations = [...conversations].sort(
    (first, second) => second.updatedAt - first.updatedAt
  )

  useEffect(() => {
    window.localStorage.setItem('jarvis-appearance', JSON.stringify(appearance))
    window.localStorage.setItem('jarvis-theme', appearance.theme)
  }, [appearance])

  useEffect(() => {
    window.localStorage.setItem('jarvis-conversations', JSON.stringify(conversations))
  }, [conversations])

  useEffect(() => {
    window.localStorage.setItem('jarvis-activity', JSON.stringify(activities.slice(0, 20)))
  }, [activities])

  useEffect(() => {
    window.localStorage.setItem('jarvis-reduce-motion', String(reduceMotion))
  }, [reduceMotion])

  useEffect(() => {
    let active = true
    const refresh = async (): Promise<void> => {
      try {
        const snapshot = await window.jarvis.getSystemSnapshot()
        if (active) {
          setSystemSnapshot(snapshot)
          setSystemInfoUnavailable(false)
        }
      } catch (error) {
        console.error('Unable to read system information from Electron.', error)
        if (active) {
          setSystemSnapshot(null)
          setSystemInfoUnavailable(true)
        }
      }
    }

    void refresh()
    const timer = window.setInterval(() => void refresh(), 5000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    const batteryNavigator = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number
        charging: boolean
        addEventListener: (type: 'levelchange' | 'chargingchange', listener: () => void) => void
        removeEventListener: (type: 'levelchange' | 'chargingchange', listener: () => void) => void
      }>
    }
    if (!batteryNavigator.getBattery) return

    let battery: Awaited<ReturnType<NonNullable<typeof batteryNavigator.getBattery>>> | null = null
    let active = true
    const updateBattery = (): void => {
      if (battery && active) {
        setBatteryPercent(Math.round(battery.level * 100))
        setBatteryCharging(battery.charging)
      }
    }
    void batteryNavigator
      .getBattery()
      .then((result) => {
        if (!active) return
        battery = result
        updateBattery()
        battery.addEventListener('levelchange', updateBattery)
        battery.addEventListener('chargingchange', updateBattery)
      })
      .catch((error: unknown) => {
        console.error('Unable to read battery information from this device.', error)
      })

    return () => {
      active = false
      battery?.removeEventListener('levelchange', updateBattery)
      battery?.removeEventListener('chargingchange', updateBattery)
    }
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!notice) return

    const timer = window.setTimeout(() => setNotice(null), 3000)
    return () => window.clearTimeout(timer)
  }, [notice])

  function releaseMicrophoneCapture(): void {
    microphoneCaptureEnabledRef.current = false
    if (audioProcessorRef.current) {
      audioProcessorRef.current.onaudioprocess = null
      audioProcessorRef.current.disconnect()
      audioProcessorRef.current = null
    }
    audioSourceRef.current?.disconnect()
    audioSourceRef.current = null
    audioSilenceGainRef.current?.disconnect()
    audioSilenceGainRef.current = null
    const audioContext = audioContextRef.current
    audioContextRef.current = null
    if (audioContext && audioContext.state !== 'closed') {
      void audioContext.close().catch((error: unknown) => {
        console.error('[ROOK voice] Unable to close the microphone audio context.', error)
      })
    }
    microphoneStreamRef.current?.getTracks().forEach((track) => track.stop())
    microphoneStreamRef.current = null
  }

  useEffect(() => {
    voiceUnmountedRef.current = false
    return () => {
      voiceUnmountedRef.current = true
      voiceRequestIdRef.current += 1
      faceTimersRef.current.forEach(window.clearTimeout)
      microphoneCaptureEnabledRef.current = false
      releaseMicrophoneCapture()
      if (voiceCaptureActiveRef.current) {
        void window.jarvis.stopVoiceRecognition().catch((error: unknown) => {
          console.error('[ROOK voice] Unable to stop streaming during unmount.', error)
        })
      }
    }
  }, [])

  useEffect(
    () =>
      window.jarvis.onVoiceRecognitionEvent((event: VoiceRecognitionEvent) => {
        if (event.type === 'audio-received') {
          console.info('[ROOK voice] Microphone audio is being streamed.')
          setVoiceStatus('listening')
          setEyeState('listening')
          setNotice(
            voiceModeRef.current === 'command'
              ? 'Listening for a command… Click to stop.'
              : 'Listening… Click the microphone again to stop.'
          )
          return
        }

        console.error('[ROOK voice] Voice session error.', {
          category: event.category,
          message: event.message
        })
        voiceRequestIdRef.current += 1
        releaseMicrophoneCapture()
        voiceStartPendingRef.current = false
        voiceCaptureActiveRef.current = false
        setVoiceSessionActive(false)
        setVoiceStatus('error')
        setEyeState((current) => (current === 'listening' ? 'idle' : current))
        setNotice(event.message ?? 'Voice input failed. Try again.')
        void window.jarvis.stopVoiceRecognition().catch((error: unknown) => {
          console.error('[ROOK voice] Failed to stop local voice capture.', error)
        })
      }),
    []
  )

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, mode])

  const glowStrength = appearance.glowIntensity / 100
  const animationStrength = appearance.animationIntensity / 100
  const appearanceStyle: AppearanceStyle = {
    '--rook-eye-color': appearance.eyeColor,
    '--jarvis-eye-glow-opacity': String(0.12 + glowStrength * 0.82),
    '--jarvis-eye-glow-low': String(0.08 + glowStrength * 0.58),
    '--jarvis-eye-glow-high': String(0.12 + glowStrength * 0.82),
    '--jarvis-glow-blur': `${2 + glowStrength * 8}px`,
    '--jarvis-glow-blur-strong': `${4 + glowStrength * 12}px`,
    '--jarvis-ring-duration': `${Math.round(92 - animationStrength * 54)}s`,
    '--jarvis-listening-ring-duration': `${Math.round(32 - animationStrength * 21)}s`,
    '--jarvis-thinking-ring-duration': `${Math.round(22 - animationStrength * 14)}s`,
    '--jarvis-eye-duration': `${(7 - animationStrength * 3.5).toFixed(2)}s`,
    '--jarvis-listening-eye-duration': `${(2.4 - animationStrength * 1.1).toFixed(2)}s`,
    '--jarvis-thinking-eye-duration': `${(3.2 - animationStrength * 1.5).toFixed(2)}s`,
    '--jarvis-speech-duration': `${(0.7 - animationStrength * 0.4).toFixed(2)}s`,
    '--dashboard-accent': appearance.accentColor,
    '--color-bg': appearance.backgroundColor ?? getThemeBackground(theme),
    '--surface-alpha': `${100 - appearance.interfaceTransparency * 0.45}%`
  }

  function resetAppearance(): void {
    setAppearance(defaultAppearance)
    setReduceMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    setNotice('Appearance settings restored to defaults.')
  }

  function startNewChat(): void {
    if (mode !== 'chat') previousVisualModeRef.current = mode
    faceTimersRef.current.forEach(window.clearTimeout)
    faceTimersRef.current = []
    const id = crypto.randomUUID()
    setConversations((current) => [
      { id, title: 'New Conversation', updatedAt: Date.now(), messages: [] },
      ...current
    ])
    setActiveConversationId(id)
    setMode('chat')
    setInput('')
    setActiveNav('new-chat')
    setSettingsOpen(false)
    setEyeState('idle')
    setNotice(null)
  }

  function openConversation(id: string): void {
    if (mode !== 'chat') previousVisualModeRef.current = mode
    setActiveConversationId(id)
    setMode('chat')
    setActiveNav('history')
    setSettingsOpen(false)
    setNotice(null)
  }

  function handleNavigation(id: Exclude<NavId, 'new-chat'>): void {
    setActiveNav(id)
    setSettingsOpen(false)
    if (id === 'eye') {
      setMode('eye')
      setNotice(null)
      return
    }

    if (id === 'home') {
      const restoredMode = mode === 'chat' ? previousVisualModeRef.current : 'dashboard'
      setMode(restoredMode)
      setActiveNav(restoredMode === 'eye' ? 'eye' : 'home')
      setNotice(null)
      return
    }

    if (id === 'settings') {
      setSettingsOpen(true)
      setNotice(null)
      return
    }

    if (id === 'history') {
      const recentConversation = recentConversations[0]
      if (recentConversation) {
        openConversation(recentConversation.id)
      } else {
        setNotice('No saved conversations yet. Start a chat to begin.')
      }
      return
    }

    setNotice(id === 'tasks' ? 'Tasks are not connected yet.' : 'Extensions are not connected yet.')
  }

  function handleComposerFocus(): void {
    if (mode === 'dashboard') {
      previousVisualModeRef.current = 'dashboard'
      if (!activeConversationId) {
        const id = crypto.randomUUID()
        setConversations((current) => [
          { id, title: 'New Conversation', updatedAt: Date.now(), messages: [] },
          ...current
        ])
        setActiveConversationId(id)
      }
      setMode('chat')
      setActiveNav('new-chat')
      setSettingsOpen(false)
      setNotice(null)
    }
  }

  function getMicrophoneErrorMessage(error: unknown): string {
    const name = error instanceof DOMException ? error.name : 'UnknownError'
    console.error('[ROOK voice] Microphone capture failed.', {
      name,
      message: error instanceof Error ? error.message : String(error)
    })
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      return 'Microphone permission was denied. Check Windows microphone privacy settings and Electron permission logs.'
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return 'No microphone is available. Connect or enable a microphone and try again.'
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return 'The microphone is busy or unavailable to ROOK. Close other apps using it and retry.'
    }
    if (name === 'NotSupportedError' || name === 'NotImplementedError') {
      return 'This Electron environment does not support the required microphone audio capture.'
    }
    return `Unable to capture microphone audio${name !== 'UnknownError' ? ` (${name})` : ''}. Check the microphone and try again.`
  }

  function resampleToPcm16(samples: Float32Array, sourceSampleRate: number): Int16Array {
    const targetSampleRate = 16000
    const outputLength = Math.floor((samples.length * targetSampleRate) / sourceSampleRate)
    const output = new Int16Array(outputLength)
    const sourceStep = sourceSampleRate / targetSampleRate

    for (let index = 0; index < outputLength; index += 1) {
      const sourcePosition = index * sourceStep
      const leftIndex = Math.floor(sourcePosition)
      const rightIndex = Math.min(leftIndex + 1, samples.length - 1)
      const fraction = sourcePosition - leftIndex
      const sample = Math.max(
        -1,
        Math.min(1, samples[leftIndex] + (samples[rightIndex] - samples[leftIndex]) * fraction)
      )
      output[index] = sample < 0 ? sample * 0x8000 : sample * 0x7fff
    }

    return output
  }

  async function startVoiceControl(interactionMode: VoiceInteractionMode): Promise<void> {
    const requestId = voiceRequestIdRef.current + 1
    const commandId = crypto.randomUUID()
    voiceRequestIdRef.current = requestId
    voiceCommandIdRef.current = commandId
    voiceModeRef.current = interactionMode
    voiceStartPendingRef.current = true
    voiceCaptureActiveRef.current = true
    let setupStage: 'model' | 'microphone' = 'model'
    setVoiceSessionActive(true)
    setVoiceStatus('processing')
    setNotice(
      interactionMode === 'command'
        ? 'Preparing direct voice commands…'
        : 'Requesting microphone access…'
    )

    try {
      setNotice('Loading local speech model…')
      const startResult = await window.jarvis.startVoiceRecognition(interactionMode, commandId)
      if (voiceUnmountedRef.current || requestId !== voiceRequestIdRef.current) {
        void window.jarvis.stopVoiceRecognition()
        return
      }
      if (!startResult.success) {
        voiceStartPendingRef.current = false
        voiceCaptureActiveRef.current = false
        setVoiceSessionActive(false)
        setVoiceStatus('error')
        setNotice(startResult.error.message)
        return
      }

      setupStage = 'microphone'
      microphoneSetupStartedAtRef.current = monotonicNow()
      setNotice('Requesting microphone access…')
      if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined') {
        throw new DOMException('Microphone capture is unsupported.', 'NotSupportedError')
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      })
      if (voiceUnmountedRef.current || requestId !== voiceRequestIdRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      microphoneStreamRef.current = stream
      console.info('[ROOK voice] Microphone access granted.', {
        audioTrackCount: stream.getAudioTracks().length,
        audioTrackStates: stream.getAudioTracks().map((track) => track.readyState)
      })

      const audioContext = new AudioContext()
      audioContextRef.current = audioContext
      const source = audioContext.createMediaStreamSource(stream)
      const processor = audioContext.createScriptProcessor(4096, 1, 1)
      const silenceGain = audioContext.createGain()
      silenceGain.gain.value = 0
      audioSourceRef.current = source
      audioProcessorRef.current = processor
      audioSilenceGainRef.current = silenceGain
      let loggedFirstPcm = false

      processor.onaudioprocess = (event) => {
        if (!voiceCaptureActiveRef.current || requestId !== voiceRequestIdRef.current) {
          return
        }
        const pcmSamples = resampleToPcm16(
          event.inputBuffer.getChannelData(0),
          audioContext.sampleRate
        )
        if (pcmSamples.length === 0) return
        const audio = new ArrayBuffer(pcmSamples.byteLength)
        new Int16Array(audio).set(pcmSamples)
        if (!loggedFirstPcm) {
          loggedFirstPcm = true
          let peakAmplitude = 0
          for (const sample of pcmSamples) {
            peakAmplitude = Math.max(peakAmplitude, Math.abs(sample))
          }
          console.info('[ROOK voice] Captured microphone PCM audio.', {
            sourceSampleRate: audioContext.sampleRate,
            targetSampleRate: 16000,
            sampleCount: pcmSamples.length,
            bytes: audio.byteLength,
            peakAmplitude
          })
        }
        if (!microphoneCaptureEnabledRef.current) return
        capturedAudioBytesRef.current += audio.byteLength
        window.jarvis.sendVoiceAudio(audio)
      }
      source.connect(processor)
      processor.connect(silenceGain)
      silenceGain.connect(audioContext.destination)
      await audioContext.resume()

      if (voiceUnmountedRef.current || requestId !== voiceRequestIdRef.current) {
        releaseMicrophoneCapture()
        void window.jarvis.stopVoiceRecognition()
        return
      }

      voiceStartPendingRef.current = false
      microphoneCaptureEnabledRef.current = true
      logRendererPerformance(
        'microphone.setup',
        monotonicNow() - (microphoneSetupStartedAtRef.current ?? monotonicNow()),
        commandId
      )
      microphoneSetupStartedAtRef.current = null
      capturedAudioBytesRef.current = 0
      audioCaptureStartedAtRef.current = monotonicNow()
      setNotice('Waiting for microphone audio…')
    } catch (error) {
      if (requestId !== voiceRequestIdRef.current || voiceUnmountedRef.current) return
      releaseMicrophoneCapture()
      voiceStartPendingRef.current = false
      voiceCaptureActiveRef.current = false
      setVoiceSessionActive(false)
      setVoiceStatus('error')
      if (microphoneSetupStartedAtRef.current !== null) {
        logRendererPerformance(
          'microphone.setup',
          monotonicNow() - microphoneSetupStartedAtRef.current,
          commandId,
          { success: false }
        )
        microphoneSetupStartedAtRef.current = null
      }
      void window.jarvis.stopVoiceRecognition().catch((stopError: unknown) => {
        console.error('[ROOK voice] Failed to clean up local voice startup.', stopError)
      })
      if (setupStage === 'microphone') setNotice(getMicrophoneErrorMessage(error))
      else {
        console.error('[ROOK voice] Local model initialization IPC failed.', error)
        setNotice('Unable to initialize the local speech model. Check the main-process log.')
      }
    }
  }

  async function stopVoiceControl(): Promise<void> {
    if (voiceStopPendingRef.current) return
    const wasConnecting = voiceStartPendingRef.current
    voiceStopPendingRef.current = true
    voiceRequestIdRef.current += 1
    voiceStartPendingRef.current = false
    voiceCaptureActiveRef.current = false
    microphoneCaptureEnabledRef.current = false
    const commandId = voiceCommandIdRef.current ?? undefined
    if (audioCaptureStartedAtRef.current !== null) {
      logRendererPerformance(
        'audio.capture',
        monotonicNow() - audioCaptureStartedAtRef.current,
        commandId,
        {
          capturedAudioMs: Math.round((capturedAudioBytesRef.current / 32000) * 10) / 10
        }
      )
      audioCaptureStartedAtRef.current = null
      capturedAudioBytesRef.current = 0
    }
    setVoiceStatus('processing')
    setNotice(wasConnecting ? 'Cancelling voice input…' : 'Processing final audio…')
    releaseMicrophoneCapture()

    try {
      const result = await window.jarvis.stopVoiceRecognition(commandId)
      if (voiceUnmountedRef.current) return
      setVoiceSessionActive(false)
      setEyeState((current) => (current === 'listening' ? 'idle' : current))
      if (wasConnecting) {
        setVoiceStatus('idle')
        setNotice('Voice input cancelled.')
      } else if (result.audioChunkCount === 0) {
        setVoiceStatus('error')
        setNotice('No microphone audio was received. Check microphone access and try again.')
      } else if (!result.transcript) {
        setVoiceStatus('error')
        setNotice('No speech was recognized. Check the microphone input and try again.')
      } else {
        const transcript = result.transcript
        if (voiceModeRef.current === 'command') {
          setNotice('Understanding voice command…')
          try {
            const commandResult = await window.jarvis.runVoiceCommand(transcript, commandId)
            if (voiceUnmountedRef.current) return
            setNotice(commandResult.response)
            speakVoiceResponse(commandResult.response)
          } catch (error) {
            console.error('[ROOK voice] Unable to execute the recognized command.', error)
            const response =
              error instanceof Error
                ? `I couldn't complete that command: ${error.message}`
                : "I couldn't complete that command."
            setNotice(response)
            speakVoiceResponse(response)
          } finally {
            if (!voiceUnmountedRef.current) {
              setVoiceSessionActive(false)
              setVoiceStatus('idle')
              setEyeState((current) => (current === 'listening' ? 'idle' : current))
            }
          }
        } else {
          setInput((current) =>
            current.trim() ? `${current.trimEnd()} ${transcript}` : transcript
          )
          setVoiceStatus('idle')
          setNotice(`Recognized: ${transcript}`)
        }
      }
    } catch (error) {
      console.error('[ROOK voice] Unable to transcribe the local recording.', error)
      setVoiceSessionActive(false)
      setVoiceStatus('error')
      setEyeState((current) => (current === 'listening' ? 'idle' : current))
      setNotice(error instanceof Error ? error.message : 'Local transcription failed. Try again.')
    } finally {
      voiceStopPendingRef.current = false
      if (voiceCommandIdRef.current === commandId) voiceCommandIdRef.current = null
    }
  }

  function speakVoiceResponse(response: string): void {
    const commandId = voiceCommandIdRef.current ?? undefined
    if (typeof window.speechSynthesis === 'undefined') {
      logRendererPerformance('tts', 0, commandId, { available: false })
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(response)
    utterance.lang = 'en-US'
    const startedAt = monotonicNow()
    utterance.onend = () => {
      logRendererPerformance('tts', monotonicNow() - startedAt, commandId)
    }
    utterance.onerror = (event) => {
      logRendererPerformance('tts', monotonicNow() - startedAt, commandId, {
        error: event.error
      })
    }
    window.speechSynthesis.speak(utterance)
  }

  function toggleVoiceControl(interactionMode: VoiceInteractionMode): void {
    if (voiceStopPendingRef.current) return
    if (voiceStartPendingRef.current || voiceCaptureActiveRef.current) {
      void stopVoiceControl()
    } else {
      void startVoiceControl(interactionMode)
    }
  }

  async function runQuickAction(action: QuickActionId, title: string): Promise<void> {
    try {
      await window.jarvis.runQuickAction(action)
      setActivities((current) =>
        [
          {
            id: `${crypto.randomUUID()}-${action}`,
            title,
            detail:
              action === 'downloads' || action === 'file-explorer' ? 'Folder opened' : 'App opened',
            time: getTimeLabel(),
            status: 'completed' as const
          },
          ...current
        ].slice(0, 20)
      )
      setNotice(`${title} opened successfully.`)
    } catch (error) {
      console.error(`Unable to run the ${title} quick action.`, error)
      setNotice(error instanceof Error ? error.message : `Unable to open ${title}.`)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const text = input.trim()
    if (!text) return

    if (mode !== 'chat') previousVisualModeRef.current = mode
    faceTimersRef.current.forEach(window.clearTimeout)
    faceTimersRef.current = []
    const now = Date.now()
    const time = getTimeLabel()
    const additions: ChatMessage[] = [
      { id: `${now}-user`, role: 'user', text, time },
      {
        id: `${now}-assistant`,
        role: 'assistant',
        text: "My AI brain is not connected yet. I'll be ready to help once it is.",
        time
      }
    ]
    let conversationId = activeConversationId
    if (!conversationId) {
      conversationId = crypto.randomUUID()
      setActiveConversationId(conversationId)
    }
    const selectedConversationId = conversationId
    setConversations((current) => {
      const existing = current.find((conversation) => conversation.id === selectedConversationId)
      if (!existing) {
        return [
          {
            id: selectedConversationId,
            title: text.slice(0, 36),
            updatedAt: now,
            messages: additions
          },
          ...current
        ]
      }
      return current.map((conversation) =>
        conversation.id === selectedConversationId
          ? {
              ...conversation,
              title: conversation.messages.length === 0 ? text.slice(0, 36) : conversation.title,
              updatedAt: now,
              messages: [...conversation.messages, ...additions]
            }
          : conversation
      )
    })
    setEyeState('thinking')
    faceTimersRef.current.push(window.setTimeout(() => setEyeState('speaking'), 320))
    faceTimersRef.current.push(window.setTimeout(() => setEyeState('idle'), 1900))
    setInput('')
    setMode('chat')
    setActiveNav('new-chat')
    setSettingsOpen(false)
    setNotice(null)
  }

  const voiceActionLabel = (interactionMode: VoiceInteractionMode): string =>
    voiceSessionActive
      ? voiceStatus === 'listening'
        ? 'Stop voice input'
        : 'Cancel voice input'
      : interactionMode === 'command'
        ? 'Start direct voice commands'
        : 'Start speech-to-text dictation'

  return (
    <div
      className={`app-shell app-shell--${mode}${reduceMotion ? ' app-shell--reduce-motion' : ''}${appearance.backgroundEffects ? '' : ' app-shell--no-effects'}${sidebarCollapsed ? ' app-shell--sidebar-collapsed' : ''}`}
      style={appearanceStyle}
      data-theme={theme}
      data-eye-state={eyeState}
      data-animation-intensity={appearance.animationIntensity}
    >
      <div className="ambient-particles" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      {mode !== 'eye' && (
        <aside className={`sidebar${sidebarCollapsed ? ' sidebar--collapsed' : ''}`}>
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <RookEyes size="sidebar" />
            </div>
            <div className="brand-copy">
              <span className="brand-name">ROOK</span>
              <span className="brand-caption">PERSONAL AI</span>
            </div>
          </div>

          <button
            className="sidebar-collapse"
            type="button"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          >
            <Icon name="chevron" size={16} />
          </button>

          <button
            className={`nav-link home-link${activeNav === 'home' ? ' is-active' : ''}`}
            type="button"
            onClick={() => handleNavigation('home')}
            aria-label="Home"
            aria-current={activeNav === 'home' ? 'page' : undefined}
            title="Home"
          >
            <span className="nav-link__icon">
              <Icon name="home" size={17} />
            </span>
            <span>Home</span>
          </button>

          <button
            className={`nav-link eye-mode-link${activeNav === 'eye' ? ' is-active' : ''}`}
            type="button"
            onClick={() => handleNavigation('eye')}
            aria-label="Eye Mode"
            aria-current={activeNav === 'eye' ? 'page' : undefined}
            title="Eye Mode"
          >
            <span className="nav-link__icon">
              <Icon name="eye" size={17} />
            </span>
            <span>Eye Mode</span>
          </button>

          <button
            className={`new-chat-button${activeNav === 'new-chat' ? ' is-active' : ''}`}
            type="button"
            onClick={startNewChat}
            aria-label="Start a new chat"
          >
            <Icon name="plus" size={17} />
            <span className="new-chat-label">Chat</span>
            <span className="new-chat-shortcut">⌘ K</span>
          </button>

          <nav className="sidebar-nav" aria-label="Main navigation">
            <p className="nav-section-label">Workspace</p>
            {navigationItems.slice(0, 2).map((item) => (
              <button
                className={`nav-link${activeNav === item.id ? ' is-active' : ''}`}
                key={item.id}
                type="button"
                onClick={() => handleNavigation(item.id)}
                aria-label={item.label}
                aria-current={activeNav === item.id ? 'page' : undefined}
                title={item.label}
                aria-expanded={item.id === 'settings' ? settingsOpen : undefined}
              >
                <span className="nav-link__icon">
                  <Icon name={item.icon} size={17} />
                </span>
                <span>{item.label}</span>
              </button>
            ))}

            {conversations.length > 0 && (
              <div className="conversation-history-list" aria-label="Recent conversations">
                <p className="nav-section-label">Recent conversations</p>
                {recentConversations.slice(0, 5).map((conversation) => (
                  <button
                    className={`history-link${activeConversationId === conversation.id && mode === 'chat' ? ' is-active' : ''}`}
                    key={conversation.id}
                    type="button"
                    title={conversation.title}
                    onClick={() => openConversation(conversation.id)}
                  >
                    <Icon name="history" size={14} />
                    <span>{conversation.title}</span>
                  </button>
                ))}
              </div>
            )}

            <p className="nav-section-label nav-section-label--spaced">Personalize</p>
            {navigationItems.slice(2).map((item) => (
              <button
                className={`nav-link${activeNav === item.id ? ' is-active' : ''}`}
                key={item.id}
                type="button"
                onClick={() => handleNavigation(item.id)}
                aria-label={item.label}
                aria-current={activeNav === item.id ? 'page' : undefined}
                title={item.label}
                aria-expanded={item.id === 'settings' ? settingsOpen : undefined}
              >
                <span className="nav-link__icon">
                  <Icon name={item.icon} size={17} />
                </span>
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="sidebar-footer">
            <div className="sidebar-footer__divider" />
            <div className="runtime-card">
              <div className="runtime-card__mark">
                <Icon name="sparkles" size={16} />
              </div>
              <div className="runtime-card__copy">
                <span className="runtime-card__title">ROOK CORE</span>
                <span className="runtime-card__subtitle">Private desktop session</span>
              </div>
              <span className="runtime-card__dot" aria-label="Online" />
            </div>
            <div className="profile-card">
              <span className="profile-card__avatar" aria-hidden="true">
                A
              </span>
              <span className="profile-card__copy">
                <strong>ARNAV</strong>
                <small>Personal workspace</small>
              </span>
              <Icon name="user" size={15} />
            </div>
            <p className="sidebar-footnote">YOUR SPACE. YOUR ASSISTANT.</p>
          </div>
        </aside>
      )}

      <main className="main-panel">
        {mode !== 'eye' && (
          <header className="topbar">
            <div className="topbar__context">
              <span className="topbar__eyebrow">ROOK</span>
              <span className="topbar__slash">/</span>
              <span className="topbar__page">
                {mode === 'dashboard'
                  ? 'DVM / Command Center'
                  : (activeConversation?.title ?? 'New Chat')}
              </span>
            </div>
            <div className={`ready-indicator${eyeState === 'idle' ? '' : ' is-working'}`}>
              <span className="ready-indicator__dot" />
              <span>
                {eyeState === 'thinking'
                  ? 'ROOK is thinking'
                  : eyeState === 'speaking'
                    ? 'ROOK is responding'
                    : eyeState === 'listening'
                      ? 'ROOK is listening'
                      : eyeState === 'executing'
                        ? 'Executing command'
                        : eyeState === 'offline'
                          ? 'ROOK is offline'
                          : 'ROOK is ready'}
              </span>
            </div>
          </header>
        )}

        {settingsOpen && (
          <section className="settings-panel" aria-labelledby="settings-title">
            <div className="settings-panel__header">
              <div>
                <p className="settings-panel__eyebrow">PREFERENCES</p>
                <h2 id="settings-title">Personalization Studio</h2>
              </div>
              <button
                className="settings-panel__close"
                type="button"
                aria-label="Close settings"
                onClick={() => setSettingsOpen(false)}
              >
                ×
              </button>
            </div>

            <label className="settings-field" htmlFor="jarvis-theme">
              <span className="settings-field__copy">
                <span className="settings-field__title">Dashboard theme</span>
                <span className="settings-field__hint">
                  Surface palette, independent from eye color
                </span>
              </span>
              <select
                id="jarvis-theme"
                value={theme}
                onChange={(event) => {
                  const value = event.currentTarget.value
                  setAppearance((current) => ({
                    ...current,
                    theme: isThemeId(value) ? value : defaultAppearance.theme
                  }))
                }}
              >
                {themeOptions.map((option) => (
                  <option value={option.id} key={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="settings-panel__divider" />

            <section className="appearance-section" aria-labelledby="eye-color-title">
              <div className="settings-field__copy">
                <h3 id="eye-color-title" className="settings-field__title">
                  Eye color
                </h3>
                <span className="settings-field__hint">
                  Choose a signature color or create your own
                </span>
              </div>
              <div className="eye-preset-grid" role="group" aria-label="Eye color presets">
                {eyeColorPresets.map((preset) => (
                  <button
                    className={`eye-preset${appearance.eyeColor === preset.value ? ' is-selected' : ''}`}
                    type="button"
                    key={preset.value}
                    aria-label={preset.label}
                    aria-pressed={appearance.eyeColor === preset.value}
                    onClick={() =>
                      setAppearance((current) => ({ ...current, eyeColor: preset.value }))
                    }
                  >
                    <span
                      className="eye-preset__swatch"
                      style={{
                        backgroundColor: preset.value,
                        boxShadow: `0 0 8px ${preset.value}`
                      }}
                      aria-hidden="true"
                    />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
              <label className="color-picker-row" htmlFor="jarvis-eye-color">
                <span className="settings-field__title">Custom eye color</span>
                <input
                  id="jarvis-eye-color"
                  type="color"
                  value={appearance.eyeColor}
                  onChange={(event) => {
                    const value = event.currentTarget.value
                    setAppearance((current) => ({
                      ...current,
                      eyeColor: value
                    }))
                  }}
                />
              </label>
            </section>

            <div className="settings-panel__divider" />

            <label className="color-picker-row" htmlFor="jarvis-accent-color">
              <span className="settings-field__copy">
                <span className="settings-field__title">Dashboard accent</span>
                <span className="settings-field__hint">Buttons, borders, and highlights</span>
              </span>
              <input
                id="jarvis-accent-color"
                type="color"
                value={appearance.accentColor}
                onChange={(event) => {
                  const value = event.currentTarget.value
                  setAppearance((current) => ({
                    ...current,
                    accentColor: value
                  }))
                }}
              />
            </label>

            <div className="settings-panel__divider" />

            <label className="color-picker-row" htmlFor="jarvis-background-color">
              <span className="settings-field__copy">
                <span className="settings-field__title">Background color</span>
                <span className="settings-field__hint">
                  Custom base tone for the command center
                </span>
              </span>
              <input
                id="jarvis-background-color"
                type="color"
                value={appearance.backgroundColor ?? getThemeBackground(theme)}
                onChange={(event) => {
                  const value = event.currentTarget.value
                  setAppearance((current) => ({ ...current, backgroundColor: value }))
                }}
              />
            </label>

            <div className="settings-panel__divider" />

            <label className="intensity-control" htmlFor="jarvis-glow-intensity">
              <span className="intensity-control__header">
                <span className="settings-field__copy">
                  <span className="settings-field__title">Eye glow intensity</span>
                  <span className="settings-field__hint">Adjust the outer eye bloom</span>
                </span>
                <output htmlFor="jarvis-glow-intensity">{appearance.glowIntensity}%</output>
              </span>
              <input
                id="jarvis-glow-intensity"
                type="range"
                min="0"
                max="100"
                value={appearance.glowIntensity}
                onChange={(event) => {
                  const value = Number(event.currentTarget.value)
                  setAppearance((current) => ({
                    ...current,
                    glowIntensity: value
                  }))
                }}
              />
            </label>

            <label className="intensity-control" htmlFor="jarvis-animation-intensity">
              <span className="intensity-control__header">
                <span className="settings-field__copy">
                  <span className="settings-field__title">Eye animation intensity</span>
                  <span className="settings-field__hint">Set to 0% to pause face animation</span>
                </span>
                <output htmlFor="jarvis-animation-intensity">
                  {appearance.animationIntensity}%
                </output>
              </span>
              <input
                id="jarvis-animation-intensity"
                type="range"
                min="0"
                max="100"
                value={appearance.animationIntensity}
                onChange={(event) => {
                  const value = Number(event.currentTarget.value)
                  setAppearance((current) => ({
                    ...current,
                    animationIntensity: value
                  }))
                }}
              />
            </label>

            <label className="intensity-control" htmlFor="jarvis-interface-transparency">
              <span className="intensity-control__header">
                <span className="settings-field__copy">
                  <span className="settings-field__title">Interface transparency</span>
                  <span className="settings-field__hint">
                    Let the ambient background show through
                  </span>
                </span>
                <output htmlFor="jarvis-interface-transparency">
                  {appearance.interfaceTransparency}%
                </output>
              </span>
              <input
                id="jarvis-interface-transparency"
                type="range"
                min="0"
                max="100"
                value={appearance.interfaceTransparency}
                onChange={(event) => {
                  const value = Number(event.currentTarget.value)
                  setAppearance((current) => ({ ...current, interfaceTransparency: value }))
                }}
              />
            </label>

            <div className="settings-panel__divider" />

            <div className="settings-motion">
              <span className="settings-field__copy">
                <span className="settings-field__title">Background effects</span>
                <span className="settings-field__hint">Atmospheric light and subtle particles</span>
              </span>
              <button
                className={`motion-switch${appearance.backgroundEffects ? ' is-on' : ''}`}
                type="button"
                role="switch"
                aria-checked={appearance.backgroundEffects}
                aria-label="Background effects"
                onClick={() =>
                  setAppearance((current) => ({
                    ...current,
                    backgroundEffects: !current.backgroundEffects
                  }))
                }
              >
                <span />
              </button>
            </div>

            <div className="settings-motion">
              <span className="settings-field__copy">
                <span className="settings-field__title">Reduce animations</span>
                <span className="settings-field__hint">Also respects system motion preference</span>
              </span>
              <button
                className={`motion-switch${reduceMotion ? ' is-on' : ''}`}
                type="button"
                role="switch"
                aria-checked={reduceMotion}
                aria-label="Reduce animations"
                onClick={() => setReduceMotion((current) => !current)}
              >
                <span />
              </button>
            </div>

            <button className="appearance-reset" type="button" onClick={resetAppearance}>
              Reset to defaults
            </button>

            <p className="settings-panel__note">
              Eye color and dashboard theme are saved on this device.
            </p>
          </section>
        )}

        {mode === 'eye' ? (
          <section className="eye-mode-screen" aria-label="ROOK Eye Mode">
            <header className="eye-mode__header">
              <button
                className="eye-mode__icon-button"
                type="button"
                aria-label="Settings"
                title="Settings"
                onClick={() => handleNavigation('settings')}
              >
                <Icon name="settings" size={17} />
              </button>
              <button
                className="eye-mode__switch"
                type="button"
                onClick={() => handleNavigation('home')}
              >
                DVM MODE
                <Icon name="chevron" size={15} />
              </button>
            </header>

            <div className="eye-mode__presence">
              <RookEyes size="eye-mode" state={eyeState} />
              <h1>ROOK</h1>
              <p className="eye-mode__tagline">YOUR SYSTEM. YOUR COMMAND.</p>
              <p className="eye-mode__status" role="status" aria-live="polite">
                <span />
                {voiceStatus === 'idle' ? getEyeStatusLabel(eyeState) : voiceStatus.toUpperCase()}
              </p>
            </div>

            <footer className="eye-mode__controls">
              <button
                className="eye-mode__voice"
                type="button"
                title={voiceActionLabel('command')}
                aria-label={voiceActionLabel('command')}
                aria-pressed={voiceStatus === 'listening'}
                onClick={() => toggleVoiceControl('command')}
              >
                <Icon name="mic" size={17} />
                <span>{voiceStatus === 'idle' ? 'VOICE CONTROL' : voiceStatus.toUpperCase()}</span>
              </button>
              <button className="eye-mode__chat" type="button" onClick={startNewChat}>
                <Icon name="sparkles" size={15} />
                <span>CHAT</span>
              </button>
            </footer>
          </section>
        ) : mode === 'dashboard' ? (
          <section className="home-viewport" aria-label="ROOK DVM dashboard">
            <div className="dashboard-layout">
              <button
                className="mobile-panels-toggle"
                type="button"
                aria-expanded={mobilePanelsOpen}
                onClick={() => setMobilePanelsOpen((open) => !open)}
              >
                <Icon name="tasks" size={15} />
                <span>{mobilePanelsOpen ? 'Hide system panels' : 'Show system panels'}</span>
              </button>

              <div className={`hud-panels${mobilePanelsOpen ? ' is-open' : ''}`}>
                <aside className="hud-side hud-side--left" aria-label="System panels">
                  <section className="hud-card system-status-card">
                    <div className="hud-card__heading">
                      <span className="hud-card__marker" />
                      <h2>System Status</h2>
                      <span className="hud-card__tag">LIVE</span>
                    </div>
                    <div className="system-metric">
                      <div className="system-metric__label">
                        <span>CPU</span>
                        <strong>
                          {systemSnapshot?.cpuUsagePercent === null ||
                          systemSnapshot?.cpuUsagePercent === undefined
                            ? systemSnapshot
                              ? 'Unavailable'
                              : '—'
                            : `${systemSnapshot.cpuUsagePercent}%`}
                        </strong>
                      </div>
                      <div className="system-meter">
                        <span
                          style={{
                            width: `${systemSnapshot?.cpuUsagePercent ?? 0}%`
                          }}
                        />
                      </div>
                    </div>
                    <div className="system-metric">
                      <div className="system-metric__label">
                        <span>MEMORY</span>
                        <strong>
                          {systemSnapshot
                            ? `${formatBytes(systemSnapshot.memoryUsedBytes)} / ${formatBytes(systemSnapshot.memoryTotalBytes)}`
                            : '—'}
                        </strong>
                      </div>
                      <div className="system-meter">
                        <span
                          style={{
                            width: `${systemSnapshot?.memoryUsagePercent ?? 0}%`
                          }}
                        />
                      </div>
                    </div>
                    <div className="telemetry-list">
                      <div className="telemetry-row">
                        <span>BATTERY</span>
                        <span className="telemetry-row__value">
                          {batteryPercent === null
                            ? 'Unavailable'
                            : `${batteryPercent}% · ${batteryCharging === null ? 'Status unavailable' : batteryCharging ? 'Charging' : 'On battery'}`}
                        </span>
                      </div>
                      <div className="telemetry-row">
                        <span>NETWORK</span>
                        <span
                          className={`telemetry-row__value${systemSnapshot?.networkConnected ? ' is-online' : ''}`}
                        >
                          {systemSnapshot
                            ? systemSnapshot.networkConnected
                              ? 'Connected'
                              : 'Offline'
                            : '—'}
                        </span>
                      </div>
                      <div className="telemetry-row">
                        <span>UPTIME</span>
                        <span className="telemetry-row__value">
                          {systemSnapshot ? formatUptime(systemSnapshot.uptimeSeconds) : '—'}
                        </span>
                      </div>
                    </div>
                    {systemInfoUnavailable && (
                      <p className="system-status-error">Live system information is unavailable.</p>
                    )}
                  </section>

                  <section className="hud-card quick-actions-card">
                    <div className="hud-card__heading">
                      <span className="hud-card__marker" />
                      <h2>Quick Actions</h2>
                    </div>
                    <div className="quick-actions">
                      {(
                        [
                          { id: 'whatsapp', title: 'WhatsApp', icon: 'whatsapp' },
                          { id: 'chrome', title: 'Chrome', icon: 'chrome' },
                          { id: 'youtube', title: 'YouTube', icon: 'youtube' },
                          { id: 'file-explorer', title: 'File Explorer', icon: 'folder' },
                          { id: 'downloads', title: 'Downloads', icon: 'download' },
                          { id: 'settings', title: 'Settings', icon: 'settings' }
                        ] as const
                      ).map((action) => (
                        <button
                          className="quick-action"
                          key={action.id}
                          type="button"
                          onClick={() =>
                            action.id === 'settings'
                              ? handleNavigation('settings')
                              : void runQuickAction(action.id, action.title)
                          }
                        >
                          <span className="quick-action__glyph">
                            <Icon name={action.icon} size={15} />
                          </span>
                          <span>{action.title}</span>
                          <span className="quick-action__arrow">
                            <Icon name="chevron" size={13} />
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                </aside>

                <aside className="hud-side hud-side--right" aria-label="Activity panels">
                  <section className="hud-card activity-card">
                    <div className="hud-card__heading">
                      <span className="hud-card__marker" />
                      <h2>Activity Log</h2>
                      <span className="hud-card__tag">RECENT</span>
                    </div>
                    {activities.length === 0 ? (
                      <div className="panel-empty-state">
                        <span className="panel-empty-state__line" />
                        <p>No activity yet. Completed desktop actions will appear here.</p>
                      </div>
                    ) : (
                      <div className="activity-list">
                        {activities.slice(0, 5).map((activity) => (
                          <div className="activity-item" key={activity.id}>
                            <span className="activity-item__status" />
                            <div>
                              <strong>{activity.title}</strong>
                              <span>{activity.detail}</span>
                            </div>
                            <time>{activity.time}</time>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="hud-card task-card">
                    <div className="hud-card__heading">
                      <span className="hud-card__marker" />
                      <h2>Current Activity</h2>
                    </div>
                    {eyeState !== 'idle' ? (
                      <div className="task-operation">
                        <div className="task-operation__status">
                          <span className="task-empty-state__icon">
                            <Icon name="tasks" size={15} />
                          </span>
                          <span>In progress</span>
                          <strong>{getEyeStatusLabel(eyeState)}</strong>
                        </div>
                        <p>
                          {eyeState === 'listening'
                            ? 'Listening for your command'
                            : eyeState === 'thinking'
                              ? 'Preparing a response'
                              : eyeState === 'speaking'
                                ? 'Responding to your message'
                                : eyeState === 'executing'
                                  ? 'Running a desktop action'
                                  : 'Assistant is unavailable'}
                        </p>
                      </div>
                    ) : (
                      <div className="task-operation">
                        {activities[0] ? (
                          <>
                            <div className="task-operation__status">
                              <span className="task-empty-state__icon">
                                <Icon name="tasks" size={15} />
                              </span>
                              <span>Last operation</span>
                              <strong>COMPLETE</strong>
                            </div>
                            <p>{activities[0].title}</p>
                            <div className="system-meter system-meter--complete">
                              <span />
                            </div>
                          </>
                        ) : (
                          <div className="task-empty-state">
                            <span className="task-empty-state__icon">—</span>
                            <div>
                              <strong>Standing by</strong>
                              <span>No command in progress</span>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                </aside>
              </div>

              <section className="assistant-stage" aria-label="ROOK assistant">
                <div className="assistant-stage__time">
                  <time>
                    {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </time>
                  <span>
                    {clock.toLocaleDateString([], {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </span>
                </div>
                <div
                  className="face-stage"
                  role="img"
                  aria-label="Two independent, sharp glowing robotic eyes"
                >
                  <div className="face-stage__glow" />
                  <RookEyes size="welcome" state={eyeState} />
                </div>

                <div className="welcome-copy">
                  <p className="welcome-eyebrow">
                    <span />
                    ROOK // PERSONAL AI
                  </p>
                  <h1>
                    {getGreeting(clock)}, ARNAV<span>.</span>
                  </h1>
                  <p className="welcome-subtitle">YOUR SYSTEM. YOUR COMMAND.</p>
                </div>

                <div className="welcome-status">
                  <span className="welcome-status__icon" />
                  <span>{eyeState === 'idle' ? 'SYSTEM ONLINE' : `SYSTEM ${eyeState}`}</span>
                  <span className="welcome-status__separator" />
                  <span className="welcome-status__muted">READY</span>
                </div>
                <button
                  className={`voice-activation${voiceStatus === 'listening' ? ' is-listening' : voiceStatus === 'processing' ? ' is-processing' : voiceStatus === 'error' ? ' is-error' : ''}`}
                  type="button"
                  title={voiceActionLabel('command')}
                  aria-label={voiceActionLabel('command')}
                  aria-pressed={voiceStatus === 'listening'}
                  onClick={() => toggleVoiceControl('command')}
                >
                  <Icon name="mic" size={15} />
                  <span>
                    {voiceStatus === 'idle' ? 'VOICE CONTROL' : voiceStatus.toUpperCase()}
                  </span>
                  <span className="voice-activation__availability">
                    {voiceStatus === 'listening'
                      ? 'TAP TO STOP'
                      : voiceStatus === 'processing'
                        ? 'TAP TO CANCEL'
                        : voiceStatus === 'error'
                          ? 'TAP TO RETRY'
                          : 'DIRECT COMMANDS'}
                  </span>
                </button>
                <div className="assistant-shortcuts" aria-label="Quick launch shortcuts">
                  {(
                    [
                      { id: 'whatsapp', title: 'WhatsApp', icon: 'whatsapp' },
                      { id: 'chrome', title: 'Chrome', icon: 'chrome' },
                      { id: 'youtube', title: 'YouTube', icon: 'youtube' },
                      { id: 'downloads', title: 'Downloads', icon: 'download' }
                    ] as const
                  ).map((action) => (
                    <button
                      type="button"
                      key={action.id}
                      title={`Open ${action.title}`}
                      onClick={() => void runQuickAction(action.id, action.title)}
                    >
                      <Icon name={action.icon} size={14} />
                      <span>{action.title}</span>
                    </button>
                  ))}
                </div>
                <p className="assistant-stage__message">
                  An intelligent presence. Standing by for your command.
                </p>
              </section>

              <div className="dashboard-bottom-note">
                <span className="dashboard-bottom-note__line" />
                LOCAL SESSION <span>·</span> PRIVATE BY DESIGN
              </div>
            </div>
          </section>
        ) : (
          <section className="chat-viewport" aria-label="ROOK conversation">
            <div className="chat-content">
              <div className="conversation-content__heading">
                <span>{activeConversation?.title ?? 'NEW CONVERSATION'}</span>
                <span>
                  {messages.length} {messages.length === 1 ? 'MESSAGE' : 'MESSAGES'}
                </span>
              </div>
              {messages.length === 0 ? (
                <div className="chat-empty-state">
                  <div className="chat-empty-state__face">
                    <RookEyes size="message" />
                  </div>
                  <h1>ROOK is ready.</h1>
                  <p>Your private conversation starts here.</p>
                  <span>AI core is not connected yet</span>
                </div>
              ) : (
                <div
                  className="message-list"
                  role="log"
                  aria-live="polite"
                  aria-relevant="additions"
                >
                  {messages.map((message) => (
                    <article
                      className={`message-row message-row--${message.role}`}
                      key={message.id}
                    >
                      {message.role === 'assistant' && (
                        <div className="message-avatar" aria-hidden="true">
                          <RookEyes size="message" state={eyeState} />
                        </div>
                      )}
                      <div className="message-body">
                        <div className="message-meta">
                          <span>{message.role === 'assistant' ? 'ROOK' : 'YOU'}</span>
                          <time>{message.time}</time>
                        </div>
                        <p className={`message-bubble message-bubble--${message.role}`}>
                          {message.text}
                        </p>
                      </div>
                      {message.role === 'user' && <div className="user-avatar">Y</div>}
                    </article>
                  ))}
                  <div ref={messageEndRef} />
                </div>
              )}
            </div>
          </section>
        )}

        {mode !== 'eye' && (
          <footer className="composer-area">
            <form className="composer-form" onSubmit={handleSubmit}>
              <div className="composer">
                <span className="composer__spark" aria-hidden="true">
                  <Icon name="sparkles" size={17} />
                </span>
                <input
                  autoComplete="off"
                  aria-label="Message ROOK"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onFocus={handleComposerFocus}
                  placeholder="Enter a command for ROOK..."
                />
                <button
                  className="voice-button"
                  type="button"
                  title={voiceActionLabel('dictation')}
                  aria-label={voiceActionLabel('dictation')}
                  aria-pressed={voiceStatus === 'listening'}
                  onClick={() => toggleVoiceControl('dictation')}
                >
                  <Icon name="mic" size={18} />
                  <span className="voice-button__label">
                    {voiceStatus === 'listening'
                      ? 'Stop'
                      : voiceStatus === 'processing'
                        ? 'Wait'
                        : voiceStatus === 'error'
                          ? 'Retry'
                          : 'Voice'}
                  </span>
                </button>
                <button
                  className="send-button"
                  type="submit"
                  aria-label="Send message"
                  disabled={!input.trim()}
                >
                  <Icon name="send" size={17} />
                </button>
              </div>
            </form>
            <div className="composer-caption">
              <span>
                Press <kbd>Enter</kbd> to send
              </span>
              <span className="composer-caption__dot" />
              <span>
                {voiceStatus === 'idle'
                  ? 'Review recognized text before sending'
                  : voiceStatus.toUpperCase()}
              </span>
            </div>
          </footer>
        )}

        {notice && (
          <div className="notice-toast" role="status">
            <span className="notice-toast__dot" />
            {notice}
          </div>
        )}
      </main>
    </div>
  )
}

export default App
