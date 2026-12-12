/** Contracte comú per a qualsevol model. El model entrenat de l'equip (p. ex. ONNX) ha d'implementar-lo. */

export const FEATURES = [
  'tempMax',
  'coldMin',
  'firstCold',
  'tempDelta24h',
  'daylight',
  'humidity',
  'pressureDrop24h',
  'sleepHours',
  'stress',
  'activity',
  'fatigue3d',
  'daysSinceRelapse',
  'restingHrDelta',
] as const

export type FeatureKey = (typeof FEATURES)[number]
export type DayFeatures = Record<FeatureKey, number>

export interface Factor {
  key: FeatureKey
  label: string
  value: number
  /** Contribució a la log-odds respecte a un dia habitual. Positiu = augmenta el risc. */
  impact: number
}

export interface Prediction {
  /** Probabilitat (0-1) de tenir un mal dia (fatiga alta o episodi). */
  risk: number
  horizon: '24h' | '48h'
  factors: Factor[]
  /** 0-1, creix amb els dies registrats per la persona. */
  confidence: number
}

/** Pesos oberts: el que veuen l'usuari i el metge. */
export interface OpenWeights {
  version: string
  description: string
  bias: number
  weights: Record<FeatureKey, number>
  /** Normalització: z = (x - mean) / std */
  mean: Record<FeatureKey, number>
  std: Record<FeatureKey, number>
  trainedOn: { days: number; source: 'population-synthetic' | 'personal' }
}

export interface LabeledDay {
  features: DayFeatures
  badDay: boolean
}

export interface Predictor {
  readonly name: string
  getWeights(): OpenWeights
  train(history: LabeledDay[]): void
  predict(features: DayFeatures, horizon?: Prediction['horizon']): Prediction
}
