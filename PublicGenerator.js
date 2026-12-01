// PublicGenerator.js — public host only (GitHub Pages / Squarespace embed).
// postMessage bridge: Generate button + hash sync with the parent page.
// N / orientation-aware regen is owned by RevealAnimationDev.js.

(function () {
  'use strict'

  const ALLOWED_PARENT_ORIGINS = Object.freeze([
    'https://www.tysonparks.com',
    'https://tysonparks.com',
  ])

  const MSG_TYPE = 'prototypes'
  const MSG_ACTION_REGEN = 'regen'
  const MSG_ACTION_GET_HASH = 'getHash'
  const MSG_ACTION_HASH = 'hash'

  let _lastPostedHash = null
  let _pendingParentRequest = null

  function currentArtworkHash() {
    if (typeof protoBatch !== 'undefined' && protoBatch?.currentHash) {
      return String(protoBatch.currentHash)
    }
    if (typeof tokenData !== 'undefined' && tokenData?.hash) {
      return String(tokenData.hash)
    }
    return null
  }

  function getAllowedParentOrigins() {
    const origins = [...ALLOWED_PARENT_ORIGINS]
    // Local embed smoke tests only — production Pages host is github.io.
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      if (!origins.includes(location.origin)) origins.push(location.origin)
    }
    return origins
  }

  function isAllowedParentOrigin(origin) {
    return getAllowedParentOrigins().includes(origin)
  }

  function hashPayload(hash) {
    return {
      type: MSG_TYPE,
      action: MSG_ACTION_HASH,
      hash: String(hash),
    }
  }

  // Notify parent of the hash for the artwork now presented (post-reveal).
  function postHashToParent(hash, target) {
    if (!hash) return
    _lastPostedHash = String(hash)
    // Local/non-iframe smoke signal (no parent). Does not affect Squarespace.
    try {
      window.dispatchEvent(new CustomEvent('prototypes-hash', {
        detail: { hash: _lastPostedHash },
      }))
    } catch (_err) { /* ignore */ }

    if (target?.source && target.origin && isAllowedParentOrigin(target.origin)) {
      try {
        target.source.postMessage(hashPayload(_lastPostedHash), target.origin)
      } catch (_err) { /* ignore */ }
      return
    }

    if (!window.parent || window.parent === window) return

    let referrerOrigin = null
    try {
      if (document.referrer) referrerOrigin = new URL(document.referrer).origin
    } catch (_err) { /* ignore */ }

    if (referrerOrigin && isAllowedParentOrigin(referrerOrigin)) {
      try {
        window.parent.postMessage(hashPayload(_lastPostedHash), referrerOrigin)
      } catch (_err) { /* ignore */ }
      return
    }

    getAllowedParentOrigins().forEach((origin) => {
      try {
        window.parent.postMessage(hashPayload(_lastPostedHash), origin)
      } catch (_err) { /* ignore */ }
    })
  }

  // force: always reply (getHash). Otherwise skip when hash unchanged (rotation /
  // lighting presentation paths that re-enter onRevealComplete).
  function notifyPresentedHash(force) {
    const hash = currentArtworkHash()
    if (!hash) return
    if (!force && hash === _lastPostedHash) {
      _pendingParentRequest = null
      return
    }
    postHashToParent(hash, _pendingParentRequest)
    _pendingParentRequest = null
  }

  // RevealAnimationDev calls core.setDevHooks from _installDevRegen — not
  // window.RevealAnim.setDevHooks. Wrap the installer so onRevealComplete still
  // runs, then publish the hash for the piece that was just revealed.
  function installRevealCompleteHashHook() {
    const reveal = window.RevealAnim
    if (!reveal || typeof reveal._installDevRegen !== 'function') return
    if (reveal._publicHashInstallWrapped) return
    reveal._publicHashInstallWrapped = true

    const originalInstall = reveal._installDevRegen.bind(reveal)
    reveal._installDevRegen = function installDevRegenWithHashNotify(installer) {
      originalInstall(function (core) {
        const originalSetDevHooks = core.setDevHooks
        core.setDevHooks = function setDevHooksWithHashNotify(hooks) {
          const incoming = hooks || {}
          const previousOnComplete = incoming.onRevealComplete
          originalSetDevHooks({
            ...incoming,
            onRevealComplete: () => {
              try {
                if (typeof previousOnComplete === 'function') previousOnComplete()
              } finally {
                notifyPresentedHash(false)
              }
            },
          })
        }
        installer(core)
      })
    }
  }

  function regenerateArtwork() {
    window.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'n',
      code: 'KeyN',
      bubbles: true,
      cancelable: true,
    }))
    return true
  }

  function handleParentMessage(event) {
    if (!isAllowedParentOrigin(event.origin)) return
    const data = event.data
    if (!data || typeof data !== 'object') return
    if (data.type !== MSG_TYPE) return

    if (data.action === MSG_ACTION_REGEN) {
      regenerateArtwork()
      return
    }

    if (data.action === MSG_ACTION_GET_HASH) {
      const hash = currentArtworkHash()
      if (hash) {
        postHashToParent(hash, { source: event.source, origin: event.origin })
      } else {
        // First reveal may still be in flight — reply once it completes.
        _pendingParentRequest = { source: event.source, origin: event.origin }
      }
    }
  }

  function installParentMessageBridge() {
    if (window._publicMessageBridgeInstalled) return
    window._publicMessageBridgeInstalled = true
    window.addEventListener('message', handleParentMessage)
  }

  window.PublicGenerator = {
    regenerate: regenerateArtwork,
    getHash: currentArtworkHash,
    get lastPostedHash() { return _lastPostedHash },
  }

  // Must run at script load (before RevealAnimationDev.js) to wrap _installDevRegen.
  installRevealCompleteHashHook()

  function boot() {
    installParentMessageBridge()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot)
  } else {
    boot()
  }
})()
