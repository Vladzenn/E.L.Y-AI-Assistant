import { useState } from 'react'
import { Ellipsis, Archive, ArchiveRestore, Pencil, Trash2 } from 'lucide-react'
type Action = 'Rename' | 'Archive' | 'Restore' | 'Delete'
export function LibraryFilter({
  value,
  set,
  archived,
  toggle,
  local = false,
}: {
  value: string
  set: (v: string) => void
  archived: boolean
  toggle: (v: boolean) => void
  local?: boolean
}) {
  return (
    <section className="libraryFilter">
      <input
        type="search"
        aria-label="Search conversations"
        placeholder={local ? 'Search titles and messages' : 'Search titles'}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      <div>
        {['Active', 'Archived'].map((label, i) => (
          <button key={label} aria-pressed={archived === !!i} onClick={() => toggle(!!i)}>
            {label}
          </button>
        ))}
      </div>
    </section>
  )
}
export function Conversation({
  title,
  selected,
  disabled,
  archived = false,
  open,
  change,
  local = false,
  starred = false,
  running = false,
}: {
  title: string
  selected: boolean
  disabled: boolean
  archived?: boolean
  open: () => void
  change: (a: Action, n?: string) => void | Promise<void>
  local?: boolean
  starred?: boolean
  running?: boolean
}) {
  const [mode, set] = useState(''),
    [name, rename] = useState(title),
    [error, warn] = useState(''),
    [pending, wait] = useState(false)
  const blocked = disabled || pending
  function show(m: string) {
    set(m)
    warn('')
    rename(title)
  }
  async function apply(action: Action) {
    if (blocked) return
    wait(true)
    warn('')
    try {
      await change(action, name.trim())
      show('')
    } catch (e) {
      warn((e as Error).message || String(e))
    } finally {
      wait(false)
    }
  }
  return (
    <article
      className="conversation"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && mode) {
          e.stopPropagation()
          show('')
        }
      }}
    >
      <div className={'thread ' + (selected ? 'chosen' : '')}>
        <button disabled={disabled || archived} title={title} onClick={open}>
          {running && <i />}
          <span>
            {starred ? '♡ ' : ''}
            {title}
          </span>
        </button>
        <button
          aria-label={'Actions for ' + title}
          aria-expanded={!!mode}
          onClick={() => show(mode ? '' : 'menu')}
          disabled={pending}
        >
          <Ellipsis />
        </button>
      </div>
      {mode && (
        <div className="conversationActions">
          {mode === 'menu' ? (
            <>
              {!archived && (
                <button disabled={blocked} onClick={() => show('Rename')}>
                  <Pencil />
                  Rename
                </button>
              )}
              <button disabled={blocked} onClick={() => apply(archived ? 'Restore' : 'Archive')}>
                {archived ? (
                  <>
                    <ArchiveRestore />
                    Restore
                  </>
                ) : (
                  <>
                    <Archive />
                    Archive
                  </>
                )}
              </button>
              <button disabled={blocked} className="danger" onClick={() => show('Delete')}>
                <Trash2 />
                Delete
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void apply(mode === 'Rename' ? 'Rename' : 'Delete')
              }}
            >
              {mode === 'Rename' ? (
                <input
                  autoFocus
                  aria-label="Conversation title"
                  maxLength={160}
                  value={name}
                  onChange={(e) => rename(e.target.value)}
                />
              ) : (
                <p>
                  Permanently delete “{title}” from {local ? 'local Chat' : 'Codex'}? This cannot be
                  undone.{local ? ' Saved memories stay separate.' : ''}
                </p>
              )}
              <button type="button" disabled={pending} onClick={() => show('')}>
                Cancel
              </button>
              <button
                type="submit"
                className={mode === 'Delete' ? 'danger' : ''}
                disabled={blocked || (mode === 'Rename' && !name.trim())}
              >
                {mode === 'Rename' ? 'Save' : 'Delete permanently'}
              </button>
            </form>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </article>
  )
}
