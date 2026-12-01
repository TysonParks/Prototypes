// PublicGenerator.js — public host only (GitHub Pages / Squarespace embed).
// postMessage bridge for the Squarespace Generate button. N / orientation-aware
// regen is owned by RevealAnimationDev.js (same path as local Go Live).

(function () {
  'use strict'

  const ALLOWED_PARENT_ORIGINS = Object.freeze([
    'https://www.tysonparks.com',
    'https://tysonparks.com',
  ])

  const MSG_TYPE = 'prototypes'
  const MSG_ACTION_REGEN = 'regen'

  function regenerateArtwork() {
    // Synthesize N so RevealAnimationDev runs prepRotationForReloadBuild +
    // NEUTRAL_RESET hooks (preserves sideways orientation across rebuild).
    window.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'n',
      code: 'KeyN',
      bubbles: true,
      cancelable: true,
    }))
    return true
  }

  function isAllowedParentOrigin(origin) {
    return ALLOWED_PARENT_ORIGINS.includes(origin)
  }

  function installParentMessageBridge() {
    if (window._publicMessageBridgeInstalled) return
    window._publicMessageBridgeInstalled = true
    window.addEventListener('message', (event) => {
      if (!isAllowedParentOrigin(event.origin)) return
      const data = event.data
      if (!data || typeof data !== 'object') return
      if (data.type !== MSG_TYPE) return
      if (data.action !== MSG_ACTION_REGEN) return
      regenerateArtwork()
    })
  }

  window.PublicGenerator = {
    regenerate: regenerateArtwork,
  }

  function boot() {
    installParentMessageBridge()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot)
  } else {
    boot()
  }
})()
