# E.L.Y 3.0

E.L.Y is a Windows desktop companion for coding, team assignments, conversation and planning. The five tabs are Codex, Workplace, Chat, Browser and Notebook. They share a customizable animated avatar, voice controls and a layout that adapts to wide, tall and compact windows.

[Download E.L.Y 3.0.1 for Windows x64](https://github.com/Vladzenn/E.L.Y-AI-Assistant/releases/tag/v3.0.1) | [Setup and troubleshooting](GUIDE.md)

## Getting started

1. Use Windows 10 version 2004 or later on x64 with Microsoft Edge WebView2. Download the unsigned `E.L.Y.exe` from the release or build it below. The self-contained executable includes the .NET runtime.
2. For Codex, install the official CLI with `npm install -g @openai/codex`, run `codex login` with ChatGPT and check `codex login status`. Set `ELY_CODEX` to the path of `codex.exe` if discovery fails.
3. Launch the executable, choose a folder in **Codex** and open a conversation. Use **Workplace** for the team. Its providers use a separate OpenCode Desktop installation. Start OpenCode Desktop once and configure a provider there.
4. Open the wand for Character Studio. Windows voices are the simplest starting point. The [guide](GUIDE.md) covers optional speech engines, local models and microphone permissions.

Closing the window leaves E.L.Y in the system tray. Use **Quit E.L.Y** there to stop it. Quit before replacing an older executable. Keep any optional voice folders beside the new file.

## Codex

- Open projects, switch between native threads, search history, rename, archive, restore, delete or fork conversations. Create a Git worktree from HEAD to work separately from uncommitted edits.
- Select a model, reasoning effort and available speed tier. Check usage windows and local reset times, compact context and inspect configuration warnings. Optional resume waits for capacity and rechecks the failed turn before continuing.
- Attach files and images, paste screenshots, preview CSV and ZIP files, open links and inspect images. Follow replies and technical activity separately. Steer an active turn, interrupt it, answer structured questions and review commands, edits and permission requests.
- Access Plugins, Skills, Code Review and Space from the sidebar when the connected account supports them. Reopen interrupted work on the same account within 24 hours without resending the prompt.
- Resize or hide panels, adjust text and sidebar sizes, and use the compact always-on-top window. Tray notifications cover background completions, failures and requests for input.

## Workplace

| Resident | Role |
| --- | --- |
| Ely | Coordinates assignments |
| Miku | Implements changes |
| Teto | Designs and reviews visuals |
| Neru | Reviews work |

Use the folder and mail icons in the lower corners of the portrait to change projects and view deliveries. Agents can send a local file with `DELIVER: results/archive.zip` or a note with `DELIVER MESSAGE: Your draft is ready.` on a separate line. Select a delivered file to reveal it in Explorer. Check Tasks for progress, failures and disconnected assignments.

Send work through the left dialogue panel. **Auto** asks Ely to choose a solo assignment or split work across the team, including herself. Independent research runs in parallel. Implementation runs in sequence, followed by any review and finishing stages. Ely reports the outcome on the left. **Tasks** and **Logs** show individual assignments, approval requests and results. Use **Solo**, **Team** or **Parallel review** for manual control. Attach context, dictate instructions or stop a running job.

**Providers** has one Personal chat model for all four residents. Changing it in any Personal conversation updates all four. The team work model and overrides under **Agents** are independent of that choice. **Free models only** requires an explicit free identifier and reported zero rates. Provider quotas still apply.

Keep project instructions in **Memory**. Select a resident to chat, browse personal history or move a draft into an assignment. Personal chats are stored locally per resident across projects. Miku, Teto and Neru each have a Personal chat voice under **Agents**. Preview a voice, adjust language, engine, filters and playback, save named presets and enable automatic reading. Ely uses the main app voice. Use **Read aloud** to replay an individual reply. The selected provider receives submitted content. Household routines and ambient conversations run locally without model calls.

### Cascade House

- Explore the office, living floor, suites and rooftop. The right rail shows all floors and levels 4 through 1, plus controls to separate floors or include levels below. Toggle the roof, use cutaway walls, hide labels or follow a resident.
- All four residents share an eight-frame walk with six directional views and dedicated overhead artwork. Focus blends the obscured part of the character into view while keeping surrounding floors, furniture and stairs intact.
- Watch residents work, meet, read, play piano, eat and sleep. The overhead view shows the crown of each head with distinct activity props. Nano roams the house. Check the journal and calendar, add annual events, preview dates or change weather and lighting.
- Nearby residents exchange speech bubbles even in passing. Over 1,100 local conversation variants have a three-hour cooldown per complete exchange. From 2x zoom, visible speakers make brief synthesized chatter. TTS is reserved for Personal conversations and voice previews in Workplace.
- Choose a project in the house header and use the envelope opposite it for the project inbox. Expand a task to see its status, report and available files. **Check status** reads a previous OpenCode session without resubmitting the task. Agents can attach files by including one line such as `DELIVER: exports/report.zip` per file in their final reply. Select a file to reveal it in Explorer.
- Open **Workplace sound settings** from the speaker above the house to preview rainfall, mute Workplace or balance ambience, movement and conversation sounds. Click in the house to enable playback.

| House control | Action |
| --- | --- |
| Drag / Shift-drag | Orbit / pan |
| WASD / wheel | Pan / zoom |
| Double-click | Focus a room or reset when zoomed in |
| T / Home | Overhead view / reset after clicking the house |
| Right-click | Leave a personal conversation |

Residents use six directional sleeping poses and a separate overhead pose. Conversations pause walkers at ground level. Hiding walls keeps the stairs visible.

### Spotify

Choose **Connect Spotify** in the lower-right corner of the house and sign in on Spotify's website. Open **Playlists** to browse your collection. Minimize the player to use its transport controls while working. The glass player shows track details and elapsed time when available. Power closes the player. The animated level display shows the default Windows output, including audio from other apps. It reads peak levels without recording audio and respects reduced motion. Playback availability depends on Spotify and your account.

## Interface and performance

Settings > Interface changes the app background independently of avatar colors. Choose pure black, or auto-hide the top bar and move the pointer to the top edge to reveal it. The background saver pauses house rendering, the avatar and HUD updates when another app has focus. After 30 seconds away the house releases its WebGL resources. The camera is saved, but residents may resume at new positions. Keep the app running for tasks and starred alerts.

## Browser

Run `E.L.Y.exe --browser` or use the E.L.Y Browser shortcut to browse without starting the assistant. Both modes ship in the same executable. The browser runs in its own process, keeps working when you quit the assistant and exits when its last window closes. The two modes share bookmarks and a WebView2 browsing profile. Website pages have no access to the desktop command bridge.

- After an unexpected exit, choose **Restore tabs** beside the navigation controls. **Browser menu > History > Restore previous session** also works after a normal exit. Enable **Continue where you left off** under **Settings** for automatic recovery after a normal exit. The embedded browser and standalone browser save separate sessions.
- Use **Ctrl+Shift+T** or **History** to reopen a tab. Each window remembers its last 25 closed tabs in memory. History can also reopen recently closed windows while the process is running.
- Recovery saves tab URLs, titles, groups and split views locally in the E.L.Y profile. Background pages load when selected. Recovery cannot reconstruct unsent forms, page navigation stacks or sign-in state. Some sensitive links reopen as blank tabs.
- In the main app, **Browser** opens on **Web**. Choose **YouTube** for video search or **Split screen** to put YouTube beside Web. Inactive pages can sleep while audio keeps playing.
- Ctrl-click individual tabs or Shift-click a range. Right-click the selection and choose **Add to group**. Double-click **Untitled** to rename the folder. Use the arrow to collapse it, drag tabs onto its label to add them, and drag past the folder boundary to remove them. Hover between neighboring groups and click the split icon to show them side by side. Drag a folder name onto another folder to swap their positions. The plus button and Ctrl+T open ungrouped tabs. Middle-click a grouped tab to insert a new tab beside it in the same folder. Links opened in background tabs also stay with their source group.
- The menu beside the address bar contains history, bookmarks and settings. Suggestions match open tabs, bookmarks, recent visits and imported history locally. Arrow keys select a result, Enter opens it and Tab fills the address. Right-click selected page text to search Google in a new tab.
- Choose **Browser menu > Settings > Import browser data** and select a local Brave, Chrome, Edge or Firefox profile. Choose bookmarks, history or the Home button URL. Imports skip duplicate bookmarks and retain the newest history entry per URL. If the database is busy, close the source browser and retry.
- **Google search suggestions** is off by default. Enabling it sends eligible partial searches typed into the Web address bar to Google before you press Enter. Turn it off in the same menu to keep suggestions local.
- Closing the final embedded tab leaves a black empty pane until you open another tab. Sites can remember sign-ins with persistent cookies in the E.L.Y profile. Brave sign-in sessions are not imported.
- In standalone mode, drag a tab away to open a window. Drag the only tab or empty strip space to move the window. Drop it on another standalone tab strip to merge. Drag within a strip to reorder. A tab pulled directly out of the embedded browser stays attached to the assistant process so it can return there. Use Ctrl+N for an independent window.
- Ctrl+L selects the address, Ctrl+T opens a tab and Ctrl+W closes it. Click a speaker to mute a tab. The sliders on the new tab page change the clock and wallpaper. Hover over a shortcut to edit it.
- The puzzle menu lists imported extensions and lets you pin tools. Manage extensions opens the assistant settings. Some extensions require features unavailable in WebView2.
- After registration, choose **Settings > Interface > Set default in Windows** to select E.L.Y Browser for HTTP and HTTPS links. Imported data stays in the local profile.

## Chat and speech

- The speaker in the Codex dialogue panel mutes Codex speech only. Global mute is in **Settings > Voice > Playback**. A muted preview offers an app-wide unmute button.

- Use local companion chat with separate conversations, memories, profile, relationship and personality settings. Optional local GGUF models support dialogue rewriting, translation and compatible vision setups. Inspect original replies, search dialogue history, paginate long messages and replay individual lines.
- In Messenger, star a direct chat, enter your phrase and select **Turn on priority alerts**. **Save voice alert** updates the local Windows speech recording. The recording plays for new incoming messages only while another workspace is selected. Preview plays it on demand. Keep E.L.Y running and signed in, with the starred conversation visible in Messenger's thread list.
- Choose English and Japanese voices, playback rate, pitch and volume. Options include Windows speech, Kokoro, Piper and VOICEVOX. Preview voices, apply local voice filters, control automatic reading, pause, skip, replay or stop playback. Adjust task and interface sounds separately.
- Hold **Ctrl+Alt+Space** to speak and release to send. Press **Esc** to cancel. Change the shortcut or select edit-before-sending dictation. Chat also offers hands-free calls. Optional wake listening restores the window.

## Character Studio

Choose Classic or Chibi proportions and 12 rendering styles including Full Color, Anime Cel, Vector, Pixel Art, Sketch, Manga, Hologram, CRT, Neon and ASCII. Adjust cheek width and height, jaw width and angle, chin width and length with six sliders or exact values from 0 to 100. Reset the face independently.

Customize eyes, expression, nose, hair, bangs, locks, clips, glasses, earrings, six outfits, trim and charms. Set separate looks by mode, save outfit and voice pairs, or import and export character cards. Adjust pointer tracking, animation intensity, frame rate and rendering profile.

Arrange HUD widgets, system monitors and the speech waveform. Customize colors, spacing, motion, image previews and the coding waterfall. Choose sample text or disable the waterfall when sharing your screen. Diagnostics includes timings and release checks.

## Notebook and Dayline

- Browse nested Markdown notes and canvas files. Switch between live editing, source and preview, follow internal links, move and connect canvas cards, and save with local backups and external-edit checks.
- Plan events with recurrence and overlap warnings. Search the agenda, manage tasks and deadlines, build timed routines, write journal entries and reflections, and review insights. Set alarms for individual occurrences and manage them in Notebook. Keep E.L.Y running for alerts.
- Exchange unencrypted `.dayline` backups with Android. Import replaces the desktop planner after confirmation. Desktop alarms remain separate.

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| Ctrl+O / Ctrl+N | Open a folder / start a conversation |
| Ctrl+B | Toggle the current sidebar or notebook tree |
| Ctrl+Shift+B | Toggle both Codex panels |
| Ctrl+L | Focus the composer |
| Shift+Enter / Ctrl+Enter | New line / send |
| Ctrl+S | Save a note |
| Ctrl+, / F11 | Settings / fullscreen |

## Data and permissions

Codex handles authentication, native conversation storage, approvals and sandboxing through its app-server. Workplace models use OpenCode and their own provider settings. Online ChatGPT and Messenger use their respective services. Windows online speech recognition sends speech to Microsoft. Check the active project and permissions before using release-to-send.

Local settings and WebView data live under `%LOCALAPPDATA%\ELY`. Treat exported cards, planner backups, project memory and chat history as personal data. Optional neural voices and local language models are separate downloads.

## House audio credits

- [Garden rainfall](https://commons.wikimedia.org/wiki/File:Garden_rainfall.ogg) by Lionel Allorge, amplified and shortened by Sampayu. The bundled recording is redistributed unchanged under the [Free Art License](https://artlibre.org/licence/lal/en/).

## Build and verify

Use Node.js 24, npm, .NET SDK 10, PowerShell 7 and Edge on Windows x64. Run from the repository root.

```powershell
npm ci
npm run package
npm test
node tests/estate-layout.mjs
node tests/estate-layout.mjs --browser
node tests/walk-preview.mjs
node tests/messenger-dom.mjs
```

The portable build is written to `portable\E.L.Y.exe`. Open [the walk comparison](design/walk-preview.html) locally to pause, slow down or scrub the animation. See the [guide](GUIDE.md) for asset compilation, additional UI checks and optional live tests.
