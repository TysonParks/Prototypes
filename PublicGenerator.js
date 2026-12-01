// PublicGenerator.js — public host only (GitHub Pages / Squarespace embed).
// N-key regen + parent postMessage bridge. No overlay UI.

(function () {
  'use strict'

  const ALLOWED_PARENT_ORIGINS = Object.freeze([
    'https://www.tysonparks.com',
    'https://tysonparks.com',
  ])

  const MSG_TYPE = 'prototypes'
  const MSG_ACTION_REGEN = 'regen'

  // Sideways orientation to re-apply after reveal. Null = upright / reset path.
  let _preserveOrientation = null

  function isEditableTarget(target) {
    if (!target) return false
    const tag = target.tagName
    return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable
  }

  function normalizeCardinalAngle(angle) {
    const n = Number(angle)
    if (!Number.isFinite(n)) return 0
    return ((Math.round(n / 90) * 90) % 360 + 360) % 360
  }

  function isSidewaysAngle(angle) {
    const n = normalizeCardinalAngle(angle)
    return n === 90 || n === 270
  }

  function forceUprightOrientation() {
    if (typeof resetArtworkRotationToDefault === 'function' && FRAME?.bleed?.elt) {
      resetArtworkRotationToDefault()
      return
    }
    if (typeof artworkRotationState === 'undefined' || !artworkRotationState) return
    artworkRotationState.angle = 0
    artworkRotationState.visualAngle = 0
    artworkRotationState.scale = typeof artworkRotationScaleFor === 'function'
      ? artworkRotationScaleFor(0)
      : 1
    artworkRotationState.backingScale = 1
    artworkRotationState.screenLightAngle = 90
  }

  // Keep sideways samples sideways across regen. Upside-down (180) returns upright
  // (same as RevealAnimationDev NEUTRAL_RESET). Reveal build is async, so we must
  // re-sync transform after the new FRAME exists — preserving angle alone left the
  // piece visually upright and made the next ←/→ jump.
  function snapshotOrientationForRegen() {
    _preserveOrientation = null
    if (typeof artworkRotationState === 'undefined' || !artworkRotationState) return

    const angle = normalizeCardinalAngle(artworkRotationState.angle ?? 0)
    if (angle === 180) {
      forceUprightOrientation()
      return
    }
    if (!isSidewaysAngle(angle)) return

    _preserveOrientation = {
      angle,
      screenLightAngle: artworkRotationState.screenLightAngle,
    }
  }

  function applyPreservedOrientation() {
    if (!_preserveOrientation) return
    if (typeof artworkRotationState === 'undefined' || !artworkRotationState) return
    if (!FRAME?.bleed?.elt) return

    artworkRotationState.angle = _preserveOrientation.angle
    if (_preserveOrientation.screenLightAngle != null) {
      artworkRotationState.screenLightAngle = _preserveOrientation.screenLightAngle
    }
    if (typeof syncArtworkRotationToViewport === 'function') {
      syncArtworkRotationToViewport()
    }
  }

  function clearPreservedOrientation() {
    applyPreservedOrientation()
    _preserveOrientation = null
  }

  function installOrientationPreserveHooks() {
    if (window._publicOrientationHooksInstalled) return
    const setHooks = window.RevealAnim?.setDevHooks
    if (typeof setHooks !== 'function') return
    window._publicOrientationHooksInstalled = true
    setHooks({
      beforeRevealLayoutSync: applyPreservedOrientation,
      onRevealComplete: clearPreservedOrientation,
    })
  }

  function buildNewSample() {
    snapshotOrientationForRegen()
    if (typeof protoBatch !== 'undefined' && protoBatch) {
      protoBatch.buildFromNewSeed()
    }
  }

  function regenerateArtwork() {
    if (typeof protoBatch === 'undefined' || !protoBatch) return false
    if (window.RevealAnim?.isWebKitClass) return false
    if (window.RevealAnim?.isNavInFlight?.()) return false
    if (typeof isHeavyArtworkWorkActive === 'function' && isHeavyArtworkWorkActive()) return false

    installOrientationPreserveHooks()

    const started = window.RevealAnim?.transitionToHash?.(buildNewSample)
    if (started) return true

    buildNewSample()
    // Fallback path has no reveal hooks — sync on next frames once FRAME exists.
    if (_preserveOrientation) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          clearPreservedOrientation()
        })
      })
    }
    return true
  }

  function installRegenKeyHandler() {
    if (window._publicRegenKeyInstalled) return
    window._publicRegenKeyInstalled = true
    window.addEventListener('keydown', (event) => {
      if (isEditableTarget(event.target)) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key !== 'n' && event.key !== 'N') return
      event.preventDefault()
      event.stopImmediatePropagation()
      regenerateArtwork()
    }, true)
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
    installOrientationPreserveHooks()
    installRegenKeyHandler()
    installParentMessageBridge()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot)
  } else {
    boot()
  }
})()
