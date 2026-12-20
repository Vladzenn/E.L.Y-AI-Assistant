import { useEffect, useState, type ReactNode } from 'react'
import {
  Search,
  Rocket,
  Monitor,
  History,
  Shield,
  UserRound,
  Download,
  KeyRound,
  Puzzle,
  FolderOpen,
  Check,
} from 'lucide-react'
import { host } from './client'
import { PasswordManager } from './PasswordManager'
import { BrowserPrivacy } from './BrowserOptions'
import './browserSettings.css'

export const browserTool = (action: string, data = {}) => host('browserTools', { action, ...data })
const sections = [
  ['Get started', Rocket, 'startup restore tabs home import bookmarks'],
  ['Profiles', UserRound, 'work personal private window'],
  [
    'Privacy and security',
    Shield,
    'cookies camera microphone location notifications permissions ad blocking tracker cache history google search suggestions',
  ],
  ['Passwords and autofill', KeyRound, 'save passwords saved forms addresses'],
  ['Extensions', Puzzle, 'manage plugins'],
  ['Downloads', Download, 'files progress'],
  ['System', Monitor, 'gpu hardware graphics acceleration'],
  ['History', History, 'visited websites'],
] as const
type Props = {
  ask: boolean
  toggleAsk: (v: boolean) => void
  initial: number
  resume: boolean
  toggleResume: (value: boolean) => void
  google: boolean
  setGoogle: (value: boolean) => void
  historyPanel: ReactNode
  importPanel: ReactNode
  manage: () => void
  clearHistory: () => void
  site: string
}
export function BrowserSettings(props: Props) {
  const [section, select] = useState(props.initial)
  const [query, search] = useState('')
  const [status, report] = useState('')
  const [options, setOptions] = useState<any>({})
  const [downloads, setDownloads] = useState<any[]>([])
  const [perms, setPerms] = useState<any[]>([])
  const [site, setSite] = useState(props.site)
  const [profile, name] = useState('')
  const [importing, expand] = useState(false)
  const [confirming, confirm] = useState('')
  const reload = () => browserTool('options').then((v) => setOptions(v || {}))
  const permissions = () => browserTool('permissions').then((v) => setPerms(v || []))
  async function run(task: () => Promise<any>, msg = '') {
    report('')
    try {
      await task()
      report(msg)
    } catch (e) {
      report(String(e))
    }
  }
  useEffect(() => {
    void run(reload)
  }, [])
  useEffect(() => {
    select(props.initial)
    search('')
  }, [props.initial])
  const show = (index: number) =>
    query
      ? sections[index].join(' ').toLowerCase().includes(query.toLowerCase())
      : index === section
  const privacy = show(2),
    files = show(5)
  useEffect(() => {
    if (privacy) void run(permissions)
  }, [privacy])
  useEffect(() => {
    if (!files) return
    let live = true
    const update = () =>
      browserTool('downloads')
        .then((rows) => {
          if (live) setDownloads(rows || [])
        })
        .catch((e) => report(String(e)))
    void update()
    const timer = setInterval(update, 750)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [files])
  function toggle(id: string, label: string, disabled = false) {
    return (
      <label className="prefSwitch">
        <input
          type="checkbox"
          role="switch"
          disabled={disabled}
          checked={!!options[id]}
          onChange={(e) =>
            void run(async () => {
              await browserTool('option', { id, enabled: e.target.checked })
              await reload()
            })
          }
        />
        {label}
      </label>
    )
  }
  function remove(id: string, title: string) {
    return (
      <div key={id} className="prefRow">
        <span>{title}</span>
        {confirming === id ? (
          <>
            <button onClick={() => confirm('')}>Cancel</button>
            <button
              onClick={() =>
                void run(
                  async () => {
                    await browserTool('clear', { id })
                    if (id === 'history') props.clearHistory()
                    confirm('')
                  },
                  'Cleared ' + title.toLowerCase() + '.',
                )
              }
            >
              Confirm removal
            </button>
          </>
        ) : (
          <button onClick={() => confirm(id)}>Clear</button>
        )}
      </div>
    )
  }
  const origin = /^https?:\/\//i.test(site) ? site : 'https://' + site
  let siteId = ''
  try {
    siteId = new URL(origin).origin
  } catch {}
  return (
    <div className="browserSettings">
      <header>
        <strong>
          <SettingsMark />
          Settings
        </strong>
        <label>
          <Search />
          <input
            type="search"
            placeholder="Search settings"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </header>
      <nav>
        {sections.map(([title, Icon], i) => (
          <button
            key={title}
            title={title}
            aria-pressed={section === i && !query}
            onClick={() => {
              select(i)
              search('')
              report('')
              confirm('')
            }}
          >
            <Icon />
            {title}
          </button>
        ))}
      </nav>
      <div className="prefBody" key={section}>
        <div className="prefContent">
          {status && <p role="status">{status}</p>}
          {!sections.some((_, i) => show(i)) && <p>No matching settings.</p>}
          {show(0) && (
            <>
              <h2>Get started</h2>
              <article>
                <div className="prefRow">
                  <b>{options.profile || 'Default'} profile</b>
                  <button onClick={() => select(1)}>Manage profiles</button>
                </div>
                {!options.privateMode && (
                  <>
                    <button onClick={() => expand(!importing)} aria-expanded={importing}>
                      <FolderOpen />
                      Import browser data
                    </button>
                    {importing && props.importPanel}
                  </>
                )}
              </article>
              {!options.privateMode && (
                <>
                  <h2>On startup</h2>
                  <article>
                    <label>
                      <input
                        type="radio"
                        name="startup"
                        checked={!props.resume}
                        onChange={() => props.toggleResume(false)}
                      />
                      Open the new tab page
                    </label>
                    <label>
                      <input
                        type="radio"
                        name="startup"
                        checked={props.resume}
                        onChange={() => props.toggleResume(true)}
                      />
                      Continue where you left off
                    </label>
                    {props.resume && (
                      <label>
                        <input
                          type="checkbox"
                          checked={props.ask}
                          onChange={(e) => props.toggleAsk(e.target.checked)}
                        />
                        Ask before restoring after a normal exit
                      </label>
                    )}
                    <small>
                      After an unexpected exit, you can review the restore prompt before loading
                      your pages.
                    </small>
                  </article>
                </>
              )}
              <h2>Search</h2>
              <article>
                {options.privateMode ? (
                  <small>Private windows use local suggestions.</small>
                ) : (
                  <BrowserPrivacy enabled={props.google} setEnabled={props.setGoogle} />
                )}
              </article>
            </>
          )}
          {show(1) && (
            <>
              <h2>Profiles</h2>
              <article>
                <span>Browsing as {options.profile}</span>
                <small>Each profile has separate sign-ins, bookmarks and history.</small>
                {['Default', ...(options.profiles || [])].map((x) => (
                  <button key={x} onClick={() => void run(() => browserTool('profile', { id: x }))}>
                    {x}
                    {x === options.profile && <Check />}
                  </button>
                ))}
                <div className="prefRow">
                  <input
                    placeholder="New profile name"
                    maxLength={32}
                    value={profile}
                    onChange={(e) => name(e.target.value)}
                  />
                  <button
                    disabled={!profile.trim()}
                    onClick={() => void run(() => browserTool('profile', { id: profile.trim() }))}
                  >
                    Create and open
                  </button>
                </div>
                <button onClick={() => void run(() => browserTool('private'))}>
                  Open private window
                </button>
              </article>
            </>
          )}
          {show(2) && (
            <>
              <h2>Privacy and security</h2>
              <article>
                {toggle('ads', 'Block ads')}
                <small>
                  {options.engine
                    ? 'Brave adblock-rust with EasyList network filters.'
                    : 'Built-in domain filtering.'}{' '}
                  Reload open pages to apply changes.
                </small>
                {query && !options.privateMode && (
                  <BrowserPrivacy enabled={props.google} setEnabled={props.setGoogle} />
                )}
              </article>
              <h2>Site permissions</h2>
              <article>
                <input
                  aria-label="Website"
                  placeholder="https://example.com"
                  value={site}
                  onChange={(e) => setSite(e.target.value)}
                />
                {['Camera', 'Microphone', 'Geolocation', 'Notifications'].map((id) => (
                  <div key={id} className="prefRow">
                    <span>{id === 'Geolocation' ? 'Location' : id}</span>
                    <select
                      aria-label={id}
                      disabled={!siteId}
                      value={
                        perms.find((p) => p.kind === id && p.origin.replace(/\/$/, '') === siteId)
                          ?.state || 'Default'
                      }
                      onChange={(e) =>
                        void run(async () => {
                          await browserTool('permission', { origin, id, state: e.target.value })
                          await permissions()
                        })
                      }
                    >
                      <option value="Default">Ask</option>
                      <option value="Allow">Allow</option>
                      <option value="Deny">Block</option>
                    </select>
                  </div>
                ))}
                <button
                  disabled={!siteId}
                  onClick={() =>
                    void run(() => browserTool('cookies', { origin }), 'Site cookies removed.')
                  }
                >
                  Remove cookies for this site
                </button>
                {Array.from(new Set<string>(perms.map((p) => p.origin))).map((url) => (
                  <button key={url} onClick={() => setSite(url)}>
                    {url}
                  </button>
                ))}
              </article>
              <h2>Clear browsing data</h2>
              <article>
                {remove('history', 'Browsing and imported history')}
                {remove('cache', 'Cached files')}
                {remove('site', 'Cookies and site data')}
              </article>
            </>
          )}
          {show(3) && (
            <>
              <h2>Password Manager</h2>
              {options.privateMode === false && <PasswordManager />}
              <article>
                {toggle('passwords', 'Offer to save passwords', options.privateMode)}
                {toggle('autofill', 'Autofill form information', options.privateMode)}
                <small>
                  These controls manage WebView2 built-in saving and form suggestions separately
                  from imported logins.
                </small>
                {!options.privateMode && (
                  <>
                    {remove('passwords', 'WebView2 saved passwords')}
                    {remove('autofill', 'Saved form information')}
                  </>
                )}
              </article>
            </>
          )}
          {show(4) && (
            <>
              <h2>Extensions</h2>
              <article>
                <button onClick={props.manage}>Manage extensions</button>
              </article>
            </>
          )}
          {show(6) && (
            <>
              <h2>System</h2>
              <article>
                {toggle('gpu', 'Use graphics acceleration when available', options.privateMode)}
                <small>
                  Restart all E.L.Y and browser windows to apply this to websites and Spotify.
                </small>
              </article>
            </>
          )}
          {show(7) && (
            <>
              <h2>History</h2>
              {props.historyPanel}
            </>
          )}
          {show(5) && (
            <>
              <h2>Downloads</h2>
              {!downloads.length && <article>No downloads this session.</article>}
              {downloads.map((row) => (
                <article key={row.id}>
                  <strong>{row.name}</strong>
                  <progress max={row.total || 1} value={row.total > 0 ? row.received : undefined} />
                  <small>
                    {row.paused ? 'Paused' : row.state} &middot;{' '}
                    {(row.received / 1048576).toFixed(1)} MB{' '}
                    {row.total > 0 && ' of ' + (row.total / 1048576).toFixed(1) + ' MB'}
                  </small>
                  <div className="prefRow">
                    {(row.state === 'Completed'
                      ? ['show']
                      : row.paused || row.resumable
                        ? ['resume', 'cancel']
                        : row.state === 'InProgress'
                          ? ['pause', 'cancel']
                          : []
                    ).map((command) => (
                      <button
                        key={command}
                        onClick={() =>
                          void run(() => browserTool('download', { id: row.id, command }))
                        }
                      >
                        {command === 'show' ? 'Show in folder' : command}
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
function SettingsMark() {
  return <Shield />
}
