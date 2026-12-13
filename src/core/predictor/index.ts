/**
 * Entrada única al model. La UI importa d'aquí i de cap altre fitxer de core/predictor.
 * Per canviar el model (p. ex. un ONNX entrenat), implementeu `Predictor` (types.ts) i
 * substituïu `LogisticPredictor` a `createModel`. Vegeu docs/model.md, «Com canviar el model».
 */
export { FEATURES, type DayFeatures, type Factor, type FeatureKey, type OpenWeights, type Prediction, type Predictor } from './types'
export { FEATURE_LABELS } from './labels'
export { addDays, buildSources, featuresFor, isoDay, labeledHistory, isBadDay, inRelapse } from './features'
export { energyCurve, energyAt, wellbeing, fatigueScore, bandOf, contributions, contributionsAt, hourShift, timingAt, PERSONAL_PEAK, type HourEnergy, type Band } from './energy'
export { priorFor } from './prior'
export { withSimilarDays } from './similar'
export { episodePattern, episodeChance, type EpisodePattern } from './pattern'
export { nowcast, STATE_MEMORY, type LivePart, type Nowcast } from './nowcast'
export { ALERT_FROM, attackWindow, type AttackWindow } from './alert'
export { HALF_LIFE_DAYS, expectedRisk } from './logistic'
export { bandEdges, forecastFeatures, horizonMargin, learnHabits, learnHorizon, marginAt, type FeatureForecast, type Habits, type Horizon } from './uncertainty'

import { LogisticPredictor } from './logistic'
import { priorFor } from './prior'
import type { Sensitivity } from '../prefs/prefs'

/** El model que fa servir l'app. */
export const createModel = (sensitivity: Sensitivity[]) => new LogisticPredictor(priorFor(sensitivity))
export { LogisticPredictor }
