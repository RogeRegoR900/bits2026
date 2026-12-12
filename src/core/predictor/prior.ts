import type { Sensitivity } from '../prefs/prefs'
import populationWeights from './population-weights.json'
import type { OpenWeights } from './types'

/**
 * Pesos inicials segons la pregunta de la benvinguda «La calor o el fred t'afecten?».
 * Proporcions de PMID 35963205: només calor 58 %, calor i fred 29 %, només fred 13 %.
 * «No ho sé» deixa els pesos de la població, que ja barregen els tres grups.
 */
export function priorFor(s: Sensitivity): OpenWeights {
  const w = structuredClone(populationWeights) as OpenWeights
  const k = w.weights
  if (s === 'heat') {
    k.tempMax *= 1.4
    k.coldMin *= 0.3
    k.firstCold *= 0.5
  } else if (s === 'cold') {
    k.tempMax *= 0.25
    k.coldMin = 0.6
    k.firstCold = 0.5
  } else if (s === 'both') {
    k.tempMax *= 1.2
    k.coldMin = 0.45
    k.firstCold = 0.4
  }
  w.version += `+${s}`
  return w
}
