import type { FeatureKey, OpenWeights } from './types'

/**
 * Valor estandarditzat d'una variable: z = (x - mitjana) / desviació.
 * La calor és un llindar (fenomen d'Uhthoff): només compta per sobre de la mitjana (20 °C de màxima).
 * Un dia fresc no fa «bona temperatura» que tregui risc; d'això ja se n'encarreguen el fred i els primers freds.
 */
export function zOf(w: Pick<OpenWeights, 'mean' | 'std'>, k: FeatureKey, x: number) {
  const v = k === 'tempMax' ? Math.max(x, w.mean.tempMax) : x
  return (v - w.mean[k]) / (w.std[k] || 1)
}
