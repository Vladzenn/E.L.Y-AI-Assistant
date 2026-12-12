import { Microphone, VoiceStatus } from './dictation'
import { useEffect, useRef, useState } from 'react'
import { Virtuoso, type VirtuosoHandle } from 'react-virtuoso'
import Markdown from 'react-markdown'
import gfm from 'remark-gfm'
import {
  ArrowUp,
  ArrowDown,
  Paperclip,
  Square,
  Terminal,
  FileCode2,
  Globe,
  Wrench,
  ChevronRight,
  Copy,
  X,
  FolderOpen,
  ChevronDown,
  Brain,
  Box,
  Zap,
  LoaderCircle,
  ShieldCheck,
  MessageSquare,
  Check,
  File,
  CornerDownLeft,
} from 'lucide-react'
import { host, type Row } from './client'
import {
  state as s,
  pref,
  save,
  now,
  older,
  refresh,
  choose,
  selected,
  folder,
  run,
  send,
  locked,
  interrupt,
  respond,
  fail,
  resume,
  recentHere,
  currentProject,
} from './store'
import { requestText } from './events'
export const base = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() || path
export function CopyButton({ text }: { text: string }) {
  const [ok, set] = useState(false)
  return (
    <button
      title="Copy"
      onClick={() =>
        run(
          host('copy', text).then(() => {
            set(true)
            setTimeout(() => set(false), 1200)
          }),
        )
      }
    >
      {ok ? <Check /> : <Copy />}
    </button>
  )
}
function Rich({ text }: { text: string }) {
  return (
    <Markdown
      remarkPlugins={[gfm]}
      components={{
        img: ({ alt }) => <span>{alt}</span>,
        a: ({ href, children }) => (
          <span className="link" title={href}>
            {children}
            {href && <CopyButton text={href} />}
          </span>
        ),
        pre: ({ children }) => (
          <section className="code">
            <button
              title="Copy code"
              onClick={(e) => run(host('copy', e.currentTarget.nextElementSibling?.textContent))}
            >
              <Copy />
            </button>
            <pre>{children}</pre>
          </section>
        ),
      }}
    >
      {text}
    </Markdown>
  )
}
function Diff({ text }: { text: string }) {
  return (
    <pre>
      {text.split('\n').map((l, i) => (
        <div key={i} className={l.startsWith('+') ? 'add' : l.startsWith('-') ? 'del' : ''}>
          {l || ' '}
        </div>
      ))}
    </pre>
  )
}
const json = (x: any) => JSON.stringify(x, null, 2)
function Entry({ i }: { i: Row }) {
  const user = i.type === 'userMessage'
  if (user || i.type === 'agentMessage') {
    const text = user
      ? (i.content || []).map((c: Row) => c.text || c.path || c.name || '[Image]').join('\n')
      : i.text || ''
    return (
      <article className={user ? 'you' : 'agent'}>
        <header>
          {user ? 'You' : 'E.L.Y'}
          {i.phase === 'commentary' && <small>Progress</small>}
          <CopyButton text={text} />
        </header>
        {user ? <div className="plain">{text}</div> : <Rich text={text} />}
      </article>
    )
  }
  const cmd = i.type === 'commandExecution',
    edit = i.type === 'fileChange',
    search = i.type === 'webSearch'
  const Icon = cmd
    ? Terminal
    : edit
      ? FileCode2
      : search
        ? Globe
        : i.type === 'reasoning'
          ? Brain
          : Wrench
  const label = cmd
    ? i.command
    : edit
      ? 'File changes · ' + i.changes?.map((f: Row) => base(f.path)).join(', ')
      : search
        ? 'Search · ' + i.query
        : i.tool
          ? [i.server, i.tool].filter(Boolean).join(' / ')
          : (
              {
                reasoning: 'Reasoning summary',
                diff: 'Turn diff',
                tasks: 'Work plan',
                contextCompaction: 'Context compacted',
                question: i.text,
                decision: i.text,
                warning: i.text,
              } as Row
            )[i.type] || i.type
  if (i.type === 'reasoning' && !i.summary?.length) return null
  return (
    <details
      className={'event ' + (i.status === 'failed' || i.type === 'warning' ? 'warn' : '')}
      open={i.expanded}
      onToggle={(e) => {
        i.expanded = e.currentTarget.open
      }}
    >
      <summary>
        <ChevronRight />
        <Icon />
        <span>{label}</span>
        {!i.completed ? (
          <LoaderCircle className="spin" />
        ) : (
          <small>{i.exitCode != null ? 'Exit ' + i.exitCode : i.status}</small>
        )}
      </summary>
      {cmd ? (
        <>
          <pre>
            {i.cwd}
            {'\n'}
            {i.command}
          </pre>
          <pre>{i.aggregatedOutput}</pre>
        </>
      ) : edit ? (
        <>
          {i.changes?.map((f: Row, n: number) => (
            <section key={n}>
              <b>
                {f.kind?.type} · {f.path}
              </b>
              <Diff text={f.diff || ''} />
            </section>
          ))}
          {i.output && <pre>{i.output}</pre>}
        </>
      ) : i.diff ? (
        <Diff text={i.diff} />
      ) : i.type === 'reasoning' ? (
        <Rich text={i.summary.join('\n')} />
      ) : i.type === 'plan' ? (
        <Rich text={i.text} />
      ) : (
        <pre>{json(i.details || i)}</pre>
      )}
    </details>
  )
}
function Approval({ x }: { x: Row }) {
  const p = x.params,
    form = x.method === 'mcpServer/elicitation/request'
  const [values, set] = useState<Row>({})
  const [data, input] = useState('{}')
  const change = (k: string, v: string) => set({ ...values, [k]: v })
  return (
    <div className="approval">
      <strong>
        <ShieldCheck /> {requestText(x.method, p)}
      </strong>
      {p.questions?.map((q: Row) => (
        <div key={q.id}>
          <p>
            {q.header} · {q.question}
          </p>
          {q.options?.map((o: Row) => (
            <button
              className={values[q.id] === o.label ? 'chosen' : ''}
              title={o.description}
              key={o.label}
              onClick={() => change(q.id, o.label)}
            >
              {o.label}
            </button>
          ))}
          <input
            placeholder="Your answer"
            type={q.isSecret ? 'password' : 'text'}
            value={values[q.id] || ''}
            onChange={(e) => change(q.id, e.target.value)}
          />
        </div>
      ))}
      {!p.questions && (
        <pre>
          {[
            p.command,
            p.cwd,
            json(
              p.permissions ||
                p.requestedSchema ||
                p.changes ||
                p.networkApprovalContext ||
                s.items.findLast((i) => i.id === p.itemId)?.changes ||
                p,
            ),
          ]
            .filter(Boolean)
            .join('\n')}
        </pre>
      )}
      {form && p.mode !== 'url' && (
        <textarea value={data} onChange={(e) => input(e.target.value)} aria-label="MCP response JSON" />
      )}
      <footer>
        <button onClick={() => respond(x, false)}>Decline</button>
        <button
          className="primary"
          disabled={p.questions?.some((q: Row) => !values[q.id]) || p.mode === 'url'}
          onClick={() => {
            try {
              respond(x, true, form ? JSON.parse(data) : values)
            } catch (e) {
              fail(e)
            }
          }}
        >
          {p.questions || form ? 'Submit' : p.permissions ? 'Allow for turn' : 'Allow once'}
        </button>
      </footer>
    </div>
  )
}
function Welcome() {
  const recent = recentHere()
  return (
    <div className="welcome">
      <div className="promptMark">
        <Terminal />
      </div>
      <h1>{pref.cwd ? 'What’s next?' : 'Start with a project'}</h1>
      <p>
        {pref.cwd
          ? 'Ask E.L.Y to explore, build, or debug in ' +
            (currentProject()?.name || base(pref.cwd)) +
            '.'
          : 'Choose a local folder to work in with Codex.'}
      </p>
      <button className="outline" onClick={() => run(folder())}>
        <FolderOpen />
        {pref.cwd ? 'Switch project' : 'Open project'}
        <span>Ctrl O</span>
      </button>
      {recent.length > 0 && (
        <div className="recent">
          <label>Recent conversations</label>
          {recent.slice(0, 3).map((t) => (
            <button disabled={locked()} key={t.id} onClick={() => run(resume(t.id))}>
              <MessageSquare />
              <span>{t.name || t.preview || 'Untitled'}</span>
              <small>
                {new Date(t.updatedAt * 1000).toLocaleDateString(undefined, {
                  day: 'numeric',
                  month: 'short',
                })}
              </small>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
function Picker({
  title,
  value,
  options,
  change,
  icon,
}: {
  title: string
  value: string
  options: [string, string][]
  change: (x: string) => void
  icon: React.ReactNode
}) {
  return (
    <label className="picker" title={title}>
      {icon}
      <span>{options.find((x) => x[0] === value)?.[1] || value}</span>
      <ChevronDown />
      <select aria-label={title} value={value} onChange={(e) => change(e.target.value)}>
        {options.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  )
}
function Composer() {
  const m = selected()
  const area = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = area.current!
    el.style.height = 'auto'
    el.style.height = el.scrollHeight + 'px'
  }, [s.draft])
  function attach() {
    run(
      host('files').then((paths) => {
        if (paths) s.files = [...new Set([...s.files, ...paths])]
        refresh()
      }),
    )
  }
  return (
    <section className="composer">
      <VoiceStatus />
      {s.files.length > 0 && (
        <div className="files">
          {s.files.map((f) => (
            <button
              key={f}
              title={f}
              onClick={() => {
                s.files = s.files.filter((x) => x !== f)
                refresh()
              }}
            >
              <File />
              {base(f)}
              <X />
            </button>
          ))}
        </div>
      )}
      <textarea
        id="draft"
        ref={area}
        placeholder="Ask E.L.Y anything…"
        aria-label="Message"
        value={s.draft}
        disabled={s.loading || !!s.talkStage}
        onChange={(e) => {
          s.draft = e.target.value
          now()
        }}
        onKeyDown={(e) => {
          if (
            e.key === 'Enter' &&
            !e.shiftKey &&
            !e.nativeEvent.isComposing &&
            (pref.sendEnter || e.ctrlKey)
          ) {
            e.preventDefault()
            run(send())
          }
        }}
      />
      <footer>
        <button disabled={!!s.talkStage} onClick={attach} title="Attach images or reference local files">
          <Paperclip />
        </button>
        {m && (
          <>
            <Picker
              icon={<Box />}
              title="Model"
              options={s.models.map((x) => [x.model, x.displayName || x.model])}
              value={pref.model}
              change={(x) => choose(x)}
            />
            <Picker
              icon={<Brain />}
              title="Reasoning effort"
              options={m.supportedReasoningEfforts.map((x: Row) => [
                x.reasoningEffort,
                x.reasoningEffort,
              ])}
              value={pref.effort}
              change={(x) => save({ effort: x })}
            />
            {!!m.serviceTiers?.length && (
              <Picker
                icon={<Zap />}
                title="Speed"
                options={[
                  ['', 'Standard'],
                  ...m.serviceTiers.map((x: Row): [string, string] => [x.id, x.name]),
                ]}
                value={pref.speed}
                change={(x) => save({ speed: x })}
              />
            )}
          </>
        )}
        <Microphone />
        {s.busy ? (
          <button
            className="primary send"
            title="Interrupt Codex"
            disabled={!s.turn}
            onClick={() => run(interrupt())}
          >
            <Square />
          </button>
        ) : (
          <button
            className="primary send"
            title="Send message"
            disabled={!s.online || locked() || (!s.draft.trim() && !s.files.length)}
            onClick={() => run(send())}
          >
            <ArrowUp />
          </button>
        )}
      </footer>
    </section>
  )
}
export function Workspace() {
  const list = useRef<VirtuosoHandle>(null)
  const [bottom, set] = useState(true)
  useEffect(() => {
    if (!bottom || !s.busy) return
    const el = document.querySelector('.log [data-testid="virtuoso-item-list"]')
    if (!el) return
    const observer = new ResizeObserver(() =>
      list.current?.scrollToIndex({ index: 'LAST', align: 'end' }),
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [bottom, s.busy, s.thread])
  return (
    <main>
      {s.older && (
        <button disabled={locked()} onClick={() => run(older())}>
          Load earlier turns
        </button>
      )}
      <div className="log">
        {s.items.length ? (
          <Virtuoso
            key={s.thread}
            ref={list}
            data={s.items.slice()}
            initialTopMostItemIndex={{ index: s.items.length - 1, align: 'end' }}
            atBottomStateChange={set}
            followOutput={(at) => (at ? 'auto' : false)}
            increaseViewportBy={350}
            computeItemKey={(_, i) => i.key}
            itemContent={(_, i) => (
              <div className="entry">
                <Entry i={i} />
              </div>
            )}
          />
        ) : (
          <Welcome />
        )}
        {!bottom && s.items.length > 0 && (
          <button
            className="down"
            title="Latest"
            onClick={() => list.current?.scrollToIndex({ index: 'LAST', align: 'end' })}
          >
            <ArrowDown />
          </button>
        )}
      </div>
      <div className="dock">
        {s.busy && (
          <div className="running">
            <LoaderCircle className="spin" />
            {s.phase}…
          </div>
        )}
        {s.error && (
          <div className="error">
            <span>{s.error}</span>
            <button
              onClick={() => {
                s.error = ''
                refresh()
              }}
            >
              <X />
            </button>
          </div>
        )}
        {s.requests[0] && <Approval key={s.requests[0].id} x={s.requests[0]} />}
        <Composer />
        <footer className="meta">
          <span>
            <ShieldCheck />
            {s.policy || 'Codex permissions'}
          </span>
          {s.usage?.modelContextWindow && (
            <span>
              {Math.round((s.usage.last.totalTokens / s.usage.modelContextWindow) * 100)}% context
            </span>
          )}
          <span>
            <CornerDownLeft />
            {pref.sendEnter ? 'Enter' : 'Ctrl Enter'} to send
          </span>
        </footer>
      </div>
    </main>
  )
}
