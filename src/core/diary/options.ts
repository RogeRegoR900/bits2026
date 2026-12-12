import { symptomByKey, type SymptomKey } from '../catalog'

/** Hores de son per defecte en qualsevol registre nou. */
export const DEFAULT_SLEEP_HOURS = 7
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
