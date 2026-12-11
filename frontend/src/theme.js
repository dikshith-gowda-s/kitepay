// 🌅🌌 KitePay theme: Auto (follows the clock), Day sky, Night sky
import { useEffect, useState } from 'react'

const KEY = 'kitepay-theme'

export function getThemePref() {
  try {
    return localStorage.getItem(KEY) || 'auto'
  } catch {
    return 'auto'
  }
}

/** Where the sun is right now: dawn, day, dusk or night */
export function skyPhase(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60
  if (h >= 5.5 && h < 8) return 'dawn'
  if (h >= 8 && h < 17) return 'day'
  if (h >= 17 && h < 19.5) return 'dusk'
  return 'night'
}

/** Light ("day") or dark ("night") app theme */
export function resolvedTheme(pref = getThemePref()) {
  if (pref === 'day' || pref === 'night') return pref
  const p = skyPhase()
  return p === 'dawn' || p === 'day' ? 'day' : 'night'
}

/** Which sky to paint on the Home card */
export function currentSky(pref = getThemePref()) {
  const p = skyPhase()
  if (pref === 'night') return 'night'
  if (pref === 'day') return p === 'night' ? 'day' : p
  return p
}

export function applyTheme() {
  document.documentElement.dataset.theme = resolvedTheme()
  window.dispatchEvent(new Event('kitepay-theme'))
}

export function setThemePref(pref) {
  try {
    localStorage.setItem(KEY, pref)
  } catch {
    /* ignore */
  }
  applyTheme()
}

/** Call once at startup. In Auto mode it re-checks the clock every minute. */
export function initTheme() {
  applyTheme()
  if (!window.__kitepayThemeTimer) {
    window.__kitepayThemeTimer = setInterval(applyTheme, 60_000)
  }
}

/** React hook: re-renders when the theme or sky changes */
export function useTheme() {
  const [, setTick] = useState(0)
  useEffect(() => {
    const onChange = () => setTick((t) => t + 1)
    window.addEventListener('kitepay-theme', onChange)
    return () => window.removeEventListener('kitepay-theme', onChange)
  }, [])
  const pref = getThemePref()
  return { pref, theme: resolvedTheme(pref), sky: currentSky(pref), setPref: setThemePref }
}