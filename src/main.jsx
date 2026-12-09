import React from 'react'
import ReactDOM from 'react-dom/client'
import { flushSync } from 'react-dom'
import App from '@/App.jsx'
import '@/index.css'
import '@/styles/parchment.css'
import { registerServiceWorker } from '@/lib/pwa'

// ── Canonical-host guard ──────────────────────────────────────────────────
// accesslabsapps.com is the single canonical surface. The domain is hard-coded
// (never window.location.origin) so no indexable tag emits the platform host.
// Visits on a *.base44.app host are sent to the real domain; the builder
// preview/sandbox hosts are exempt so the editor keeps working.
const CANONICAL_HOST = 'accesslabsapps.com'
const CANONICAL_ORIGIN = `https://${CANONICAL_HOST}`
const PREVIEW_HOST = /preview|sandbox|staging|localhost|127\.0\.0\.1/i

function canonicalPath(pathname) {
  const p = (pathname || '/').split('#')[0].split('?')[0]
  return p.length > 1 ? p.replace(/\/+$/, '') : '/'
}

const currentHost = window.location.hostname
const isPreviewHost = PREVIEW_HOST.test(currentHost)

if (currentHost && currentHost !== CANONICAL_HOST && currentHost.endsWith('.base44.app') && !isPreviewHost) {
  // 301-equivalent client redirect; replace() avoids a back-button loop.
  window.location.replace(CANONICAL_ORIGIN + canonicalPath(window.location.pathname))
} else if (!isPreviewHost) {
  const canonicalUrl = CANONICAL_ORIGIN + canonicalPath(window.location.pathname)
  const canonicalLink = document.querySelector('link[rel="canonical"]')
  if (canonicalLink) canonicalLink.setAttribute('href', canonicalUrl)
  const ogUrl = document.querySelector('meta[property="og:url"]')
  if (ogUrl) ogUrl.setAttribute('content', canonicalUrl)
}

// The launch splash is a fixed overlay. It used to be dismissed inside
// requestAnimationFrame, which does not run until a frame is produced — and the
// load event fires before that frame, so the splash was still the visible page
// when the document finished loading. A hidden document never produces that
// frame, so the overlay stayed up over the app. Commit the tree, then remove
// the splash in this same turn.
const rootEl = document.getElementById('root')
const splash = document.getElementById('app-splash')
function dismissSplash() {
  if (splash && splash.isConnected) splash.remove()
}
try {
  if (rootEl) {
    const root = ReactDOM.createRoot(rootEl)
    flushSync(() => {
      root.render(<App />)
    })
  }
} finally {
  dismissSplash()
}

registerServiceWorker()