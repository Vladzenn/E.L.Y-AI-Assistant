# E.L.Y 3.0

E.L.Y is a Windows desktop companion for coding, team assignments, conversation and planning. The four tabs share a customizable animated avatar, voice controls and a layout that adapts to wide, tall and compact windows.

[Download E.L.Y 3.0 for Windows x64](https://github.com/Vladzenn/E.L.Y-AI-Assistant/releases/tag/v3.0.0) | [Setup and troubleshooting](GUIDE.md) | [Cascade House floor plan](design/Cascade.png)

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
| E.L.Y | Coordinates assignments |
| Miku | Implements changes |
| Teto | Designs and reviews visuals |
| Neru | Reviews work |

Choose **Auto**, **Solo**, **Team** or **Parallel review**. Inspect the proposed assignment, attach context, dictate instructions, check tasks and permissions, stop work or inspect logs. Configure a shared model or overrides per resident. **Free only** requires an explicit free model identifier and reported zero rates. Provider quotas still apply.

Keep project instructions in **Memory**. Select a resident to chat, browse personal history or move a draft into an assignment. Personal chat history is scoped to the project and resident. The selected provider receives submitted content. Household routines and ambient conversations run locally without model calls.

### Cascade House

- Explore the office, living and pool level, suites and rooftop. Choose floors, look through cutaway walls, toggle the roof, separate floors or include levels below. Open the floor plan, switch to a clean view or follow a resident.
- All four residents share an eight-frame walk with six directional views and dedicated overhead artwork. Focus blends the obscured part of the character into view while keeping surrounding floors, furniture and stairs intact.
- Watch residents work, meet, read, play piano, eat and sleep. Call everyone to dinner or summon Nano, the collar-free Shih Tzu. Check the calendar, add annual events, preview dates, change weather or lighting, adjust ambient sounds and save views to the scrapbook.

| House control | Action |
| --- | --- |
| Drag / Shift-drag | Orbit / pan |
| WASD / wheel | Pan / zoom |
| Double-click | Focus a room or reset when zoomed in |
| T / Home | Overhead view / reset after clicking the house |
| Right-click | Leave a personal conversation |

## Chat and speech

- Use local companion chat with separate conversations, memories, profile, relationship and personality settings. Optional local GGUF models support dialogue rewriting, translation and compatible vision setups. Inspect original replies, search dialogue history, paginate long messages and replay individual lines.
- Open online ChatGPT or Facebook Messenger. Read completed replies and visible incoming messages aloud. Messenger supports contact-specific appearance, voice and pronunciation settings.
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

Local settings and WebView data live under `%LOCALAPPDATA%\ELY`. Treat exported cards, planner backups, project memory and scrapbook images as personal data. Optional neural voices and local language models are separate downloads.

## Build and verify

Use Node.js 24, npm, .NET SDK 10, PowerShell 7 and Edge on Windows x64. Run from the repository root.

```powershell
npm ci
npm run package
npm test
node tests/estate-layout.mjs
node tests/walk-preview.mjs
```

The portable build is written to `portable\E.L.Y.exe`. Open [the walk comparison](design/walk-preview.html) locally to pause, slow down or scrub the animation. See the [guide](GUIDE.md) for asset compilation, additional UI checks and optional live tests.
