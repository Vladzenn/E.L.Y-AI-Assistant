import { useRef, useState } from 'react'
import { state as s, locked, run, forkChat } from './store'
import { host, type Row } from './client'
import { GitFork, FileSearch, X } from 'lucide-react'
export function ThreadTools() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [file, set] = useState<Row | null>(null),
    [raw, show] = useState(false)
  return (
    <>
      <button
        title="Preview CSV or ZIP"
        onClick={() =>
          run(
            host('previewTable').then((data) => {
              if (data) {
                set(data)
                show(false)
                dialog.current?.showModal()
              }
            }),
          )
        }
      >
        <FileSearch />
      </button>
      <button
        title="Fork conversation"
        disabled={!s.online || !s.thread || locked()}
        onClick={() => {
          set(null)
          dialog.current?.showModal()
        }}
      >
        <GitFork />
      </button>
      <dialog className="threadTool" ref={dialog}>
        <header>
          <strong className="spacer">{file?.name || 'Fork conversation'}</strong>
          <button title="Close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </header>
        {file ? (
          <>
            {file.source !== undefined && (
              <button onClick={() => show(!raw)}>{raw ? 'Table' : 'Source'}</button>
            )}
            {raw ? (
              <pre>{file.source}</pre>
            ) : (
              <>
                <p>{file.truncated ? 'Partial preview' : ''}</p>
                <div className="scroll">
                  <table>
                    <tbody>
                      {file.rows.map((row: string[], i: number) => (
                        <tr key={i}>
                          {row.map((cell, j) => (
                            <td key={j}>{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <p>Keep the conversation history and continue in a new thread.</p>
            <button
              onClick={() => {
                dialog.current?.close()
                run(forkChat())
              }}
            >
              Use current folder
            </button>
            <button
              onClick={() => {
                dialog.current?.close()
                run(forkChat(true))
              }}
            >
              Create Git worktree
            </button>
            <p>A new worktree starts from HEAD in a sibling folder. Uncommitted files stay here.</p>
          </>
        )}
      </dialog>
    </>
  )
}
