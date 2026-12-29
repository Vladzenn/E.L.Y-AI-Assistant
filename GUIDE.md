# E.L.Y

A Windows x64 companion for Codex. The portable executable embeds React and TypeScript in a .NET 10 WinForms host using Microsoft Edge WebView2. The desktop host launches the official Codex app-server over private standard input and output. No separate API key, web server, or changes to the installed Codex application are required.

## Workplace 3.0

Use the four tabs at the top. Codex has its own dialogue mute. The global switch remains under Settings > Voice > Playback. Chat contains Local and Messenger. Hover at the top left and click the globe to open your Windows default browser.

In Workplace, select Connect Spotify at the lower right, sign in with Spotify and choose a playlist. Minimize to keep listening. The meter displays Windows output levels for all apps. Close the player with its power button to release its browser view.

 Connection status refers to the Codex app-server. Workplace providers have their own state. The panel icons beside New chat and the conversation title toggle the sidebar and transcript. Use the transcript header to preview CSV or ZIP files or fork a chat. The sidebar includes Plugins, Skills, Code Review and Space. Click local image links or direct HTTPS image links to open the viewer. Ctrl+Shift+B toggles both Codex panels. A worktree starts at HEAD on a new branch. Local uncommitted edits remain in the original folder. An interrupted thread can reopen on the same account within 24 hours. Recovery does not resend prompts.

Open Notebook and choose Dayline. Desktop data stays in the local WebView profile. Use Export backup and Import .dayline to exchange unencrypted planner snapshots with Android. Import replaces the desktop planner after confirmation. Choose Set alarm for a specific occurrence and manage alerts in Notebook under Alarms. Desktop alarms are independent copies. Keep the app in the tray for alerts.

Select Workplace and choose a project. Providers lists models from your local OpenCode setup. Free only requires an explicit free model ID and reported zero rates. Provider quotas still apply.

- Click a resident to talk. Right-click to leave. Personal history is local per resident. Set one shared Personal model in Providers. Use Agents for each resident?s work model and Personal voice presets. E.L.Y uses the main voice. Assign moves the draft to the work composer.
- Bottom portraits open activity. Check Tasks for assignments and permissions. Household movement and ambient dialogue use no model calls.
- Drag to orbit, pan with WASD and scroll to zoom. Click the house canvas and press T for overhead or Home to reset. Cycle the wall control from Auto to Full for the enclosed house, then Off and Low for the previous floor. Cascade House has a ground-floor office, living level, four suites and a rooftop terrace. Choose levels 4 through 1 or all floors on the right. Use the speaker above the house for sound settings. Zoom to 2x or closer for ambient chatter. Camera position and floor settings are saved locally. Click the clock to cycle between local time, day, dusk and night. The choice is saved locally.
- Adjust the avatar in Character Studio with the six face controls. The studio offers six clothing choices. All house residents wear their original outfits.

The Blender source is design/Cascade.blend. Use design/cascade.json as the plan and run node design/plan.mjs to render the diagrams. Run blender -b --factory-startup -P design/cascade.py from the project directory to regenerate the model and its indexed web mesh. Build with npm.cmd run build and run npm.cmd test, node tests/estate-layout.mjs and node tests/layout.mjs. Run node design/compile-residents.mjs to pack the painted sheets into eight columns and fourteen rows of 256 px cells. The shared rig bakes eight walk frames in each of six directions and a separate overhead cycle. The build downsamples the runtime sheets to 128 px cells to reduce graphics memory. Run node design/nano.mjs to pack the illustrated pet sheet. Open design/walk-preview.html locally to compare the results.

## 2.2.4

Character Studio → Presets saves a named outfit and voice together. The speech visualizer now lives in the HUD and can be repositioned like any other widget. During execution, code enters above the character and continues past the bottom after work stops.

Edit HUD snaps movement and resizing to a selectable percentage grid. Hold Alt for free movement. Enter precise center coordinates, dimensions, angles and opacity. Choose a layer relative to the character. Mirror moves the selected widget across the center and reverses both angles. Mirror copy keeps the original. Done saves the current orientation. Cancel discards edits.

## 2.2.2

- Search Work titles or local Chat titles and messages. Use the three dots beside a conversation to rename, archive or permanently delete it. Open Archived to restore it. Deleting a Work conversation affects Codex. Deleting a local chat leaves saved memories intact.
- Choose Lover under Chat → Profile → Relationship or in Character Studio. The relationship shapes local Chat only.
- Dialogue rewrites use informal speech. Japanese translation requests casual plain form for both subtitles and voice, including retries. The original Work transcript stays unchanged.

## 2.2.1

- Select Edit HUD above the Work avatar. Drag an instrument to move it. Drag its lower handle to resize or its upper handle horizontally for perspective and vertically for rotation. Use the two menus to add a widget or select an existing one. Done saves the current orientation. Cancel discards placement changes.
- The Image widget temporarily shows newly generated images. Choose the duration and decorative effects under HUD. Toggle the live speech waveform from the dialogue controls.
- Execution and speech can animate together. Arcade adds task and interface sounds with independent volume controls under Voice. Choose Off to disable them.

## 2.2.0

- Character studio has Personality, Voice, Presets, Appearance and HUD sections. Work and Chat use example-free directions for conversational delivery. The eye shows the original. Technical checks can retain the source when a rewrite is unreliable.
- Toggle HUD and resource panels above the avatar. Drag either instrument in the HUD preview to position the pair. The coding waterfall can display recent added source lines on screen. Choose Samples only or Off for privacy.
- Usage shows local reset times when supplied by Codex. Diagnostics provides operation timings and optional session-specific GGUF selection for translation and Chat. Check releases contacts GitHub on demand.
- The compact window stays on top. Optional wake listening uses the Windows recognizer for this session, including while minimized. It only restores the window. Screen snipping opens Windows selection and requires pasting the capture.
- Notebook supports nested Markdown and canvas files. Ctrl+B toggles the vault tree. Ctrl+S saves. Live editing reveals Markdown syntax on the active line. Use Source for raw text and Preview for full Markdown. Follow internal links by clicking rendered text. Drag a canvas card by its header, double-click text to edit, or connect the selected card to another. Save creates a local backup and checks for external edits.

## 2.1.5

- Japanese translation retries invalid language output and skips failed speech without switching to an English voice.

## 2.1.4

Choose **Character studio → Voice → Voice filter**. Robot adds metallic modulation, Radio narrows the frequency range, Hologram adds a shimmering double and Warm softens the highs. Adjust filter strength during playback or select Off for the original voice. Filters run locally on speech and previews only. Off is the default.

## 2.1.3

- Open the voice controls to choose Task sounds. Off is the default. Completion only plays a two-note chime. All adds short Thinking and Executing cues with an eight-second cooldown. Speech and dictation suppress automatic effects.
- Windows notifications are on by default for background Work completions, failures and requests for input. A notification replaces the completion chime. Click it to restore the window.
- Japanese Kokoro includes Hikari (high and bright), Suzu (playful) and Shizuku (calm). Select a voice for a bundled preview or use Preview to hear it again.
- Work uses the complete character direction. Adapted marks a local wording adjustment to flat Tsundere progress. Use the eye to compare the source.
- Pasting an image reads the browser image first and can fall back to a Windows bitmap. Paste errors include recovery instructions.

## 2.1.2

- Recents use the local Codex index. When account information is available, the app keeps the latest ten chat titles and project metadata in the local profile for quicker startup. Recent message previews are held in memory for up to eight opened chats.
- Opening a chat requests the latest two turns and reconnects the live session in parallel. The preview is read-only until connected. Use Load earlier turns for more history.
- Japanese speech reads E.L.Y as エリ. The written name is unchanged.

## 2.1.1

- In Character Studio, open HUD to preview activity. Choose Orbit, Radar or Minimal and adjust ring opacity separately from the floating side panels. Panel graphics, glass, size, spacing, position and execution gaze are customizable. Set ring opacity to zero for panels alone. Appearance retains the nose presets.
- Under Voice, choose Audio language and Dialogue language independently. Japanese audio selects the Japanese voice bank. Local translation works on visible dialogue and spoken cues. The Work transcript remains unchanged. If Japanese translation or speech fails, E.L.Y tries the English voice for that cue.
- Usage is below the composer in both orientations.

## 2.1

- The Work composer and approvals are beneath the dialogue. Use the top panel icons to hide either sidebar. Hiding both on a window at least 790 pixels wide shows time, date, CPU, busiest GPU engine, RAM and fixed drive space. Character Studio offers Orbit, Radar and Minimal HUDs with adjustable speed, color and opacity.
- Chat reads replies aloud by default, including once on upgrade from 2.0. Global mute is preserved. Disable automatic Chat speech in Voice settings. Spoken subtitles follow each audio cue, even with timed page advance off. The log retains the full response. Work and Chat can share personality selections. Existing distinct selections remain separate.
- Japanese Kokoro voices use local translation and keep English subtitles. To add their pronunciation support to an existing pack, run `uv pip install --python portable/kokoro/env/Scripts/python.exe misaki==0.9.4 fugashi jaconv mojimoji unidic-lite`. The optional VOICEVOX engine needs its own running local server on port 50021 and a valid style ID. Japanese speech needs the configured local language model. Translation quality varies.
- Open Notebook and choose an Obsidian vault. Search Markdown filenames, edit, preview and save with Ctrl+S. Save before quitting. E.L.Y supports UTF-8 Markdown up to 4 MB and checks for changes before saving. Original versions are retained under %LOCALAPPDATA%/ELY/Notebook backups. Notes stay on disk and are excluded from AI requests.
- Use the alarm clock for local one-time, daily or weekly reminders. Keep the app running in the tray. Overdue reminders fire when the app resumes. Snoozing adds a separate one-time alert.

## 2.0 companion preview

Use the Work and Chat buttons at the top. Switching preserves the Work draft and running task. Work shows a pending approval indicator in Chat. Only Work sends Codex turns. A resumed task is a new Codex turn. Local chat and personality adaptation share a private llama-server process. Typed Chat needs no remote inference once the local model is installed.

- Open the sidebar in Chat for conversations, temporary chat, summaries, profile and memories. Select Anon to change the display name. Temporary chat still uses profile and character settings but skips saved memories and conversation storage. Leaving a temporary chat discards its transcript.
- The book switches between dialogue and scrolling history. The heart on a message marks it as a favorite. Branch before editing to retain later turns. JSON exports are plain text. Chat history, memories, cards, recent Work rewrites and settings live in this Windows user's WebView profile. Export important data regularly. The browser storage quota limits history.
- The wand opens Appearance. Moonlight, Library and Academy apply looks from the concept sheet. Saved cards include voice selections and personality settings. Select Custom in either mode and edit the description in Appearance. The playground lets you compare a draft with its local rewrite. An eye reveals the original. Check important commitments against the original because local validation is heuristic.
- The dialogue speaker mutes both modes. Settings → Voice controls automatic Work playback and Chat read-aloud independently. Chat Call and the microphone use Windows online speech recognition. Microsoft processes speech. Call sends recognized phrases to local Chat until stopped. A microphone tap requests permission for this session before the first hold.
- Choose GGUF in Appearance switches the local model for this session. Eco uses two CPU threads, Balanced three, Quality six. CPU disables GPU layers. The configured default returns on restart. Idle unload defaults to ten minutes. If using a compatible vision model and server, add an absolute matching projector path under mmproj in dialogue.json. Only the current turn receives the image. The default text model cannot interpret images.

### Preview 3

- Use the wand to edit your display name and nickname. Chat shares these fields. Under Appearance, choose a nose style. Rendering styles are grouped by estimated resource demand. Actual load depends on frame rate, window size and hardware.
- Exaggeration ranges from 1 (Natural, the default) to 3 (Theatrical). It changes local instructions in both modes. Work keeps the original transcript on the right. Steering skips outdated spoken progress. Speech pronounces “hmph” as “humph” without changing the text.
- In Work, click a generated image to enlarge it, click again to toggle actual size and press Escape to close. The folder icon reveals a saved result in Explorer. Preview needs inline image data or an accessible image in the Codex generated_images folder. A file ID alone cannot be displayed.

## Run

1. Install the Microsoft Edge WebView2 Runtime and the official Codex CLI with `npm install -g @openai/codex@latest`. This build was tested with codex-cli 0.177.3 and ChatGPT Plus.
2. Use `codex login status`. If necessary, run `codex login` and sign in with ChatGPT. E.L.Y accepts the ChatGPT account type only. The CLI must be able to find its usual Codex home.
3. Run `portable\E.L.Y.exe`. The .NET runtime is bundled. If Codex cannot be found on PATH or in the standard npm Windows installation, set the user environment variable `ELY_CODEX` to the absolute path of the official `codex.exe`, then restart.
4. Choose a project folder or resume a native thread. Pick a model, reasoning effort and speed from the composer. Use the paperclip to attach local images or reference local files.

E.L.Y uses the account's model catalog and selects its default on first launch. This avoids a configured model that the current plan may reject. Regular Codex usage limits apply. Fast service tiers can have different usage costs. The avatar, speech, and filtering do not call a model.

## Resume after usage resets

Settings / Codex / Resume after usage resets is on by default. When a turn fails because of an exhausted Codex window, the countdown waits for all exhausted windows to reset. The app checks available capacity and verifies that the failed turn is still the latest one before sending a continuation in that same chat. It leaves your draft and attachments alone. Normal usage and approval settings apply to the continuation.

Click Cancel resume, send a new message, or switch chats to cancel. Keep the app connected and open or in the tray. Quitting or disconnecting clears the timer. A missing reset time or unverified turn cannot trigger a new request.

## Character studio and dialogue

The wand opens the character studio. The [wardrobe reference sheet](design/wardrobe.png) shows the necklines and layers used for the everyday outfits. Monochrome follows the avatar accent. Vector and ASCII modes share the same drawing and speech animation.

The sparkle switch starts or stops a dedicated local process. While enabled, it starts when the app opens and exits on Quit. Closing to the tray keeps it running. The book opens a searchable log of loaded dialogue. The eye reveals the original for rewritten lines. The Work transcript always displays the original. Only the Dialogue panel, its history and speech use the personalized version. Local AI indicates a model rewrite. Partial means some passages stayed unchanged. The eye shows the original. Approval audit notices stay in Work. Always check the original for important details. Recent successful rewrites are cached locally.

For optional local translation, install a trusted llama.cpp build and the Qwen2.5 1.5B Instruct Q4_K_M GGUF. Create a private file named dialogue.json under %LOCALAPPDATA%/ELY with absolute paths. The libraries field is optional for a self-contained server.

    {
      "server": "C:/Models/llama-server.exe",
      "model": "C:/Models/qwen2.5-1.5b-instruct-q4_k_m.gguf",
      "libraries": "C:/Models/cuda"
    }

The server uses a random loopback port and a per-process key. Work supplies assistant passages and recent dialogue excerpts. Chat supplies local messages and selected profile information. The app makes no additional Codex calls for the rewrite. Voice engines are separate.

While a task runs, send a follow-up to steer it. Auto-allow routes upcoming steps to Codex automatic review. Existing approvals stay with their original reviewer and sandbox restrictions still apply. Paste screenshots or copy files from Explorer into the composer.

## Face and voice options

Under Appearance, use Face shape to adjust cheek width and height, jaw width and angle, and chin width and length. Each control accepts 0 through 100. Older cards start at 50 for all six values. All outfits use the same portrait framing. Under Voice → Kokoro the first six voices are anime-inspired blends of English and Japanese speaker styles with English pronunciation. Your previous voice remains selected. Long silences in Kokoro are shortened and the next chunk is prepared during playback.

## Local voice

Under **Settings / Voice**, choose Heart, Bella or Emma and select Preview. When Kokoro is first detected, Windows playback switches to Heart. You can switch back at any time. The CPU worker starts on demand, uses two ONNX inference threads and unloads after two minutes of inactivity. The first line can take a few seconds. Keep the kokoro folder beside the executable.

To install Kokoro on a new machine with uv, run these commands from the project directory after building. Recreate the environment if the app moves.

```powershell
uv venv --python 3.12 portable/kokoro/env
uv pip install --python portable/kokoro/env/Scripts/python.exe kokoro-onnx==0.4.9
```

Download [kokoro-v1.0.int8.onnx and voices-v1.0.bin](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) into `portable/kokoro`. The worker uses local files only. Windows online dictation is a separate service.

Focus suppresses progress speech. Playback uses completed replies without timed filler.

## Push-to-talk

Select a project or open a chat. Hold **Ctrl + Alt + Space** from any app, wait for **Listening**, and speak. Release the shortcut to finish transcription and automatically send the recognized command to the active chat. You can also hold the microphone beside Send. Press Esc or click Cancel to discard a command. A command can run tools under the existing Codex permissions, so check the selected project before speaking.

E.L.Y leaves typed drafts and attachments in place. Empty, cancelled, rejected and timed-out commands are discarded. Push-to-talk can steer an active task. Resolve pending approval requests first. The two-minute limit cancels long recordings.

Under **Settings / Voice**, edit the shortcut or select **Dictate · Edit before sending** for the Windows voice typing overlay. In edit mode, press and release the shortcut, then speak, stop in the Windows overlay and review the draft before sending. Disable releases the shortcut and leaves the microphone button available.

[Windows speech recognition](https://learn.microsoft.com/en-us/windows/uwp/ui-input/enable-continuous-dictation) requires microphone access, a supported speech language and online speech recognition enabled in Windows. Microsoft processes speech online. E.L.Y saves no audio recordings. A sent transcript becomes part of Codex history. You can use [Windows voice typing](https://support.microsoft.com/en-us/windows/use-voice-typing-to-talk-instead-of-type-on-your-pc-fec94565-c4bd-329d-e59a-af033fa5689f) directly with Win + H in a focused message field.

If Windows returns `0x80045509`, select **Open Speech settings** in the error message or press **Win + R**, enter `ms-settings:privacy-speech` and press **Enter**. If you agree to Microsoft processing your speech, turn on **Online speech recognition**. Return to E.L.Y and hold the shortcut again. The failed command is discarded.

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

The dictation test checks native shortcut registration, conflict handling, and composer focus in an isolated debug window. It also checks dictation grammar compilation without opening the microphone. Release-to-send is tested with simulated transcripts. Live audio quality depends on your microphone and the Windows service. The portable test launches and closes a test instance and checks its native connected title. Layout tests run against simulated protocol messages in headless Edge. The layout test covers nine window sizes. Additional small windows and a 1,000-entry activity stream are covered.

Two optional integration tests use live subscription turns. `node probe.mjs` checks a temporary read-only stream. `.\tests\verify.ps1` builds an isolated debug profile, synthesizes installed voices, tests playback at zero volume, closes to the tray during a live task, requests a harmless approval, declines any resulting request and archives its own test thread after resuming it. Run `npm run package` after debug testing to regenerate production assets.

## Limits

- Unsigned Windows x64 build. WebView2 and Codex are external prerequisites. Protocol behavior can change between Codex versions.
- One foreground turn at a time. Session restoration includes items persisted and returned by Codex. Transient approval prompts and some streamed output may be unavailable after reopening. Large histories use a virtual list. Single very large entries still take memory.
- Pasted screenshots are included as image data. Image files use localImage on supporting models. Other files are passed by local path for Codex tools to read under existing permissions. E.L.Y does not upload arbitrary binary files. HTTP and HTTPS links open in your browser. Click a file link in a reply to open HTML, PDFs and other common documents in their Windows apps. Relative links use the project folder. Images open in the preview. Scripts, executables and unknown formats are selected in Explorer. The copy icon copies the Windows path.
- When Codex asks a structured question, choose an option or type your own answer. Answer every question in the group and select Submit, or select Skip to return no answers. E.L.Y enables the Codex question tool for its own app server in default mode.
- Standard command, file and permission approvals and structured questions are supported. MCP form responses use JSON. URL-mode MCP prompts can be declined. Unsupported client-specific tools and authentication callbacks return errors.
- Local filtering is heuristic. Unmarked prose containing technical syntax may be misclassified. Auto-speech waits for complete assistant items. No neural voices are bundled. Windows voices were verified on the development machine. Piper was unavailable for live testing.
- Tests covered local interaction, real streaming, a declined command approval, voice synthesis and thread persistence. Fullscreen across multiple physical monitors, every MCP integration, paid speed tiers, active interruption, large-scale compaction and unattended multi-day stability were not independently verified.
