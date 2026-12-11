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

/**
 * Regressió logística de pesos oberts.
 * Personalització: descens de gradient amb regularització L2 cap als pesos poblacionals,
 * de manera que amb pocs dies s'assembla a la població i amb molts aprèn la persona.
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
    const w = { ...this.prior.weights }
    let b = this.prior.bias
    for (let e = 0; e < epochs; e++) {
      const gw = Object.fromEntries(FEATURES.map((k) => [k, 0])) as Record<FeatureKey, number>
      let gb = 0
      for (const { features, badDay } of history) {
        const p = sigmoid(b + FEATURES.reduce((s, k) => s + w[k] * this.z(features, k), 0))
        const err = p - (badDay ? 1 : 0)
        gb += err
        for (const k of FEATURES) gw[k] += err * this.z(features, k)
      }
      b -= (lr * gb) / n
      for (const k of FEATURES) {
        w[k] -= lr * (gw[k] / n + (lambda * (w[k] - this.prior.weights[k])) / n)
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
