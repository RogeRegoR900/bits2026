import { recencyWeights } from './logistic'
import { zOf } from './scale'
import { FEATURES, type DayFeatures, type LabeledDay, type OpenWeights, type Prediction } from './types'

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))
const logit = (p: number) => Math.log(p / (1 - p))

/** Quants dies semblants es miren i quant poden moure, com a màxim, la predicció del model. */
const K = 12
const MAX_TRUST = 0.4

/**
 * Dies semblants («casos com aquest»): els K dies del teu historial més propers a aquest,
 * mesurant la distància sobretot en els factors que més pesen per a tu (|pes|), i donant més
 * valor als recents. Si en aquests dies et va anar pitjor (o millor) del que diu el model,
 * la predicció s'hi acosta, com a molt un 40 % i només si hi ha prou dies.
 */
export function withSimilarDays(p: Prediction, features: DayFeatures, history: LabeledDay[], w: OpenWeights): Prediction {
  if (history.length < K * 2) return p
  const z = (f: DayFeatures, k: (typeof FEATURES)[number]) => zOf(w, k, f[k])
  const rw = recencyWeights(history)
  const near = history
    .map((h, i) => ({
      bad: h.badDay,
      rec: rw[i],
      d: Math.sqrt(FEATURES.reduce((s, k) => s + (Math.abs(w.weights[k]) + 0.1) * (z(h.features, k) - z(features, k)) ** 2, 0)),
    }))
    .sort((a, b) => a.d - b.d)
    .slice(0, K)
  // Pes de cada veí: més a prop i més recent, més compta.
  const ws = near.map((n) => n.rec / (1 + n.d))
  const total = ws.reduce((a, b) => a + b, 0)
  const badW = near.reduce((s, n, i) => s + (n.bad ? ws[i] : 0), 0)
  // Suavitzat cap al que diu el model (equival a 2 dies «virtuals» del model).
  const rate = (badW + 2 * p.risk) / (total + 2)
  const trust = MAX_TRUST * (total / (total + 4))
  const base = logit(Math.min(0.99, Math.max(0.01, p.risk)))
  const shift = trust * (logit(Math.min(0.99, Math.max(0.01, rate))) - base)
  return {
    ...p,
    risk: sigmoid(base + shift),
    similar: { days: near.length, bad: near.filter((n) => n.bad).length, shift, modelRisk: p.risk },
  }
}
