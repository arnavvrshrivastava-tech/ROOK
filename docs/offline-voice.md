# Offline voice input

ROOK uses the native `@fugood/whisper.node` binding to run whisper.cpp locally.
Both voice modes are push-to-talk and use the same local whisper.cpp capture
pipeline. Audio is captured only while a voice control is active. The renderer
converts microphone audio to mono 16 kHz PCM16; the main process wraps it as WAV
and transcribes it locally. The model context is initialized on first use and
reused until ROOK exits. Direct app commands use English decoding with a short
output limit; dictation retains automatic language detection and its existing
unlimited transcript behavior.

## Dictation and direct commands

- The microphone beside the chat input is dictation. Its transcript is inserted
  into the existing editable input and is never executed automatically; review
  and send it as a normal typed message.
- The Eye Mode voice control and the chat voice-activation control are direct
  commands. Their transcripts go to the main-process intent handler instead of
  the chat input. App launching is supported; other intents receive an
  unsupported-command response. The optional “Hey ROOK” prefix is not a
  background wake word: start a direct-command recording with the voice control.
- ROOK discovers `.lnk` shortcuts in the current-user and all-users Start Menu
  folders and reads Windows' registered Start Apps list when a command is
  first processed, then caches the registry for the app session. A not-found
  lookup refreshes it once in case the installed app list has changed. It opens only a
  discovered shortcut or a validated registered app ID; recognized speech is
  never used as a path or shell command. Names and aliases are matched against
  the discovered registry.
- Direct-command feedback is displayed and sent to the built-in Web Speech
  synthesis API. Speech synthesis depends on voices available in Windows and
  Electron; no speech or cloud service is installed or required.
- Performance timings are written to the main-process and renderer consoles
  with the `[ROOK performance]` prefix and a per-recording command ID. They
  include microphone setup/capture, model initialization, transcription,
  intent recognition, application discovery/launch, and TTS completion.

Run the local intent and application-registry tests with:

```powershell
npm run test:voice-intents
npm run test:windows-applications
```

## Model

Download the multilingual base model once:

```powershell
npm run voice:download-model
```

The model is stored at `resources\models\ggml-base.bin` and is ignored by Git.
Packaged builds copy it to the application resources directory. The base model
supports language auto-detection, including English and Hindi. It uses more
memory than the tiny model but is the selected accuracy/size trade-off for this
machine; transcription runs on the CPU.

## Verify the WAV encoder

```powershell
npm run test:voice-audio
```

This makes a temporary WAV, verifies its RIFF/WAVE PCM16 header and data length,
then removes it. It does not test a microphone.

## Verify offline transcription

Place a short speech recording at `resources\voice-test\jfk.wav`. It must be a
valid WAV that whisper.cpp can read; mono 16 kHz PCM16 is recommended. Then run:

```powershell
New-Item -ItemType Directory -Force resources\voice-test | Out-Null
Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/ggml-org/whisper.cpp/master/samples/jfk.wav' -OutFile resources\voice-test\jfk.wav
npm run test:voice-offline
npm run test:voice-electron
```

The first test runs the local model under Node; the Electron test verifies that
the native binding also loads and transcribes in Electron's main process. Both
print the transcript. The sample is from the whisper.cpp upstream test fixture.
The test runs require the model and sample download above, but transcription
itself makes no network requests. Both local directories are ignored by Git.

## Test ROOK's microphone and interface

1. Run `npm run dev` and allow Windows/Electron microphone access if prompted.
2. In chat, click the microphone beside the input and say “Open Chrome.” Stop
   recording. Verify the transcript appears in the input, edit it, and confirm
   no app launches until you press Send.
3. Use the Eye Mode voice control, say “Open Chrome,” then stop recording.
   Verify Chrome launches and ROOK speaks the result without using Send.
4. Repeat with an unavailable app and an unsupported command. ROOK should
   report the result honestly. Silence or an unavailable device should report
   an error rather than a fabricated transcript.

This manual test requires a working microphone and cannot be verified by the
WAV encoder test. The application stores captured audio only in memory during
recording, writes a temporary WAV for transcription, and removes that temporary
directory afterward.
