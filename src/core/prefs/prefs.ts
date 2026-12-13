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

/**
 * Quin clima t'afecta. Es pot triar més d'un dels combinables (p. ex. fred i humitat);
 * «No m'afecta» i «No ho sé» van sols. 'none' és el valor si no es respon: pesos poblacionals.
 */
export type ClimateFactor = 'heat' | 'cold' | 'swings' | 'humid'
export type Sensitivity = ClimateFactor | 'none' | 'unknown'
export const EXCLUSIVE_SENSITIVITY: Sensitivity[] = ['none', 'unknown']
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
  /** De dia, amb l'app tancada: «Com estàs?» si fa estona que no ho dius. */
  checkin: boolean
  /** Ratxa a punt de perdre's. */
  streak: boolean
  /** Ajuts: terminis legals i cobraments previstos. */
  aids: boolean
  /** Interruptor general: si és fals, no n'arriba cap encara que el mòbil hi doni permís. */
  enabled: boolean
  /** Franja de silenci [inici, fi] en hores. */
  quiet: [number, number]
}

export interface Prefs {
  textSize: TextSize
  font: FontKind
  /** true quan la persona ha triat la lletra (si no, mana el valor per defecte). */
  fontSet: boolean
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
  /** IA del mòbil (model del navegador) per entendre respostes lliures i explicar la pantalla. */
  localAI: boolean
  name: string
  /** Opcional: només surt a l'informe per al metge, mai als enllaços compartits. */
  surname: string
  sensitivity: Sensitivity[]
  location: { lat: number; lon: number; name: string }
  /** La ubicació surt del mòbil (arrodonida) en lloc d'una ciutat triada. */
  locationAuto: boolean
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
  fontSet: false,
  contrast: 'normal',
  theme: 'light',
  themeSet: false,
  reduceMotion: false,
  largeTargets: false,
  readAloud: false,
  voiceInput: false,
  localAI: false,
  name: '',
  surname: '',
  sensitivity: ['none'],
  location: { lat: 41.39, lon: 2.17, name: 'Barcelona' },
  locationAuto: false,
  wearable: null,
  consents: { weather: false, wearable: false, friends: false, doctor: false, research: false },
  notify: { enabled: false, morning: true, ahead: true, hardTomorrow: true, evening: true, checkin: true, streak: false, aids: true, quiet: [22, 8] },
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
    // Abans era una sola resposta; «Calor i fred» ara són dues.
    if (typeof saved.sensitivity === 'string') saved.sensitivity = saved.sensitivity === 'both' ? ['heat', 'cold'] : [saved.sensitivity]
    // La lletra per defecte ara és la del sistema: si no l'has triada tu, torna-hi.
    if (!saved.fontSet) delete saved.font
    // Abans, amb el permís del mòbil n'hi havia prou.
    if (saved.notify && saved.notify.enabled === undefined) saved.notify.enabled = 'Notification' in window && Notification.permission === 'granted'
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
