import { symptomByKey, type SymptomKey } from '../catalog'

/**
 * Escala de 5 nivells en llenguatge senzill. Per sota es guarda 0-10 (1, 3, 5, 7, 9):
 * és el que entén el metge i el que fa servir el model. Res d'emojis: el nivell es dibuixa amb barres.
 */
export interface Level {
  value: number
  label: string
}

export const FATIGUE_LEVELS: Level[] = [
  { value: 1, label: 'Gens de fatiga' },
  { value: 3, label: 'Poca fatiga' },
  { value: 5, label: 'Fatiga moderada' },
  { value: 7, label: 'Molta fatiga' },
  { value: 9, label: 'Fatiga extrema' },
]

export const STRESS_LEVELS: Level[] = [
  { value: 1, label: 'Calma' },
  { value: 3, label: 'Una mica d’estrès' },
  { value: 5, label: 'Estrès moderat' },
  { value: 7, label: 'Estrès alt' },
  { value: 9, label: 'Estrès molt alt' },
]

export const levelLabel = (levels: Level[], value: number) =>
  levels.reduce((best, l) => (Math.abs(l.value - value) < Math.abs(best.value - value) ? l : best)).label

/** 1-5 a partir del valor guardat (0-10). */
export const levelIndex = (value: number) => Math.min(5, Math.max(1, Math.round((value + 1) / 2)))

export const SLEEP_PRESETS = [5, 6, 7, 8, 9]
/** Hores de son per defecte en qualsevol registre nou. */
export const DEFAULT_SLEEP_HOURS = 7
export const SLEEP_QUALITY = [
  { value: 'descansat', label: 'He descansat' },
  { value: 'normal', label: 'Normal' },
  { value: 'cansat', label: 'No he descansat' },
] as const

export const ACTIVITY_TYPES = ['Caminar', 'Gimnàs', 'Bici o córrer', 'Natació', 'Ioga o estiraments', 'Altres']
export const ACTIVITY_MINUTES = [10, 20, 30, 45, 60, 90]
export const ACTIVITY_INTENSITY = [
  { value: 1, label: 'Suau', hint: 'Podia parlar sense problema' },
  { value: 2, label: 'Normal', hint: 'Em costava una mica parlar' },
  { value: 3, label: 'Intens', hint: 'Em faltava l’aire' },
  { value: 4, label: "M’he passat", hint: 'Després he notat molt cansament o símptomes' },
]

export const EPISODE_INTENSITY = [
  { value: 2, label: 'Lleu' },
  { value: 3, label: 'Moderat' },
  { value: 4, label: 'Fort' },
]
export const STARTED_AGO = [
  { minutes: 0, label: 'Ara mateix' },
  { minutes: 60, label: 'Fa 1 h' },
  { minutes: 180, label: 'Fa 3 h' },
  { minutes: 720, label: 'Fa 12 h' },
  { minutes: 1560, label: 'Fa més d’un dia' },
]

/**
 * Nom llegible d'un episodi. Els nous es guarden amb la clau del catàleg (`tingling`...);
 * els antics i els del pacient sintètic, amb el nom en català.
 */
export function episodeLabel(type: string) {
  if (type === 'brot') return 'Possible brot'
  const s = symptomByKey[type as SymptomKey]
  if (s) return s.label
  return type.charAt(0).toUpperCase() + type.slice(1)
}

/** Els passos cauen sempre a hores o mitges hores, encara que el valor de partida sigui 8,1. */
export const halfHour = (h: number) => Math.round(h * 2) / 2
