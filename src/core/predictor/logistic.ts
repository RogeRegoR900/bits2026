import { FEATURE_LABELS } from './labels'
import populationWeights from './population-weights.json'
import {
  FEATURES,
  type DayFeatures,
  type FeatureKey,
  type LabeledDay,
  type OpenWeights,
  type Prediction,
  type Predictor,
} from './types'

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))

/** Semivida del pes d'un dia a l'entrenament: un dia de fa 60 dies compta la meitat que el d'ahir. */
export const HALF_LIFE_DAYS = 60

/** Pes de cada dia segons l'antiguitat respecte al dia més recent (1 = el més recent). */
export function recencyWeights(history: LabeledDay[]) {
  const last = history.reduce((m, h) => (h.date && h.date > m ? h.date : m), '')
  return history.map((h) => (h.date && last ? 0.5 ** ((Date.parse(last) - Date.parse(h.date)) / 86_400_000 / HALF_LIFE_DAYS) : 1))
}

/**
 * Regressió logística de pesos oberts.
 * Personalització: descens de gradient amb regularització L2 cap als pesos poblacionals,
 * de manera que amb pocs dies s'assembla a la població i amb molts aprèn la persona.
 * Els dies recents pesen més (semivida de HALF_LIFE_DAYS): si la persona canvia, el model la segueix.
 */
export class LogisticPredictor implements Predictor {
  readonly name = 'Regressió logística (pesos oberts)'
  private prior: OpenWeights
  private w: OpenWeights

  constructor(weights: OpenWeights = populationWeights as OpenWeights) {
    this.prior = structuredClone(weights)
    this.w = structuredClone(weights)
  }

  getWeights(): OpenWeights {
    return structuredClone(this.w)
  }

  getPopulationWeights(): OpenWeights {
    return structuredClone(this.prior)
  }

  private z(f: DayFeatures, k: FeatureKey) {
    return (f[k] - this.w.mean[k]) / (this.w.std[k] || 1)
  }

  train(history: LabeledDay[], { epochs = 800, lr = 0.3, lambda = 2 } = {}) {
    if (history.length === 0) return
    const n = history.length
    const rw = recencyWeights(history)
    // Mida efectiva: amb el pes del recent, la regularització cap a la població compta més.
    const nEff = rw.reduce((a, b) => a + b, 0)
    const w = { ...this.prior.weights }
    let b = this.prior.bias
    for (let e = 0; e < epochs; e++) {
      const gw = Object.fromEntries(FEATURES.map((k) => [k, 0])) as Record<FeatureKey, number>
      let gb = 0
      for (const [i, { features, badDay }] of history.entries()) {
        const p = sigmoid(b + FEATURES.reduce((s, k) => s + w[k] * this.z(features, k), 0))
        const err = (p - (badDay ? 1 : 0)) * rw[i]
        gb += err
        for (const k of FEATURES) gw[k] += err * this.z(features, k)
      }
      b -= (lr * gb) / nEff
      for (const k of FEATURES) {
        w[k] -= lr * (gw[k] / nEff + (lambda * (w[k] - this.prior.weights[k])) / nEff)
      }
    }
    this.w = { ...this.w, bias: b, weights: w, trainedOn: { days: n, source: 'personal' } }
  }

  predict(features: DayFeatures, horizon: Prediction['horizon'] = '24h'): Prediction {
    const factors = FEATURES.map((key) => ({
      key,
      label: FEATURE_LABELS[key].label,
      value: features[key],
      impact: this.w.weights[key] * this.z(features, key),
    })).sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
    const logit = this.w.bias + factors.reduce((s, f) => s + f.impact, 0)
    const days = this.w.trainedOn.days
    return {
      risk: sigmoid(logit),
      horizon,
      factors,
      confidence: Math.min(1, 0.35 + days / 90),
    }
  }
}
