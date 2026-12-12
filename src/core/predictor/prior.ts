import type { Sensitivity } from '../prefs/prefs'
import populationWeights from './population-weights.json'
import type { OpenWeights } from './types'

/**
 * Pesos inicials segons la pregunta «Què del clima t'afecta?».
 * Proporcions de PMID 35963205: només calor 58 %, calor i fred 29 %, només fred 13 %.
 * Es poden combinar: canvis bruscos i humitat se sumen a calor o fred. «No m'afecta» o «No ho sé» deixen
 * els pesos de la població, que ja barregen els grups; el model aprèn la resta.
 */
export function priorFor(s: Sensitivity[]): OpenWeights {
  const w = structuredClone(populationWeights) as OpenWeights
  const k = w.weights
  const has = (f: Sensitivity) => s.includes(f)
  if (has('heat') && has('cold')) {
    k.tempMax *= 1.2
    k.coldMin = 0.45
    k.firstCold = 0.4
  } else if (has('heat')) {
    k.tempMax *= 1.4
    k.coldMin *= 0.3
    k.firstCold *= 0.5
  } else if (has('cold')) {
    k.tempMax *= 0.25
    k.coldMin = 0.6
    k.firstCold = 0.5
  }
  if (has('swings')) {
    k.tempDelta24h *= 2
    k.pressureDrop24h *= 1.6
    k.firstCold *= 1.5
  }
  if (has('humid')) {
    k.humidity *= 3
    k.tempMax *= 1.1
  }
  w.version += `+${s.join('+')}`
  return w
}
