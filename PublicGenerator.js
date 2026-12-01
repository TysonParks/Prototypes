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

  function isEditableTarget(target) {
    if (!target) return false
    const tag = target.tagName
    return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable
  }

  // Public regen always returns to upright. Without RevealAnimationDev's
  // rotation-reload hooks, preserving angle across teardown leaves state at
  // 90/180 while the new piece draws upright — next ←/→ then jumps.
  function resetOrientationForRegen() {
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

  function buildNewSample() {
    resetOrientationForRegen()
    if (typeof protoBatch !== 'undefined' && protoBatch) {
      protoBatch.buildFromNewSeed()
    }
  }

  function regenerateArtwork() {
    if (typeof protoBatch === 'undefined' || !protoBatch) return false
    if (window.RevealAnim?.isWebKitClass) return false
    if (window.RevealAnim?.isNavInFlight?.()) return false
    if (typeof isHeavyArtworkWorkActive === 'function' && isHeavyArtworkWorkActive()) return false

    const started = window.RevealAnim?.transitionToHash?.(buildNewSample)
    if (started) return true

    buildNewSample()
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
    installRegenKeyHandler()
    installParentMessageBridge()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot)
  } else {
    boot()
  }
})()
