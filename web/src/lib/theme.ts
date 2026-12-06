import { useEffect, useState } from 'react'
import { themeScene } from './themefx'

// Theme mode: system (default), light, or dark, kept
// per browser in localStorage["theme-mode"] and set as data-theme on <html>.
// public/theme-init.js applies the saved mode before the first paint.

export type ThemeMode = 'system' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

const KEY = 'theme-mode'
export const MODES: ThemeMode[] = ['system', 'light', 'dark']
const EVENT = 'locklens-theme'

const media = typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null
export const systemDark = () => Boolean(media && media.matches)
export const resolve = (mode: ThemeMode): Theme => (mode === 'system' ? (systemDark() ? 'dark' : 'light') : mode)

export function savedMode(): ThemeMode {
  try {
    const v = localStorage.getItem(KEY)
    return MODES.includes(v as ThemeMode) ? (v as ThemeMode) : 'system'
  } catch {
    return 'system'
  }
}

let fadeTimer: ReturnType<typeof setTimeout> | undefined

/** Sets the mode on <html>. animate: when light/dark really changes, runs the scene from `at`. */
export function applyMode(mode: ThemeMode, animate = false, at: { x: number; y: number } | null = null) {
  const root = document.documentElement
  const before = root.dataset.theme || (systemDark() ? 'dark' : 'light')
  const set = () => {
    if (mode === 'system') delete root.dataset.theme
    else root.dataset.theme = mode
    root.style.colorScheme = resolve(mode)
    window.dispatchEvent(new Event(EVENT))
  }
  const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!animate || still) {
    set()
    return
  }
  if (resolve(mode) !== before && themeScene(set, resolve(mode), at)) return
  root.classList.add('theme-fade')
  set()
  clearTimeout(fadeTimer)
  fadeTimer = setTimeout(() => root.classList.remove('theme-fade'), 400)
}

/** Called from a button: setMode('dark', clickEvent). */
export function setMode(next: ThemeMode, ev?: { clientX: number; clientY: number; currentTarget: EventTarget | null }) {
  let at: { x: number; y: number } | null = null
  if (ev) {
    const b = ev.currentTarget instanceof Element ? ev.currentTarget.getBoundingClientRect() : null
    at = ev.clientX || ev.clientY ? { x: ev.clientX, y: ev.clientY } : b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null
  }
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // private window: the choice lasts for this page only
  }
  applyMode(next, true, at)
}

/** The current mode and its setter; follows the system while the mode is "system". */
export function useThemeMode(): [ThemeMode, typeof setMode] {
  const [mode, setLocal] = useState<ThemeMode>(savedMode)
  useEffect(() => {
    const sync = () => setLocal(savedMode())
    window.addEventListener(EVENT, sync)
    return () => window.removeEventListener(EVENT, sync)
  }, [])
  return [mode, setMode]
}

/** Re-renders when the theme changes (charts read resolved CSS colors). */
export function useThemeVersion(): number {
  const [v, setV] = useState(0)
  useEffect(() => {
    const bump = () => setV((x) => x + 1)
    window.addEventListener(EVENT, bump)
    media?.addEventListener('change', bump)
    return () => {
      window.removeEventListener(EVENT, bump)
      media?.removeEventListener('change', bump)
    }
  }, [])
  return v
}
