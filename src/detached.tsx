import { createRoot } from 'react-dom/client'
import { Browser } from './Browser'
import { listen } from './client'
import { pref, state as s } from './store'
import './main.css'
import './refresh.css'
import './detached.css'
s.chatMode = true
s.browser = true
s.settings = false
s.notebook = false
listen((data) => {
  if (data.browserStatus)
    window.dispatchEvent(new CustomEvent('browserStatus', { detail: data.browserStatus }))
})
createRoot(document.getElementById('root')!).render(
  <div
    className="app detached"
    style={{ '--accent': pref.accent, '--font': pref.font + 'px' } as React.CSSProperties}
  >
    <Browser />
  </div>,
)
