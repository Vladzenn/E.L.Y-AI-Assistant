# E.L.Y

A Windows x64 companion for Codex. The portable executable embeds React and TypeScript in a .NET 10 WinForms host using Microsoft Edge WebView2. The desktop host launches the official Codex app-server over private standard input and output. No separate API key, web server, or changes to the installed Codex application are required.

## Run

1. Install the Microsoft Edge WebView2 Runtime and the official Codex CLI with `npm install -g @openai/codex@latest`. This build was tested with codex-cli 0.177.3 and ChatGPT Plus.
2. Use `codex login status`. If necessary, run `codex login` and sign in with ChatGPT. E.L.Y accepts the ChatGPT account type only. The CLI must be able to find its usual Codex home.
3. Run `portable\E.L.Y.exe`. The .NET runtime is bundled. If Codex cannot be found on PATH or in the standard npm Windows installation, set the user environment variable `ELY_CODEX` to the absolute path of the official `codex.exe`, then restart.
4. Choose a project folder or resume a native thread. Pick a model, reasoning effort and speed from the composer. Use the paperclip to attach local images or reference local files.

E.L.Y uses the account's model catalog and selects its default on first launch. This avoids a configured model that the current plan may reject. Regular Codex usage limits apply. Fast service tiers can have different usage costs. The avatar, speech, and filtering do not call a model.

## Push-to-talk

Select a project or open a chat. Hold **Ctrl + Alt + Space** from any app, wait for **Listening**, and speak. Release the shortcut to finish transcription and automatically send the recognized command to the active chat. You can also hold the microphone beside Send. Press Esc or click Cancel to discard a command. A command can run tools under the existing Codex permissions, so check the selected project before speaking.

E.L.Y leaves typed drafts and attachments in place. Empty, cancelled, rejected and timed-out commands are discarded. Push-to-talk is disabled while a request or task is pending. The two-minute limit cancels long recordings.

Under **Settings → Voice**, edit the shortcut or select **Dictate · Edit before sending** for the Windows voice typing overlay. In edit mode, press and release the shortcut, then speak, stop in the Windows overlay and review the draft before sending. Disable releases the shortcut and leaves the microphone button available.

[Windows speech recognition](https://learn.microsoft.com/en-us/windows/uwp/ui-input/enable-continuous-dictation) requires microphone access, a supported speech language and online speech recognition enabled in Windows. Microsoft processes speech online. E.L.Y saves no audio recordings. A sent transcript becomes part of Codex history. You can use [Windows voice typing](https://support.microsoft.com/en-us/windows/use-voice-typing-to-talk-instead-of-type-on-your-pc-fec94565-c4bd-329d-e59a-af033fa5689f) directly with Win + H in a focused message field.

E.L.Y adds her conversational name to the existing developer instructions for new and resumed threads. Voice selection controls local speech playback. Preview lets you hear the selected voice.

## Controls

- Ctrl B toggles projects and threads. The sidebar lists saved Codex projects and global Recents. It uses explicit project membership first, then folder matching for unassigned chats. Select a project to start a chat or select a conversation to resume it. The usage footer shows remaining capacity. Click it to see reset times. The warning icon opens configuration notices under Settings → Codex. Hover over a sidebar conversation to rename or archive it. Ctrl O opens a folder and Ctrl N starts a new conversation.
- Ctrl L focuses the composer. Enter sends, Shift Enter inserts a line break, and Ctrl Enter always sends. Change Enter behavior under Projects & keys.
- Ctrl comma opens settings. F11 toggles fullscreen. Drag the separator to resize panels. The layout switches at a square aspect ratio. Very narrow windows use a stacked layout for usable controls.
- Dialogue arrows browse completed messages. Replay, pause, skip and stop affect playback only. The square in the composer interrupts Codex.
- Voice settings list locally available Windows SAPI voices. Select Piper to supply a trusted local piper.exe, an ONNX voice and its adjacent .onnx.json configuration. Use a Piper CLI compatible with --model, --output_file and --length_scale. Windows pitch depends on voice support.
- The Codex tab shows returned usage windows and reset times and offers manual compaction. Sandbox and approval overrides apply when starting or reopening a thread. By default Codex controls both, including project trust, instructions, skills and MCP configuration.

## Local data

Window placement and WebView2 local storage live under `%LOCALAPPDATA%\ELY`. Codex owns the conversation store, authentication and context. E.L.Y never reads the authentication file. The app opts out of raw reasoning deltas. Public summaries stay in the technical log. Windows speech is synthesized in memory. Piper creates a temporary WAV file that is removed after synthesis. Closing the window keeps E.L.Y and its Codex process running in the Windows notification area. Click the tray icon or launch E.L.Y again to restore it. Right-click the icon and choose Quit E.L.Y to stop the app and its server. Finish or interrupt active work before quitting. The --background launch switch starts E.L.Y in the tray. Windows sign-in startup is unchanged.

## Build and test

Use Windows 10 version 2004 or later (x64), PowerShell 7, Node.js 24 with npm, .NET SDK 10, Edge and WebView2. Run from the source directory.

```powershell
npm ci
npm run package
npm test
node tests/layout.mjs
.\tests\dictation.ps1
.\tests\portable.ps1
```

The dictation test checks native shortcut registration, conflict handling, and composer focus in an isolated debug window. It also checks dictation grammar compilation without opening the microphone. Release-to-send is tested with simulated transcripts. Live audio quality depends on your microphone and the Windows service. The portable test launches and closes a test instance and checks its native connected title. Layout tests run against simulated protocol messages in headless Edge. The five target sizes are 1920×1080, 2560×1440, 3440×1440, 1080×1920 and 1440×2560. Additional small windows and a 1,000-entry activity stream are covered.

Two optional integration tests use live subscription turns. `node probe.mjs` checks a temporary read-only stream. `.\tests\verify.ps1` builds an isolated debug profile, synthesizes installed voices, tests playback at zero volume, closes to the tray during a live task, requests a harmless approval, declines any resulting request and archives its own test thread after resuming it. Run `npm run package` after debug testing to regenerate production assets.

## Limits

- Unsigned Windows x64 build. WebView2 and Codex are external prerequisites. Protocol behavior can change between Codex versions.
- One foreground turn at a time. Session restoration includes items persisted and returned by Codex. Transient approval prompts and some streamed output may be unavailable after reopening. Large histories use a virtual list. Single very large entries still take memory.
- Images use localImage on supporting models. Other files are passed by local path for Codex tools to read under existing permissions. E.L.Y does not upload arbitrary binary files. External Markdown links can be copied. Remote images are suppressed.
- Standard command, file and permission approvals and structured questions are supported. MCP form responses use JSON. URL-mode MCP prompts can be declined. Unsupported client-specific tools and authentication callbacks return errors.
- Local filtering is heuristic. Unmarked prose containing technical syntax may be misclassified. Auto-speech waits for complete assistant items. No neural voices are bundled. Windows voices were verified on the development machine. Piper was unavailable for live testing.
- Tests covered local interaction, real streaming, a declined command approval, voice synthesis and thread persistence. Fullscreen across multiple physical monitors, every MCP integration, paid speed tiers, active interruption, large-scale compaction and unattended multi-day stability were not independently verified.
