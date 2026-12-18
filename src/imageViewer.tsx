import { useEffect, useRef, useState } from 'react'
import { X, FolderOpen, ExternalLink, ZoomIn, ZoomOut } from 'lucide-react'
import { host } from './client'
import { run } from './store'
export const localPath = /^\/?[a-z]:[\\/]/i
export function picture(url: string) {
  return (
    (localPath.test(url) || /^https:\/\//i.test(url)) &&
    /\.(png|jpe?g|webp|gif|bmp|avif)(?:[?#].*)?$/i.test(url)
  )
}
export function showImage(url: string) {
  window.dispatchEvent(new CustomEvent('ely-image', { detail: url }))
}
export function ImageViewer() {
  const dlg = useRef<HTMLDialogElement>(null)
  const [url, open] = useState(''),
    [src, load] = useState(''),
    [error, fail] = useState(''),
    [full, zoom] = useState(false)
  useEffect(() => {
    const show = (e: Event) => {
      const path = (e as CustomEvent<string>).detail
      if (!picture(path) && !path.startsWith('data:image/')) return
      fail('')
      load('')
      zoom(false)
      open(path)
      dlg.current?.showModal()
    }
    window.addEventListener('ely-image', show)
    return () => window.removeEventListener('ely-image', show)
  }, [])
  useEffect(() => {
    if (!url) return
    let active = true
    if (localPath.test(url))
      host('previewPicture', url.split(/[?#]/)[0])
        .then((data) => {
          if (active) load(data)
        })
        .catch((e) => {
          if (active) fail(e.message)
        })
    else if (url.startsWith('https://') && !url.startsWith('https://ely.local/')) {
      host('allowPicture', url)
        .then(() => {
          if (active) load(url)
        })
        .catch((e) => {
          if (active) fail(e.message)
        })
    } else load(url)
    return () => {
      active = false
    }
  }, [url])
  const inline = url.startsWith('data:')
  let title = inline ? 'Attachment' : url.split(/[?#]/)[0].split(/[\\/]/).pop() || 'Image'
  try {
    title = decodeURIComponent(title)
  } catch {}
  return (
    <dialog
      className="pictureDialog"
      ref={dlg}
      aria-label="Image preview"
      onClose={() => {
        open('')
        load('')
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dlg.current?.close()
      }}
    >
      <header>
        <strong>{title}</strong>
        {src && !error && (
          <button title={full ? 'Fit image' : 'Actual size'} onClick={() => zoom(!full)}>
            {full ? <ZoomOut /> : <ZoomIn />}
          </button>
        )}
        {!inline && url && !url.startsWith('https://ely.local/') && (
          <button
            title={localPath.test(url) ? 'Show in Explorer' : 'Open in browser'}
            onClick={() => run(host('openLink', localPath.test(url) ? url.split(/[?#]/)[0] : url))}
          >
            {localPath.test(url) ? <FolderOpen /> : <ExternalLink />}
          </button>
        )}
        <button title="Close preview" onClick={() => dlg.current?.close()}>
          <X />
        </button>
      </header>
      <div>
        {error ? (
          <p role="alert">{error}</p>
        ) : src ? (
          <img
            className={full ? 'actual' : ''}
            src={src}
            alt={title}
            referrerPolicy="no-referrer"
            onClick={() => zoom(!full)}
            onError={() => fail('Could not display this image.')}
          />
        ) : (
          <p>Loading image...</p>
        )}
      </div>
    </dialog>
  )
}
