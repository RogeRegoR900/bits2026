import { useSyncExternalStore } from 'react'

/** Preferències d'accessibilitat i consentiments. Es guarden a localStorage i s'apliquen a <html>. */
export interface Prefs {
  textScale: 1 | 1.15 | 1.3 | 1.5
  contrast: 'normal' | 'high'
  theme: 'system' | 'light' | 'dark'
  reduceMotion: boolean
  largeTargets: boolean
  name: string
  location: { lat: number; lon: number; name: string }
  consents: {
    weather: boolean
    wearable: boolean
    friends: boolean
    doctor: boolean
    research: boolean
  }
  onboarded: boolean
}

const KEY = 'dema-millor:prefs'
const DEFAULTS: Prefs = {
  textScale: 1,
  contrast: 'normal',
  theme: 'system',
  reduceMotion: false,
  largeTargets: false,
  name: '',
  location: { lat: 41.39, lon: 2.17, name: 'Barcelona' },
  consents: { weather: true, wearable: false, friends: false, doctor: false, research: false },
  onboarded: false,
}

let state: Prefs = load()
const listeners = new Set<() => void>()

function load(): Prefs {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS
  } catch {
    return DEFAULTS
  }
}

export function applyPrefs(p: Prefs = state) {
  const r = document.documentElement
  r.style.fontSize = `${p.textScale * 100}%`
  r.dataset.contrast = p.contrast
  r.dataset.theme = p.theme
  r.dataset.motion = p.reduceMotion ? 'reduce' : 'full'
  r.dataset.targets = p.largeTargets ? 'large' : 'normal'
}

export function setPrefs(patch: Partial<Prefs> | ((p: Prefs) => Partial<Prefs>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
  localStorage.setItem(KEY, JSON.stringify(state))
  applyPrefs()
  listeners.forEach((l) => l())
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  )
}
