import { useEffect, useRef, useState } from 'react'
import {
  Box,
  GitPullRequest,
  Blocks,
  RefreshCw,
  X,
  ArrowLeft,
  ExternalLink,
  ChevronRight,
  Search,
} from 'lucide-react'
import { host, rpc, type Row } from './client'
import { folder, locked, pref, state as s, refresh, startReview } from './store'
import './codexSections.css'

const sections = { Space: Box, 'Code Review': GitPullRequest, Plugins: Blocks }
type Section = keyof typeof sections
export function CodexSections({ closeDrawer }: { closeDrawer: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null)
  const [section, show] = useState<Section | null>(null)
  function close() {
    dlg.current?.close()
    closeDrawer()
  }
  return (
    <>
      <nav className="codexSections">
        {(Object.keys(sections) as Section[]).map((name) => {
          const Icon = sections[name]
          return (
            <button
              key={name}
              onClick={() => {
                show(name)
                dlg.current?.showModal()
              }}
            >
              <Icon />
              {name}
            </button>
          )
        })}
      </nav>
      <dialog
        ref={dlg}
        className="codexDialog"
        aria-label={section || 'Tools'}
        onClose={() => show(null)}
      >
        <header>
          <strong>{section}</strong>
          <button title="Close section" onClick={() => dlg.current?.close()}>
            <X />
          </button>
        </header>
        {section &&
          (!s.online ? (
            <p>Connect to Codex to use {section}.</p>
          ) : section === 'Code Review' ? (
            <Review close={close} />
          ) : section === 'Plugins' ? (
            <Catalog close={close} />
          ) : (
            <Spaces />
          ))}
      </dialog>
    </>
  )
}
function Review({ close }: { close: () => void }) {
  const [type, select] = useState('uncommittedChanges'),
    [value, edit] = useState(''),
    [error, warn] = useState('')
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        const text = value.trim()
        const target =
          type === 'baseBranch'
            ? { type, branch: text }
            : type === 'commit'
              ? { type, sha: text, title: null }
              : type === 'custom'
                ? { type, instructions: text }
                : { type }
        try {
          await startReview(target)
          close()
        } catch (e) {
          warn(String(e))
        }
      }}
    >
      {pref.cwd ? (
        <p>{pref.cwd}</p>
      ) : (
        <button
          type="button"
          disabled={locked()}
          onClick={() => folder().catch((e) => warn(String(e)))}
        >
          Open a project
        </button>
      )}
      <label>
        Review target
        <select
          value={type}
          onChange={(e) => {
            select(e.target.value)
            edit('')
          }}
        >
          <option value="uncommittedChanges">Uncommitted changes</option>
          <option value="baseBranch">Compare against a branch</option>
          <option value="commit">Single commit</option>
          <option value="custom">Custom instructions</option>
        </select>
      </label>
      {type !== 'uncommittedChanges' && (
        <input
          aria-label="Review details"
          required
          placeholder={
            type === 'commit'
              ? 'Commit SHA'
              : type === 'baseBranch'
                ? 'Base branch'
                : 'What should Codex check?'
          }
          value={value}
          onChange={(e) => edit(e.target.value)}
        />
      )}
      <p>
        Findings appear in the current conversation. A review counts toward your Codex usage limit.
      </p>
      {error && <p role="alert">{error}</p>}
      <button
        className="accent"
        disabled={locked() || !pref.cwd || (type !== 'uncommittedChanges' && !value.trim())}
      >
        <GitPullRequest />
        Start review
      </button>
    </form>
  )
}
function Filter({
  text,
  set,
  placeholder,
}: {
  text: string
  set: (v: string) => void
  placeholder: string
}) {
  return (
    <label className="catalogFilter">
      <Search />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={text}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )
}
function Catalog({ close }: { close: () => void }) {
  const [skills, tab] = useState(false),
    [list, set] = useState<Row[]>([]),
    [term, search] = useState(''),
    [version, reload] = useState(0)
  const [busy, wait] = useState(true),
    [note, status] = useState(''),
    [choice, ask] = useState<Row | null>(null)
  useEffect(() => {
    let active = true
    const cwds = pref.cwd ? [pref.cwd] : []
    wait(true)
    set([])
    async function load() {
      if (skills) {
        const r = await rpc('skills/list', { cwds, forceReload: version > 0 })
        return r.data.flatMap((d: Row) => d.skills)
      }
      const r = await rpc('plugin/list', { cwds, forceRefetch: version > 0 })
      if (active && r.marketplaceLoadErrors?.length)
        status('Some catalogs failed to load. Refresh to retry.')
      return r.marketplaces.flatMap((m: Row) =>
        m.plugins.map((p: Row) => ({ ...p, market: m.name, location: m.path })),
      )
    }
    load()
      .then((rows) => {
        if (active) set(rows)
      })
      .catch((e) => {
        if (active) status(String(e))
      })
      .finally(() => {
        if (active) wait(false)
      })
    return () => {
      active = false
    }
  }, [version, skills])
  async function install(p: Row) {
    wait(true)
    ask(null)
    try {
      const r = await rpc('plugin/install', {
        pluginName: p.name,
        ...(p.location ? { marketplacePath: p.location } : { remoteMarketplaceName: p.market }),
      })
      status(
        r.appsNeedingAuth?.length
          ? 'Connect ' +
              r.appsNeedingAuth.map((a: Row) => a.name).join(', ') +
              ' in your account to finish setup.'
          : 'Installed ' + p.name,
      )
      reload((v) => v + 1)
    } catch (e) {
      status(String(e))
      wait(false)
    }
  }
  const results = list.filter((p) =>
    [p.name, p.interface?.displayName, p.description, p.interface?.shortDescription, p.market]
      .join(' ')
      .toLowerCase()
      .includes(term.toLowerCase()),
  )
  return (
    <>
      <div className="catalogBar">
        {['Plugins', 'Skills'].map((name, i) => (
          <button
            key={name}
            aria-pressed={skills === !!i}
            onClick={() => {
              tab(!!i)
              search('')
              status('')
              ask(null)
            }}
          >
            {name}
          </button>
        ))}
        <div className="spacer" />
        <button
          title="Refresh catalog"
          disabled={busy}
          onClick={() => {
            status('')
            reload((v) => v + 1)
          }}
        >
          <RefreshCw />
        </button>
      </div>
      <Filter text={term} set={search} placeholder={skills ? 'Search skills' : 'Search plugins'} />
      {note && <p role="status">{note}</p>}
      {choice ? (
        <section>
          <strong>Install {choice.interface?.displayName || choice.name}?</strong>
          <p>
            {choice.market} / {choice.interface?.developerName || choice.name}
          </p>
          <p>{choice.interface?.longDescription || choice.interface?.shortDescription}</p>
          <div className="catalogBar">
            <button onClick={() => ask(null)}>Cancel</button>
            <button className="accent" onClick={() => install(choice)}>
              Install plugin
            </button>
          </div>
        </section>
      ) : (
        <div className="catalogList">
          {busy ? (
            <p>Loading catalog...</p>
          ) : results.length === 0 ? (
            <p>No matching entries.</p>
          ) : (
            results.map((p, i) => (
              <article key={i}>
                {skills ? <Box /> : <Blocks />}
                <div>
                  <strong>{p.interface?.displayName || p.name}</strong>
                  <small>
                    {p.interface?.shortDescription ||
                      p.shortDescription ||
                      p.description ||
                      p.market}
                  </small>
                </div>
                {skills ? (
                  <button
                    disabled={!p.enabled}
                    onClick={() => {
                      s.draft += (s.draft ? ' ' : '') + '$' + p.name + ' '
                      refresh()
                      close()
                    }}
                  >
                    {p.enabled ? 'Insert' : 'Disabled'}
                  </button>
                ) : p.installed ? (
                  <small>{p.enabled ? 'Installed' : 'Disabled'}</small>
                ) : p.availability === 'DISABLED_BY_ADMIN' ||
                  p.installPolicy === 'NOT_AVAILABLE' ||
                  p.mustShowInstallationInterstitial ? (
                  <small>Restricted</small>
                ) : (
                  <button onClick={() => ask(p)}>Add</button>
                )}
              </article>
            ))
          )}
        </div>
      )}
    </>
  )
}

function Spaces() {
  const [space, select] = useState<Row | null>(null),
    [rows, set] = useState<Row[]>([]),
    [term, search] = useState(''),
    [cursor, next] = useState(''),
    [version, reload] = useState(0)
  const [busy, wait] = useState(true),
    [error, warn] = useState('')
  const thread = useRef<Promise<string> | null>(null)
  useEffect(
    () => () => {
      thread.current?.then((threadId) => rpc('thread/unsubscribe', { threadId })).catch(() => {})
    },
    [],
  )
  async function fetchList(page = '', active = () => true) {
    wait(true)
    warn('')
    try {
      const threadId =
        s.thread ||
        (await (thread.current ??= rpc('thread/start', {
          ephemeral: true,
          cwd: pref.cwd || undefined,
        }).then((r) => r.thread.id)))
      const r = await rpc('mcpServer/tool/call', {
        threadId,
        server: 'codex_apps',
        tool: space ? 'chatgpt_space_list_pages' : 'chatgpt_space_list_spaces',
        arguments: {
          limit: 40,
          ...(space ? { space_id: space.id } : {}),
          ...(page ? { cursor: page } : {}),
        },
      })
      if (!active()) return
      const text = r.content?.find((c: Row) => c.type === 'text')?.text
      if (r.isError) throw Error(text || 'Space is unavailable for this account.')
      const data = r.structuredContent ?? JSON.parse(text || '{}')
      if (!Array.isArray(data.items))
        throw Error(data.error?.message || 'No Space connection. Check your account access.')
      set((old) => (page ? [...old, ...data.items] : data.items))
      next(data.next_cursor || '')
    } catch (e) {
      if (active()) warn(String(e))
    } finally {
      if (active()) wait(false)
    }
  }
  useEffect(() => {
    let live = true
    set([])
    next('')
    search('')
    void fetchList('', () => live)
    return () => {
      live = false
    }
  }, [space, version])
  const results = rows.filter((r) =>
    (r.name || r.title || 'Untitled').toLowerCase().includes(term.toLowerCase()),
  )
  return (
    <>
      <div className="catalogBar">
        {space ? (
          <button disabled={busy} onClick={() => select(null)}>
            <ArrowLeft />
            {space.name}
          </button>
        ) : (
          <strong>ChatGPT spaces</strong>
        )}
        <div className="spacer" />
        <button title="Refresh Space" disabled={busy} onClick={() => reload((v) => v + 1)}>
          <RefreshCw />
        </button>
      </div>
      <Filter text={term} set={search} placeholder={space ? 'Filter pages' : 'Filter spaces'} />
      {error && <p role="alert">{error}</p>}
      <div className="catalogList">
        {results.map((r) => (
          <button
            className="spaceEntry"
            key={r.id || r.page_id}
            disabled={busy}
            onClick={() => {
              if (!space) select(r)
              else if (/^https:\/\//i.test(r.url))
                host('openLink', r.url).catch((e) => warn(String(e)))
            }}
          >
            <Box />
            <span>{r.name || r.title || 'Untitled'}</span>
            {space ? <ExternalLink /> : <ChevronRight />}
          </button>
        ))}
        {busy ? (
          <p>Loading...</p>
        ) : cursor ? (
          <button onClick={() => fetchList(cursor)}>Load more</button>
        ) : !results.length && !error ? (
          <p>No matching entries.</p>
        ) : null}
      </div>
    </>
  )
}
