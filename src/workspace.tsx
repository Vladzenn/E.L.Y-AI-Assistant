import { memo } from 'react'
import {localPath,picture,showImage} from './imageViewer'
import math from 'remark-math'
import katex from 'rehype-katex'
import 'katex/dist/katex.min.css'
import { droppedFiles } from './client'
import { readArtwork } from './artwork'
import { Microphone, VoiceStatus } from './dictation'
import { useEffect, useRef, useState } from 'react'
import { Virtuoso, type VirtuosoHandle } from 'react-virtuoso'
import Markdown from 'react-markdown'
import { localFileUrl, windowsPath } from './fileLinks'
import gfm from 'remark-gfm'
import {
  Send,
  ArrowDown,
  ScanLine,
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
import { host, rpc, isGeneratedPath, type Row } from './client'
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
  canSend,
  toggleReview,
  cancelResume,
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
export const Rich = memo(function Rich({ text }: { text: string }) {
  return (
    <Markdown
      remarkPlugins={[gfm,math]} rehypePlugins={[[katex,{trust:false,strict:false,maxExpand:400,maxSize:20}]]}
      urlTransform={(url) => /^https?:\/\//i.test(url) ? url : localFileUrl(url, pref.cwd) ?? ''}
      components={{
        img: ({alt,src})=>typeof src==="string"&&picture(src)?<button className="pictureLink" onClick={()=>showImage(src)}>{alt||"View image"}</button>:<span>{alt}</span>,
        a: ({ href, children }) => {
          if (!href) return children
          const path = localPath.test(href) ? windowsPath(href) : undefined
          return (
            <span className="link" title={path ?? href}>
              <a
                href={href}
                title={picture(href) ? 'Preview image' : path ? 'Open · ' + path : href}
                onClick={(event) => {
                  event.preventDefault()
                  if(picture(href))showImage(href)
                  else if (path) run(host('openLocalFile', path))
                  else run(host('openLink', href))
                }}
              >
                {children}
              </a>
              <CopyButton text={path ?? href} />
            </span>
          )
        },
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
})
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

function GeneratedImage({ i }: { i: Row }) {
  const viewer = useRef<HTMLDialogElement>(null)
  const [src, setSrc] = useState('')
  const [error, setError] = useState(false)
  const path = typeof i.savedPath === 'string' && isGeneratedPath(i.savedPath) ? i.savedPath : ''
  useEffect(() => {
    let active = true
    setError(false)
    setSrc('')
    if (!i.completed) return
    readArtwork(i)
      .then((url) => {
        if (active) {
          if (url) setSrc(url)
          else setError(true)
        }
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [i.completed, i.result, path])
  return (
    <article className="agent generated">
      <header>
        Generated image
        {path && (
          <button
            title="Show generated image in Explorer"
            onClick={() => run(host('openLink', path))}
          >
            <FolderOpen />
          </button>
        )}
      </header>
      {i.failure || i.status === 'failed' ? (
        <small>Image generation failed. {i.failure?.message}</small>
      ) : error ? (
        <small>Image preview unavailable. The image data or saved file is missing.</small>
      ) : src ? (
        <>
          <button
            className="thumbnail"
            title="Enlarge generated image"
            onClick={() => viewer.current?.showModal()}
          >
            <img alt="Generated image" src={src} onError={() => setError(true)} />
          </button>
          <dialog
            ref={viewer}
            className="imageViewer"
            aria-label="Generated image"
            onClick={(e) => {
              if (e.target === viewer.current) viewer.current.close()
            }}
          >
            <button title="Close image" onClick={() => viewer.current?.close()}>
              <X />
            </button>
            <img
              alt="Full size generated image"
              src={src}
              onClick={(e) => e.currentTarget.classList.toggle('zoom')}
            />
          </dialog>
        </>
      ) : (
        <small>{i.completed ? 'Loading image…' : 'Generating image…'}</small>
      )}
    </article>
  )
}
function TranscriptImage({ path, attachment = false }: { path: string; attachment?: boolean }) {
  const [src, load] = useState('')
  const [failed, fail] = useState(false)
  useEffect(() => {
    let live = true
    if (path.startsWith('data:image/')) load(path)
    else if (localPath.test(path) && picture(path)) {
      void host('previewPicture', path.split(/[?#]/)[0])
        .then((value) => {
          if (live && value?.startsWith('data:image/')) load(value)
          else if (live) fail(true)
        })
        .catch(() => { if (live) fail(true) })
    } else fail(true)
    return () => { live = false }
  }, [path])
  if (failed) return <small role="status">Image preview unavailable{attachment && localPath.test(path) ? ' \u00b7 ' + path : '.'}</small>
  if (!src) return <small>Loading image&hellip;</small>
  return (
    <button className="logPicture" title={attachment ? 'Preview attachment' : 'Enlarge viewed image'}
      onClick={() => showImage(path)}>
      <img className={attachment ? 'sentImage' : 'viewedImage'} alt={attachment ? 'Attached image' : base(path)}
        src={src} onError={() => fail(true)} />
    </button>
  )
}

function ImageViewEntry({ item }: { item: Row }) {
  const [open, setOpen] = useState(!!item.expanded)
  const path = String(item.path || item.details?.path || '')
  return (
    <details className="event imageLog" open={open} onToggle={(e) => {
      if (e.target !== e.currentTarget) return
      item.expanded = e.currentTarget.open
      setOpen(item.expanded)
    }}>
      <summary><ChevronRight /><ScanLine /><span>imageView &middot; {base(path)}</span>
        {!item.completed && <LoaderCircle className="spin" />}
      </summary>
      {open && <>
        <TranscriptImage key={path} path={path} />
        <div className="viewedPath">
          <code>{path}</code>
          {localPath.test(path) && picture(path) &&
            <button title="Show viewed image in Explorer" onClick={() => run(host('openLink',path))}><FolderOpen /></button>}
        </div>
        <details><summary>Raw details</summary><pre>{json(item.details || item)}</pre></details>
      </>}
    </details>
  )
}

function Entry({ i }: { i: Row }) {
  const [expanded, setExpanded] = useState(!!i.expanded)
  if(i.type==='exitedReviewMode'||i.type==='enteredReviewMode')return <article className="agent"><header>{i.type==='exitedReviewMode'?'Review findings':'Code review'}</header><Rich text={i.review||''}/></article>
  if (i.type === 'imageView') return <ImageViewEntry key={i.key || i.id} item={i} />
  if (i.type === 'imageGeneration') return <GeneratedImage i={i} />
  const user = i.type === 'userMessage'
  if (user || i.type === 'agentMessage') {
    const text = user
      ? (i.content || []).filter((c: Row) => c.type !== 'image' && c.type !== 'localImage')
          .map((c: Row) => c.text || c.path || c.name).filter(Boolean).join('\n')
      : i.text || ''
    return (
      <article className={user ? 'you' : 'agent'}>
        <header>
          {user ? 'You' : 'E.L.Y'}
          {i.phase === 'commentary' && <small>Progress</small>}
          {text && <CopyButton text={text} />}
        </header>
        {user &&
          i.content?.map((part: Row, index: number) =>
            part.type === 'image' || part.type === 'localImage' ? (
              <TranscriptImage key={index + ':' + (part.path || part.url?.slice(-48) || '')}
                path={part.path || part.url || ''} attachment />
            ) : null,
          )}
        {user ? (text && <div className="plain">{text}</div>) : <Rich text={text} />}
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
      open={expanded}
      onToggle={(e) => {
        i.expanded = e.currentTarget.open
        setExpanded(i.expanded)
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
      {!expanded ? null : cmd ? (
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
function Questions({ x }: { x: Row }) {
  const questions: Row[] = x.params.questions
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const complete = questions.every(q => answers[q.id]?.trim())
  return (
    <form className="approval questions" aria-label="Questions from Codex" onSubmit={event => {
      event.preventDefault()
      if (complete) respond(x, true, answers)
    }}>
      <div className="approvalDetails">
        {questions.map(q => (
          <fieldset key={q.id}>
            <legend>{q.header}</legend>
            <p>{q.question}</p>
            {q.options?.map((option: Row) => (
              <button type="button" key={option.label}
                aria-pressed={answers[q.id] === option.label}
                onClick={() => setAnswers({ ...answers, [q.id]: option.label })}>
                <b>{option.label}</b>
                {option.description && <small>{option.description}</small>}
              </button>
            ))}
            <input
              aria-label={q.question}
              placeholder={q.options?.length ? 'Or type your own answer' : 'Type your answer'}
              type={q.isSecret ? 'password' : 'text'}
              autoComplete="off"
              value={answers[q.id] ?? ''}
              onFocus={event => event.target.select()}
              onChange={event => setAnswers({ ...answers, [q.id]: event.target.value })}
            />
          </fieldset>
        ))}
      </div>
      <footer>
        <button type="button" onClick={() => respond(x, false)}>Skip</button>
        <button className="primary" disabled={!complete}>Submit</button>
      </footer>
    </form>
  )
}
function Approval({ x }: { x: Row }) {
  return x.method === 'item/tool/requestUserInput' ? <Questions x={x} /> : <Permission x={x} />
}
function Permission({ x }: { x: Row }) {
  const p = x.params,
    form = x.method === 'mcpServer/elicitation/request',
    confirmOnly = form && p.mode !== 'url' && p.requestedSchema?.type === 'object' &&
      Object.keys(p.requestedSchema.properties || {}).length === 0 && !p.requestedSchema.required?.length
  const [data, input] = useState('{}')
  return (
    <div className="approval">
      <div className="approvalDetails">
        <strong>
          <ShieldCheck /> {requestText(x.method, p)}
        </strong>
        {!confirmOnly && (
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
        {form && !confirmOnly && p.mode !== 'url' && (
          <textarea
            value={data}
            onChange={(e) => input(e.target.value)}
            aria-label="MCP response JSON"
          />
        )}
      </div>
      <footer>
        <button onClick={() => respond(x, false)}>Decline</button>
        <button
          className="primary"
          disabled={p.mode === 'url'}
          onClick={() => {
            try {
              respond(x, true, form ? JSON.parse(data) : {})
            } catch (e) {
              fail(e)
            }
          }}
        >
          {confirmOnly ? 'Allow once' : form ? 'Submit' : p.permissions ? 'Allow for turn' : 'Allow once'}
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
export function Picker({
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
export function readPasteImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const data = String(reader.result)
      if (!file.size || !data.startsWith('data:image/')) reject(Error('Empty image'))
      else resolve(data)
    }
    reader.onerror = reader.onabort = () =>
      reject(Error(reader.error?.message || 'The clipboard image could not be read.'))
    reader.readAsDataURL(file)
  })
}
async function pasteFiles(items: File[]) {
  const target = s.thread,
    folder = pref.cwd
  s.pasting++
  refresh()
  try {
    let paths: string[] = []
    const images =
      items.length > 0 && items.every((f) => /^image\/(png|jpeg|webp|gif)$/i.test(f.type))
    // Start reading every browser file before yielding the paste event.
    if (images) {
      try {
        paths = await Promise.all(items.map(readPasteImage))
      } catch (error) {
        if (items.length !== 1) throw error
      }
    }
    if (!paths.length) paths = (await host('clipboardFiles', { bitmap: items.length <= 1 })) || []
    if (!paths.length && items.length)
      throw Error('No usable image or local file. Copy it again or use the paperclip.')
    if (paths.length && target === s.thread && folder === pref.cwd) {
      s.files = [...new Set([...s.files, ...paths])]
      if (s.error.startsWith('Paste failed')) s.error = ''
    }
  } catch (error) {
    if (target === s.thread && folder === pref.cwd) {
      const reason = (error as Error)?.message
      fail(
        new Error(
          'Paste failed. ' +
            (reason && reason !== 'Error'
              ? reason
              : 'The clipboard was unavailable. Copy the image again or use the paperclip.'),
        ),
      )
    }
  } finally {
    s.pasting--
    refresh()
  }
}
function Composer() {
  const [dragging, showDrop] = useState(false)
  useEffect(() => {
    const over = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return
      e.preventDefault()
      e.dataTransfer.dropEffect = s.loading || s.talkStage ? 'none' : 'copy'
      showDrop(true)
    }
    const leave = (e: DragEvent) => { if (!e.relatedTarget) showDrop(false) }
    const drop = (e: DragEvent) => {
      showDrop(false)
      if (!e.dataTransfer?.types.includes('Files')) return
      e.preventDefault()
      if (s.loading || s.talkStage) return
      const target = s.thread, cwd = pref.cwd
      s.pasting++
      refresh()
      run(droppedFiles(Array.from(e.dataTransfer.files)).then(paths => {
        if (target === s.thread && cwd === pref.cwd) s.files = [...new Set([...s.files, ...paths])]
      }).finally(() => { s.pasting--; refresh() }))
    }
    window.addEventListener('dragover',over)
    window.addEventListener('dragleave',leave)
    window.addEventListener('drop',drop)
    return () => {
      window.removeEventListener('dragover',over)
      window.removeEventListener('dragleave',leave)
      window.removeEventListener('drop',drop)
    }
  }, [])
  const pasteKey = useRef<number | undefined>(undefined)
  useEffect(() => () => clearTimeout(pasteKey.current), [])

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
      {dragging && <strong role="status">Drop files to attach</strong>}
      {!!s.pasting && <small>Reading attachments...</small>}
      {s.files.length > 0 && (
        <div className="files">
          {s.files.map((f) => (
            <button
              key={f}
              disabled={s.loading}
              title={f.startsWith('data:image/') ? 'Remove pasted image' : f}
              onClick={() => {
                s.files = s.files.filter((x) => x !== f)
                refresh()
              }}
            >
              {f.startsWith('data:image/') ? (
                <img width="46" height="38" src={f} alt="Pasted image" />
              ) : (
                <>
                  <File />
                  {base(f)}
                </>
              )}
              <X />
            </button>
          ))}
        </div>
      )}
      <textarea
        id="draft"
        rows={1}
        ref={area}
        placeholder={s.busy ? 'Steer this task...' : 'Ask E.L.Y anything...'}
        aria-label="Message"
        onPaste={(e) => {
          clearTimeout(pasteKey.current)
          if (s.loading || s.talkStage) return
          const data = e.clipboardData
          const files = Array.from(data.files)
          if (!files.length)
            for (const item of Array.from(data.items || [])) {
              const f = item.kind === 'file' && item.getAsFile()
              if (f) files.push(f)
            }
          // Prefer editable tabular text when a spreadsheet also offers a bitmap.
          if (
            data.getData('text/plain') &&
            (!files.length || data.getData('text/html').toLowerCase().includes('<table'))
          )
            return
          if (files.length) {
            e.preventDefault()
            run(pasteFiles(files))
          } else if (data.getData('text/html')) {
            e.preventDefault()
            const template = document.createElement('template')
            template.innerHTML = data.getData('text/html')
            template.content.querySelectorAll('style,script').forEach((el) => el.remove())
            e.currentTarget.setRangeText(
              template.content.textContent || '',
              e.currentTarget.selectionStart,
              e.currentTarget.selectionEnd,
              'end',
            )
            s.draft = e.currentTarget.value
            now()
          } else run(pasteFiles([]))
        }}
        value={s.draft}
        readOnly={s.loading}
        disabled={!!s.talkStage}
        onChange={(e) => {
          s.draft = e.target.value
          now()
        }}
        onKeyDown={(e) => {
          // Explorer file drops can arrive without a DOM paste event in WebView2.
          if (
            !s.loading &&
            ((e.ctrlKey && e.key.toLowerCase() === 'v') || (e.shiftKey && e.key === 'Insert'))
          ) {
            clearTimeout(pasteKey.current)
            pasteKey.current = window.setTimeout(() => run(pasteFiles([])), 280)
          }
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
        <button
          disabled={!!s.talkStage}
          onClick={attach}
          title="Attach images or reference local files"
        >
          <Paperclip />
        </button>
        <button title="Snip screen, then paste to attach" onClick={() => run(host('screenSnip'))}>
          <ScanLine />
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
        {s.busy && (
          <button
            className="primary send"
            title="Interrupt Codex"
            disabled={!s.turn}
            onClick={() => run(interrupt())}
          >
            <Square />
          </button>
        )}
        <button
          className="primary send"
          title={s.busy ? 'Steer current task' : 'Send message'}
          disabled={!canSend() || (!s.draft.trim() && !s.files.length)}
          onClick={() => run(send())}
        >
          <Send />
        </button>
      </footer>
    </section>
  )
}
function ResetNotice({ at }: { at: number }) {
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const seconds = Math.max(0, Math.ceil((at - now) / 1000))
  const duration = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
  return (
    <div className="running resetNotice" role="status">
      <span title={new Date(at).toLocaleString()}>
        {seconds ? 'Usage limit · Resume in ' + duration : 'Checking usage reset…'}
      </span>
      <button onClick={cancelResume}>Cancel resume</button>
    </div>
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
  if (s.opening)
    return (
      <main className="threadPreview">
        <div role="status">
          <LoaderCircle className="spin" /> Opening chat…
        </div>
        {s.opening.messages.map((m: Row, i: number) => (
          <article className={m.role === 'You' ? 'you' : 'agent'} key={i}>
            <header>{m.role}</header>
            <div className="plain">{m.text}</div>
          </article>
        ))}
      </main>
    )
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
    </main>
  )
}
export function Dock() {
  return (
    <div className="dock">
      {s.busy && (
        <div className="running">
          <LoaderCircle className="spin" />
          {s.phase}…
        </div>
      )}
      {s.pendingResume && <ResetNotice at={s.pendingResume.at} />}
      {s.error && !s.pendingResume && (
        <div className="error">
          <span>
            {s.error}
            {s.error.includes('0x80045509') && (
              <button className="speechSettings" onClick={() => run(host('openSpeechSettings'))}>
                Open Speech settings
              </button>
            )}
          </span>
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
      {(!s.requests.length || !!s.talkStage) && <Composer />}
      <footer className="meta">
        <span className="permissionLabel" title={s.policy || 'Codex permissions'}>
          <ShieldCheck />
          {s.policy || 'Codex permissions'}
        </span>
        <button
          className="autoReview"
          role="switch"
          aria-label="Auto-allow"
          aria-checked={s.autoReview}
          disabled={!s.online || s.changingReview || (s.busy && !s.turn)}
          title="Automatic review for upcoming steps. Pending requests stay with their current reviewer. Sandbox limits still apply."
          onClick={() => run(toggleReview())}
        >
          <i aria-hidden="true" />
          Auto-allow {s.autoReview ? 'on' : 'off'}
        </button>
        {s.usage?.modelContextWindow && (
          <span>
            {Math.round((s.usage.last.totalTokens / s.usage.modelContextWindow) * 100)}% context
          </span>
        )}
        <span>
          <CornerDownLeft />
          {pref.sendEnter ? 'Enter' : 'Ctrl Enter'} to {s.busy ? 'steer' : 'send'}
        </span>
      </footer>
    </div>
  )
}
