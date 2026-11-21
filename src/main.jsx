import React from 'react'
import ReactDOM from 'react-dom/client'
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

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)

// Fade the launch surface out once React has painted its first frame, so an
// installed launch goes straight from the brand splash into the app.
const splash = document.getElementById('app-splash')
if (splash) {
  requestAnimationFrame(() => {
    splash.classList.add('is-hidden')
    window.setTimeout(() => splash.remove(), 320)
  })
}

registerServiceWorker()