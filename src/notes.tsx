import { useEffect, useRef, useState, useMemo } from 'react'
import { EditorView, ViewPlugin, Decoration, keymap, type DecorationSet } from '@codemirror/view'
import { EditorState, type Range } from '@codemirror/state'
import { history, historyKeymap, defaultKeymap } from '@codemirror/commands'
import { markdown, markdownKeymap } from '@codemirror/lang-markdown'
import { syntaxTree } from '@codemirror/language'
import Markdown from 'react-markdown'
import gfm from 'remark-gfm'
import { type Row } from './client'

type Jump = (link: string) => void
export function resolveNote(files: string[], current: string, link: string) {
  const base = current.split('/').slice(0, -1)
  const cleaned = link.replace(/\\/g, '/').split('#')[0]
  if (!cleaned) return current
  const parts = cleaned.startsWith('/') ? [] : [...base]
  for (const p of cleaned.split('/')) {
    if (p === '..') parts.pop()
    else if (p && p !== '.') parts.push(p)
  }
  const match = (f: string, q: string) =>
    f.toLowerCase() === q.toLowerCase() || f.toLowerCase() === q.toLowerCase() + '.md'
  const exact = files.find((f) => match(f, parts.join('/'))) || files.find((f) => match(f, cleaned))
  if (exact) return exact
  const matches = files.filter((f) => match(f.split('/').at(-1)!, cleaned))
  return matches.length === 1 ? matches[0] : undefined
}
export function Tree({ files, file, open }: { files: string[]; file: string; open: Jump }) {
  const groups = new Map<string, string[]>()
  const leaves: string[] = []
  for (const path of files) {
    const folder = path.split('/')[0]
    if (path.includes('/')) {
      if (!groups.has(folder)) groups.set(folder, [])
      groups.get(folder)!.push(path.slice(folder.length + 1))
    } else leaves.push(path)
  }
  return (
    <div className="branches">
      {[...groups].map(([key, children]) => (
        <details key={key} open>
          <summary>{key}</summary>
          <Tree
            files={children}
            file={file.startsWith(key + '/') ? file.slice(key.length + 1) : ''}
            open={(p) => open(key + '/' + p)}
          />
        </details>
      ))}
      {leaves.map((path) => (
        <button
          key={path}
          title={path}
          aria-label={path}
          aria-pressed={path === file}
          onClick={() => open(path)}
        >
          {path.replace(/\.(md|canvas)$/i, '')}
          {/\.canvas$/i.test(path) && <small>CANVAS</small>}
        </button>
      ))}
    </div>
  )
}

function decorate(view: EditorView) {
  const marks: Range<Decoration>[] = []
  const doc = view.state.doc
  const cursor = view.state.selection.main
  const hide = (from: number, to: number) => {
    if (to > from) marks.push(Decoration.replace({}).range(from, to))
  }
  const mark = (from: number, to: number, cls: string, href?: string) => {
    if (to > from)
      marks.push(
        Decoration.mark({ class: cls, attributes: href ? { 'data-jump': href } : undefined }).range(
          from,
          to,
        ),
      )
  }
  for (const span of view.visibleRanges) {
    for (let i = doc.lineAt(span.from).number; i <= doc.lineAt(span.to).number; i++) {
      const { from, to, text } = doc.line(i)
      const active = view.hasFocus && from <= cursor.to && to >= cursor.from
      const node = syntaxTree(view.state).resolveInner(to, -1)
      let code = false
      for (let parent: typeof node | null = node; parent; parent = parent.parent)
        if (/FencedCode|CodeBlock/.test(parent.name)) code = true
      if (code) {
        mark(from, to, 'noteCode')
        continue
      }
      const head = text.match(/^(#{1,6})\s+/)
      if (head) {
        marks.push(Decoration.line({ class: 'noteH h' + head[1].length }).range(from))
        if (!active) hide(from, from + head[0].length)
      }
      if (active) continue
      for (const m of text.matchAll(
        /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\[([^\]]+)\]\(([^)]+)\)|([*]{2}|__|~~|[*]|\x60)(.+?)\5|https?:\/\/[^\s<>]+/g,
      )) {
        const a = from + m.index!,
          b = a + m[0].length
        const label = m[2] || m[1] || m[3] || m[6] || m[0]
        const start = a + (m[1] ? (m[2] ? m[1].length + 3 : 2) : m[3] ? 1 : m[5]?.length || 0)
        hide(a, start)
        hide(start + label.length, b)
        if (m[5])
          mark(
            start,
            start + label.length,
            m[5] === '~~'
              ? 'noteStrike'
              : m[5] === '*'
                ? 'noteEm'
                : m[5].length === 2
                  ? 'noteBold'
                  : 'noteCode',
          )
        else mark(start, start + label.length, 'noteLink', m[1] || m[4] || m[0])
      }
    }
  }
  return Decoration.set(marks, true)
}
const live = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = decorate(view)
    }
    update(u: import('@codemirror/view').ViewUpdate) {
      if (
        u.docChanged ||
        u.viewportChanged ||
        u.selectionSet ||
        u.focusChanged ||
        syntaxTree(u.state) !== syntaxTree(u.startState)
      )
        this.decorations = decorate(u.view)
    }
  },
  { decorations: (v) => v.decorations },
)
export function Editor({
  text,
  change,
  jump,
  anchor,
}: {
  text: string
  change: Jump
  jump: Jump
  anchor: string
}) {
  const ref = useRef<HTMLDivElement>(null),
    latest = useRef(jump),
    editor = useRef<EditorView | null>(null)
  latest.current = jump
  useEffect(() => {
    const v = new EditorView({
      parent: ref.current!,
      state: EditorState.create({
        doc: text,
        extensions: [
          history(),
          markdown({ addKeymap: false }),
          keymap.of([...markdownKeymap, ...defaultKeymap, ...historyKeymap]),
          EditorView.lineWrapping,
          live,
          EditorView.contentAttributes.of({ 'aria-label': 'Edit note' }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) change(u.state.doc.toString())
          }),
          EditorView.domEventHandlers({
            mousedown: (e) => {
              const url = (e.target as HTMLElement).closest<HTMLElement>('[data-jump]')?.dataset
                .jump
              if (!url) return false
              e.preventDefault()
              latest.current(url)
              return true
            },
          }),
        ],
      }),
    })
    editor.current = v
    return () => v.destroy()
  }, [])
  useEffect(() => {
    const v = editor.current
    if (!v || !anchor) return
    for (let n = 1; n <= v.state.doc.lines; n++) {
      const line = v.state.doc.line(n)
      if (
        line.text
          .replace(/^#+\s*/, '')
          .trim()
          .toLowerCase() === anchor.toLowerCase()
      ) {
        v.dispatch({
          selection: { anchor: line.from },
          effects: EditorView.scrollIntoView(line.from, { y: 'start' }),
        })
        break
      }
    }
  }, [anchor])
  return <div className="liveNote" ref={ref} />
}
export function Reading({ text, jump }: { text: string; jump: Jump }) {
  return (
    <Markdown
      remarkPlugins={[gfm]}
      components={{
        a: ({ href, children }) => (
          <a
            href={href}
            onClick={(e) => {
              e.preventDefault()
              if (href) jump(href)
            }}
          >
            {children}
          </a>
        ),
        img: ({ alt }) => <span>{alt}</span>,
      }}
    >
      {text.replace(
        /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
        (_, link, name) => '[' + (name || link) + '](' + encodeURI(link) + ')',
      )}
    </Markdown>
  )
}

type Node = Row & { id: string; x: number; y: number; width: number; height: number; type: string }
type Board = Row & { nodes: Node[]; edges: Row[] }
export function CanvasView({ text, change, jump }: { text: string; change: Jump; jump: Jump }) {
  const data = useMemo<Board | null>(() => {
    try {
      const raw = JSON.parse(text)
      if (
        !raw ||
        typeof raw !== 'object' ||
        Array.isArray(raw) ||
        !Array.isArray(raw.nodes ?? []) ||
        !Array.isArray(raw.edges ?? []) ||
        raw.nodes?.some(
          (n: Node) => !n || !n.id || ![n.x, n.y, n.width, n.height].every(Number.isFinite),
        ) ||
        raw.edges?.some((e: Row) => !e || !e.id)
      )
        return null
      return { ...raw, nodes: raw.nodes ?? [], edges: raw.edges ?? [] }
    } catch {
      return null
    }
  }, [text])
  const [picked, pick] = useState(''),
    [link, connect] = useState(''),
    [editing, edit] = useState(''),
    [zoom, scale] = useState(0.8)
  const scroller = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: string; x: number; y: number; startX: number; startY: number } | null>(
    null,
  )
  const undo = useRef<string[]>([])
  const nodes = data?.nodes || []
  const left = Math.min(0, ...nodes.map((n) => n.x)) - 320,
    top = Math.min(0, ...nodes.map((n) => n.y)) - 240
  const width = Math.max(800, ...nodes.map((n) => n.x + n.width)) - left + 400,
    height = Math.max(600, ...nodes.map((n) => n.y + n.height)) - top + 350
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const selected = byId.get(picked)
  useEffect(() => {
    const el = scroller.current
    if (el && nodes.length) {
      el.scrollLeft = (Math.min(...nodes.map((n) => n.x)) - left) * zoom - 32
      el.scrollTop = (Math.min(...nodes.map((n) => n.y)) - top) * zoom - 32
    }
  }, [])
  if (!data) return <p>Invalid canvas. Open Source to inspect the JSON.</p>
  const board = data
  function apply(value: Board, snapshot = true) {
    if (snapshot) {
      undo.current.push(text)
      if (undo.current.length > 20) undo.current.shift()
    }
    change(JSON.stringify(value, null, 2))
  }
  function patch(id: string, patch: Row, snapshot = true) {
    apply({ ...board, nodes: nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }, snapshot)
  }
  function choose(id: string) {
    if (link && link !== id) {
      const a = byId.get(link), b = byId.get(id)
      if (!a || !b) { connect(''); return }
      const dx = b.x + b.width/2 - a.x - a.width/2
      const dy = b.y + b.height/2 - a.y - a.height/2
      const horizontal = Math.abs(dx) * (a.height+b.height) >= Math.abs(dy) * (a.width+b.width)
      apply({
        ...board,
        edges: [
          ...board.edges,
          {
            id: crypto.randomUUID(),
            fromNode: link,
            toNode: id,
            fromSide: horizontal ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'bottom' : 'top'),
            toSide: horizontal ? (dx >= 0 ? 'left' : 'right') : (dy >= 0 ? 'top' : 'bottom'),
          },
        ],
      })
      connect('')
    }
    pick(id)
  }
  function point(n: Node, side: string) {
    return [
      n.x - left + n.width * (side === 'left' ? 0 : side === 'right' ? 1 : 0.5),
      n.y - top + n.height * (side === 'top' ? 0 : side === 'bottom' ? 1 : 0.5),
    ]
  }
  return (
    <>
      <div className="boardTools">
        <button
          onClick={() => {
            const el = scroller.current!,
              id = crypto.randomUUID()
            apply({
              ...board,
              nodes: [
                ...nodes,
                {
                  id,
                  type: 'text',
                  text: '',
                  width: 280,
                  height: 170,
                  x: Math.round(left + (el.scrollLeft + 60) / zoom),
                  y: Math.round(top + (el.scrollTop + 60) / zoom),
                },
              ],
            })
            pick(id)
            edit(id)
          }}
        >
          + Card
        </button>
        <button aria-label="Zoom out" onClick={() => scale(Math.max(0.15, zoom - 0.1))}>−</button>
        <button title="Reset zoom" onClick={() => scale(1)}>{Math.round(zoom * 100)}%</button><button aria-label="Zoom in" onClick={() => scale(Math.min(2, zoom + 0.1))}>+</button>
        <button disabled={!selected} onClick={() => connect(link ? '' : picked)}>
          {link ? 'Cancel link' : 'Connect'}
        </button>
        <button disabled={!selected} onClick={() => edit(picked)}>
          Edit card
        </button>
        <button
          disabled={
            !selected || !board.edges.some((e) => e.fromNode === picked || e.toNode === picked)
          }
          onClick={() =>
            apply({
              ...board,
              edges: board.edges.filter((e) => e.fromNode !== picked && e.toNode !== picked),
            })
          }
        >
          Remove all links
        </button>
        <button
          disabled={!selected}
          onClick={() => {
            apply({
              ...board,
              nodes: nodes.filter((n) => n.id !== picked),
              edges: board.edges.filter((e) => e.fromNode !== picked && e.toNode !== picked),
            })
            pick('')
            connect('')
          }}
        >
          Delete card
        </button>
        <button
          disabled={!undo.current.length}
          onClick={() => {
            change(undo.current.pop()!)
            pick('')
            connect('')
          }}
        >
          Undo
        </button>
      </div>
      <small role="status">{link ? 'Select the destination card to draw an arrow.' : 'Drag a card by its header. Select a card and choose Connect to link it to another card.'}</small>
      <div className="board" ref={scroller}>
        <div style={{ width: width * zoom, height: height * zoom, overflow: 'hidden' }}>
          <div
            style={{
              width,
              height,
              position: 'relative',
              transformOrigin: '0 0',
              transform: 'scale(' + zoom + ')',
            }}
          >
            <svg
              width={width}
              height={height}
              style={{ position: 'absolute', inset: 0, width, height, zIndex: 1, pointerEvents: 'none' }}
            >
              <defs>
                <marker
                  id="arrowHead"
                  markerWidth="8"
                  markerHeight="8"
                  refX="7"
                  refY="3"
                  orient="auto"
                >
                  <path d="M0 0L7 3L0 6" fill="#87bacc" />
                </marker>
              </defs>
              {board.edges.map((e) => {
                const a = byId.get(e.fromNode),
                  b = byId.get(e.toNode)
                if (!a || !b) return null
                const [x, y] = point(a, e.fromSide || 'right'),
                  [u, v] = point(b, e.toSide || 'left')
                return (
                  <g key={e.id}>
                    <line
                      x1={x}
                      y1={y}
                      x2={u}
                      y2={v}
                      stroke="#87bacc"
                      strokeWidth={2}
                      markerEnd={e.toEnd === 'none' ? undefined : 'url(#arrowHead)'}
                    />
                    <text fill="white" x={(x + u) / 2} y={(y + v) / 2}>
                      {e.label}
                    </text>
                  </g>
                )
              })}
            </svg>
            {nodes.map((n) => {
              const field =
                n.type === 'group'
                  ? 'label'
                  : n.type === 'link'
                    ? 'url'
                    : n.type === 'file'
                      ? 'file'
                      : 'text'
              const color =
                (
                  {
                    1: '#ff8179',
                    2: '#ffb761',
                    3: '#ebdd82',
                    4: '#70cd97',
                    5: '#66bddb',
                    6: '#bc92ed',
                  } as Row
                )[n.color] || n.color
              return (
                <div
                  key={n.id}
                  className={'node ' + n.type + (picked === n.id ? ' selected' : '')}
                  style={{
                    left: n.x - left,
                    top: n.y - top,
                    width: n.width,
                    height: n.height,
                    borderColor: color,
                  }}
                  onClick={() => choose(n.id)}
                >
                  <div
                    className="nodeGrip"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId)
                      drag.current = {
                        id: n.id,
                        x: n.x,
                        y: n.y,
                        startX: e.clientX,
                        startY: e.clientY,
                      }
                    }}
                    onPointerUp={(e) => {
                      const d = drag.current
                      drag.current = null
                      e.currentTarget.parentElement!.style.translate = ''
                      if (d && d.id === n.id && (d.startX !== e.clientX || d.startY !== e.clientY))
                        patch(n.id, {
                          x: Math.round(d.x + (e.clientX - d.startX) / zoom),
                          y: Math.round(d.y + (e.clientY - d.startY) / zoom),
                        })
                    }}
                    onPointerMove={(e) => {
                      const d = drag.current
                      if (d?.id === n.id)
                        e.currentTarget.parentElement!.style.translate =
                          (e.clientX - d.startX) / zoom +
                          'px ' +
                          (e.clientY - d.startY) / zoom +
                          'px'
                    }}
                  >
                    {n.type}
                  </div>
                  {editing === n.id ? (
                    <textarea
                      aria-label="Edit card"
                      autoFocus
                      value={n[field] || ''}
                      onBlur={() => edit('')}
                      onChange={(e) =>
                        patch(n.id, { [field]: e.target.value }, !undo.current.length)
                      }
                    />
                  ) : (
                    <div
                      className="cardText"
                      onDoubleClick={() => {
                        undo.current.push(text)
                        edit(n.id)
                      }}
                    >
                      {field === 'file' || field === 'url' ? (
                        <button onClick={() => jump(n[field])}>{n[field]}</button>
                      ) : (
                        <Reading text={n[field] || 'Double-click to edit'} jump={jump} />
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </>
  )
}
