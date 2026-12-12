import type { FeatureKey, OpenWeights } from './types'

/**
 * Variables d'esdeveniment: només compten quan passa alguna cosa (per sobre del valor habitual).
 * Que no faci calor, ni fred, ni hi hagi canvi brusc no «ajuda»: simplement no hi ha res a dir.
 * La calor és un llindar (fenomen d'Uhthoff): no compta per sota de 20 °C de màxima.
 */
export const ONLY_HIGH = new Set<FeatureKey>(['tempMax', 'coldMin', 'firstCold', 'tempDelta24h', 'humidity', 'pressureDrop24h', 'restingHrDelta'])
/** El brot recent compta si fa pocs dies; si fa temps, tampoc no és cap esdeveniment. */
const ONLY_LOW = new Set<FeatureKey>(['daysSinceRelapse'])

/**
 * Valor estandarditzat d'una variable: z = (x - mitjana) / desviació, tallat a 0 en les variables d'esdeveniment.
 * El son, l'estrès o ànim, l'activitat i la fatiga dels últims dies sí que poden ajudar o pesar.
 */
export function zOf(w: Pick<OpenWeights, 'mean' | 'std'>, k: FeatureKey, x: number) {
  const z = (x - w.mean[k]) / (w.std[k] || 1)
  if (ONLY_HIGH.has(k)) return Math.max(0, z)
  if (ONLY_LOW.has(k)) return Math.min(0, z)
  return z
}
