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
  /** Febre o infecció anotada avui o ahir (0/1). És una regla: el pes no s'aprèn. */
  'fever',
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
  /**
   * Dies semblants del teu historial (si n'hi ha prou): quants n'hi ha, quants van anar malament
   * i quant han mogut el risc (log-odds, positiu = més risc). `risk` ja ho inclou.
   */
  similar?: { days: number; bad: number; shift: number; modelRisk: number }
  /**
   * Quant no se sap d'aquest dia (desviació típica en log-odds, per les variables que encara són
   * previsió). `risk` ja és la mitjana sobre aquesta incertesa; `pointRisk`, el risc dels valors esperats.
   */
  uncertainty?: { sd: number; pointRisk: number }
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
  /** D'on surt cada pes inicial (només als pesos poblacionals). */
  sources?: Partial<Record<FeatureKey, string>>
}

export interface LabeledDay {
  features: DayFeatures
  badDay: boolean
  /** Data del dia (YYYY-MM-DD): serveix per donar més pes als dies recents. */
  date?: string
}

export interface Predictor {
  readonly name: string
  getWeights(): OpenWeights
  train(history: LabeledDay[]): void
  /** `sd`: desviació típica de les variables que encara no se saben (vegeu uncertainty.ts). */
  predict(features: DayFeatures, horizon?: Prediction['horizon'], sd?: Partial<DayFeatures>): Prediction
}
