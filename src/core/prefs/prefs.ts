import { useSyncExternalStore } from 'react'

/**
 * Preferències de la persona. Es guarden a localStorage (no són dades de salut) i
 * les d'accessibilitat s'apliquen a <html>.
 */
export type TextSize = 'S' | 'M' | 'L'
export const TEXT_SCALE: Record<TextSize, number> = { S: 0.9, M: 1, L: 1.2 }

/** Tipus de lletra (vegeu `:root[data-font]` a src/index.css). */
export type FontKind = 'atkinson' | 'lexend' | 'dyslexic' | 'system'
/** OpenDyslexic té la «x» més alta i és un 50 % més ampla: al 90 % es llegeix igual de gran que les altres. */
const FONT_SCALE: Record<FontKind, number> = { system: 1, atkinson: 1, lexend: 1, dyslexic: 0.9 }

export type Condition = 'EM' | 'ELA'
/** Què del clima et va pitjor. 'none' (no m'afecta) és el valor si no es respon: pesos poblacionals. */
export type Sensitivity = 'heat' | 'cold' | 'both' | 'swings' | 'humid' | 'none'
export type WearableKind = 'apple' | 'health-connect' | 'garmin' | 'fitbit'

export interface NotifyPrefs {
  /** Matí: millor moment del dia. */
  morning: boolean
  /** 2 h abans d'un canvi brusc o de calor. */
  ahead: boolean
  /** Vespre: demà pot ser un dia difícil. */
  hardTomorrow: boolean
  /** Vespre: «Com ha anat el dia?». */
  evening: boolean
  /** Ratxa a punt de perdre's. */
  streak: boolean
  /** Ajuts: terminis legals i cobraments previstos. */
  aids: boolean
  /** Franja de silenci [inici, fi] en hores. */
  quiet: [number, number]
}

export interface Prefs {
  textSize: TextSize
  font: FontKind
  contrast: 'normal' | 'high'
  theme: 'light' | 'dark'
  /** true quan la persona ha triat l'aspecte al selector (si no, mana el valor per defecte). */
  themeSet: boolean
  reduceMotion: boolean
  largeTargets: boolean
  /** Botó per llegir la pantalla en veu alta. */
  readAloud: boolean
  /** Respondre el «Com estàs?» amb la veu. */
  voiceInput: boolean
  name: string
  /** Opcional: només surt a l'informe per al metge, mai als enllaços compartits. */
  surname: string
  condition: Condition
  sensitivity: Sensitivity
  location: { lat: number; lon: number; name: string }
  wearable: WearableKind | null
  consents: {
    weather: boolean
    wearable: boolean
    friends: boolean
    doctor: boolean
    research: boolean
  }
  notify: NotifyPrefs
  /** Preu d'una hora de cura informal (€/h), editable. */
  careRate: number
  onboarded: boolean
  /** Perfil demo carregat (si n'hi ha). */
  demo: string | null
}

const KEY = 'dema-millor:prefs'
export const DEFAULT_PREFS: Prefs = {
  textSize: 'M',
  font: 'system',
  contrast: 'normal',
  theme: 'light',
  themeSet: false,
  reduceMotion: false,
  largeTargets: false,
  readAloud: false,
  voiceInput: false,
  name: '',
  surname: '',
  condition: 'EM',
  sensitivity: 'none',
  location: { lat: 41.39, lon: 2.17, name: 'Barcelona' },
  wearable: null,
  consents: { weather: true, wearable: false, friends: false, doctor: false, research: false },
  notify: { morning: true, ahead: true, hardTomorrow: true, evening: true, streak: false, aids: true, quiet: [22, 8] },
  careRate: 15,
  onboarded: false,
  demo: null,
}

let state: Prefs = load()
const listeners = new Set<() => void>()

function load(): Prefs {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT_PREFS
    const saved = JSON.parse(raw)
    // Migració: abans la mida era un número (1, 1.15...).
    if (typeof saved.textScale === 'number') saved.textSize = saved.textScale > 1.05 ? 'L' : 'M'
    delete saved.textScale
    // Ja no hi ha aspecte 'system': per defecte, clar.
    if (!saved.themeSet || saved.theme === 'system') delete saved.theme
    // Abans «No ho sé» era 'unknown'.
    if (saved.sensitivity === 'unknown') saved.sensitivity = 'none'
    return { ...DEFAULT_PREFS, ...saved, notify: { ...DEFAULT_PREFS.notify, ...saved.notify }, consents: { ...DEFAULT_PREFS.consents, ...saved.consents } }
  } catch {
    return DEFAULT_PREFS
  }
}

export function applyPrefs(p: Prefs = state) {
  const r = document.documentElement
  r.style.fontSize = `${TEXT_SCALE[p.textSize] * (FONT_SCALE[p.font] ?? 1) * 100}%`
  r.dataset.font = p.font
  r.dataset.contrast = p.contrast
  r.dataset.theme = p.theme
  r.dataset.motion = p.reduceMotion ? 'reduce' : 'full'
  r.dataset.targets = p.largeTargets ? 'large' : 'normal'
}

export function getPrefs() {
  return state
}

export function setPrefs(patch: Partial<Prefs> | ((p: Prefs) => Partial<Prefs>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
  localStorage.setItem(KEY, JSON.stringify(state))
  applyPrefs()
  listeners.forEach((l) => l())
}

export function resetPrefs() {
  state = DEFAULT_PREFS
  localStorage.removeItem(KEY)
  applyPrefs()
  listeners.forEach((l) => l())
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  )
}

/**
 * Factor de mida per a les peces amb mides fixes en píxels (barra inferior, +).
 * Ha de coincidir amb `--spacing` de `data-targets='large'` a src/index.css (0,29 / 0,25).
 */
export function useTargetScale() {
  return usePrefs().largeTargets ? 1.16 : 1
}
