import { useEffect, useState } from 'react'
import { Download, House } from 'lucide-react'
import { host } from './client'

type Link = { url: string; title: string }
type ImportResult = { bookmarks: Link[]; homepage: string; visits: number }
export const homeKey = 'ely.browser.homepage'
export const historyChange = 'ely.browser.historyChange'
export const suggestionChange = 'ely.browser.suggestionChange'

export function ImportBrowserData({
  merge,
  onHistory,
}: {
  onHistory: () => void
  merge: (links: Link[]) => number
}) {
  const [profiles, setProfiles] = useState<string[]>()
  const [profile, select] = useState('')
  const [choices, setChoices] = useState({ bookmarks: true, history: false, preferences: false })
  const [busy, setBusy] = useState(false)
  const [message, report] = useState('')
  useEffect(() => {
    let closed = false
    void host('browserProfiles')
      .then((rows: string[]) => {
        if (closed) return
        setProfiles(rows || [])
        select(rows?.[0] || '')
      })
      .catch((e) => {
        if (!closed) report(String(e))
      })
    return () => {
      closed = true
    }
  }, [])
  async function run() {
    if (!profile || busy) return
    setBusy(true)
    report('')
    try {
      const result: ImportResult = await host('importSelected', { profile, ...choices })
      const summary: string[] = []
      if (choices.history) {
        onHistory()
        localStorage.setItem(historyChange, String(Date.now()))
        summary.push(result.visits + ' history entries added or updated.')
      }
      if (choices.preferences) {
        if (result.homepage) localStorage.setItem(homeKey, result.homepage)
        summary.push(
          result.homepage
            ? 'Home button updated.'
            : 'No supported homepage found. Your Home button is unchanged.',
        )
      }
      if (choices.bookmarks) summary.push(merge(result.bookmarks) + ' new bookmarks.')
      report(summary.join(' '))
    } catch (e) {
      report(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="browserOptions">
      <label>
        From
        <select
          aria-label="Source browser profile"
          value={profile}
          disabled={busy || !profiles?.length}
          onChange={(e) => {
            select(e.target.value)
            report('')
          }}
        >
          {!profiles?.length && (
            <option value="">{profiles ? 'No profiles found' : 'Finding profiles...'}</option>
          )}
          {profiles?.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      {profiles?.length === 0 && (
        <small>Supported browsers include Brave, Chrome, Edge and Firefox on this PC.</small>
      )}
      {(
        [
          ['bookmarks', 'Bookmarks'],
          ['history', 'Browsing history'],
          ['preferences', 'Preferences (Home button URL)'],
        ] as const
      ).map(([id, title]) => (
        <label key={id}>
          <input
            type="checkbox"
            checked={choices[id]}
            disabled={busy}
            onChange={(e) => {
              setChoices({ ...choices, [id]: e.target.checked })
              report('')
            }}
          />
          {title}
        </label>
      ))}
      <small>
        Bookmarks and history merge with existing entries. Cookies, passwords and sign-in sessions
        stay in the source browser.
      </small>
      <button
        className="importNow"
        disabled={busy || !profile || !Object.values(choices).some(Boolean)}
        onClick={() => void run()}
      >
        <Download />
        {busy ? 'Importing...' : 'Import selected data'}
      </button>
      {message && <small role="status">{message}</small>}
    </div>
  )
}
export function BrowserPrivacy({
  enabled,
  setEnabled,
}: {
  enabled: boolean
  setEnabled: (enabled: boolean) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, fail] = useState('')
  const [homepage, setHome] = useState(() => localStorage.getItem(homeKey))
  async function toggle(next: boolean) {
    if (busy) return
    setBusy(true)
    fail('')
    try {
      const confirmed = await host('setSuggestionSetting', next)
      setEnabled(confirmed === true)
      localStorage.setItem(suggestionChange, String(Date.now()))
    } catch (e) {
      fail(String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="browserOptions">
      <label>
        <input
          type="checkbox"
          role="switch"
          checked={enabled}
          disabled={busy}
          aria-describedby="googleNotice"
          onChange={(e) => void toggle(e.target.checked)}
        />
        Google search suggestions
      </label>
      <small id="googleNotice">
        When enabled, partial searches you type in the address bar go to Google before you press
        Enter. With this off, suggestions stay local.
      </small>
      {error && <small role="alert">{error}</small>}
      {homepage && (
        <button
          title={homepage}
          onClick={() => {
            localStorage.removeItem(homeKey)
            setHome(null)
          }}
        >
          <House />
          Reset Home button to new tab
        </button>
      )}
    </div>
  )
}
