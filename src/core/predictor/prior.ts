import type { Sensitivity } from '../prefs/prefs'
import populationWeights from './population-weights.json'
import type { OpenWeights } from './types'

/**
 * Pesos inicials segons la pregunta «Què del clima t'afecta?».
 * Proporcions de PMID 35963205: només calor 58 %, calor i fred 29 %, només fred 13 %.
 * Canvis bruscos i humitat reforcen aquests factors. «No m'afecta» (o no respondre) deixa
 * els pesos de la població, que ja barregen els grups; el model aprèn la resta.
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
  } else if (s === 'swings') {
    k.tempDelta24h *= 2
    k.pressureDrop24h *= 1.6
    k.firstCold *= 1.5
  } else if (s === 'humid') {
    k.humidity *= 3
    k.tempMax *= 1.1
  }
  w.version += `+${s}`
  return w
}
