import { useEffect, useState } from 'react'
import { ChevronRight, Download, KeyRound, Plus, Search, Trash2, Upload } from 'lucide-react'
import { host } from './client'

type Account = { id: string; username: string; origin: string }
const vault = (action: string, values = {}) =>
  host('browserTools', { action: 'vault' + action, ...values })

export function PasswordManager() {
  const [rows, setRows] = useState<Account[]>([])
  const [enabled, enable] = useState(true)
  const [query, search] = useState('')
  const [busy, working] = useState(false)
  const [message, report] = useState('')
  const [edit, select] = useState('')
  const [confirm, ask] = useState('')
  const [site, open] = useState('')
  const reload = async () => {
    const result = await vault('List')
    if (result) {
      setRows(result.rows)
      enable(result.enabled)
    }
  }
  useEffect(() => {
    void reload().catch(() => report('Could not unlock this Windows profile.'))
  }, [])
  async function run(action: string, values = {}) {
    if (busy) return
    working(true)
    report('')
    try {
      const result = await vault(action, values)
      if (result == null) return
      if (action === 'Import')
        report(
          'Imported ' +
            result.added +
            ' logins. Skipped ' +
            result.skipped +
            ' duplicate or unsupported rows.',
        )
      if (action === 'Export') report('Exported an unencrypted CSV. Keep it in a safe place.')
      if (action === 'Add' || action === 'Update') report('Login saved.')
      if (action === 'Clear' || action === 'Delete') report('Removed saved login data.')
      ask('')
      select('')
      await reload()
    } catch (e) {
      report(String(e))
    } finally {
      working(false)
    }
  }
  const groups = new Map<string, Account[]>()
  for (const row of rows) {
    if (!(row.origin + ' ' + row.username).toLowerCase().includes(query.trim().toLowerCase()))
      continue
    if (!groups.has(row.origin)) groups.set(row.origin, [])
    groups.get(row.origin)!.push(row)
  }
  const editor = (row?: Account) => (
    <form
      className="loginEditor"
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault()
        const fields = new FormData(e.currentTarget)
        void run(row ? 'Update' : 'Add', {
          id: row?.id,
          origin: fields.get('origin'),
          username: fields.get('username'),
          password: fields.get('secret'),
        })
        e.currentTarget.reset()
      }}
    >
      {!row && (
        <>
          <input
            aria-label="Site URL"
            name="origin"
            type="url"
            required
            placeholder="https://example.com"
          />
          <input
            aria-label="Username"
            name="username"
            placeholder="Username or email"
            autoComplete="off"
          />
        </>
      )}
      <input
        aria-label="Password"
        name="secret"
        type="password"
        autoComplete="new-password"
        required
        placeholder="Password"
      />
      <div className="prefRow">
        <button type="button" onClick={() => select('')}>
          Cancel
        </button>
        <button disabled={busy}>Save login</button>
      </div>
    </form>
  )
  const remove = (id: string) =>
    confirm === id ? (
      <div className="prefRow">
        <button onClick={() => ask('')}>Cancel</button>
        <button disabled={busy} onClick={() => void run(id === 'all' ? 'Clear' : 'Delete', { id })}>
          {id === 'all' ? 'Confirm delete all' : 'Confirm delete'}
        </button>
      </div>
    ) : (
      <button onClick={() => ask(id)}>
        <Trash2 />
        {id === 'all' ? 'Delete all logins' : 'Delete'}
      </button>
    )
  return (
    <>
      <article className="loginManager">
        <div className="prefRow">
          <label>
            <Search />
            <input
              type="search"
              value={query}
              placeholder="Search passwords"
              aria-label="Search passwords"
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <button onClick={() => select('add')}>
            <Plus />
            Add
          </button>
        </div>
        {edit === 'add' && editor()}
        {message && <small role="status">{message}</small>}
        {!groups.size && (
          <small>
            {query
              ? 'No matching logins.'
              : 'Add a login or import your Brave or Chrome password CSV.'}
          </small>
        )}
        {[...groups.keys()].sort().map((origin) => {
          const accounts = groups.get(origin)!
          return (
            <div key={origin}>
              <button
                className="loginSite"
                aria-expanded={site === origin}
                onClick={() => {
                  open(site === origin ? '' : origin)
                  select('')
                  ask('')
                }}
              >
                <KeyRound />
                <span>{origin.slice(8)}</span>
                {accounts.length > 1 && <small>{accounts.length} accounts</small>}
                <ChevronRight />
              </button>
              {site === origin &&
                accounts.map((row) => (
                  <div key={row.id} className="loginEntry">
                    <b>{row.username || 'No username'}</b>
                    <div className="prefRow">
                      <button disabled={busy} onClick={() => void run('Reveal', { id: row.id })}>
                        Show password
                      </button>
                      <button onClick={() => select(row.id)}>Change password</button>
                      {remove(row.id)}
                    </div>
                    {edit === row.id && editor(row)}
                  </div>
                ))}
            </div>
          )
        })}
      </article>
      <article>
        <label>
          <input
            type="checkbox"
            checked={enabled}
            disabled={busy}
            onChange={(e) => void run('Toggle', { enabled: e.target.checked })}
          />
          Suggest saved logins on matching HTTPS sites
        </label>
        <small>
          Choose an account in a sign-in field to fill it. Logins are encrypted for your Windows
          user. Use Windows Hello to reveal, edit, export or delete logins. If Hello is not
          configured, you will be asked to create a separate password manager passphrase.
        </small>
        <div className="prefRow">
          <button disabled={busy} onClick={() => void run('Import')}>
            <Upload />
            Import passwords
          </button>
          {!!rows.length && (
            <button disabled={busy} onClick={() => void run('Export')}>
              <Download />
              Export passwords
            </button>
          )}
          {!!rows.length && remove('all')}
        </div>
        <small>
          Imports skip existing accounts, insecure URLs and empty passwords. Cookies and passkeys
          are separate.
        </small>
      </article>
    </>
  )
}
