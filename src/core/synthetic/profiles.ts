import type { Aid, CostCategory, Expense } from '../db'
import type { Condition, Sensitivity, WearableKind } from '../prefs/prefs'
import type { FeatureKey } from '../predictor/types'
import type { SymptomKey } from '../catalog'

/**
 * Perfils demo (persones inventades). Cada un té una «veritat» de pesos diferent
 * perquè la demo ensenyi que el model aprèn patrons individuals:
 * - Marta: la calor la tomba (el cas típic d'Uhthoff, 58 %).
 * - Jordi: el fred i els canvis bruscos (el 13 % només fred).
 * - Núria: ELA, molta dependència i molta despesa: el cost ocult en estat pur.
 */
export interface DemoProfile {
  id: string
  name: string
  age: number
  condition: Condition
  sensitivity: Sensitivity[]
  city: { name: string; lat: number; lon: number }
  wearable: WearableKind | null
  /** Pesos «reals» d'aquesta persona (els que el model ha de descobrir). */
  truth: Partial<Record<FeatureKey, number>>
  /** Biaix: com de sovint té mals dies. */
  bias: number
  symptoms: SymptomKey[]
  /** Despeses recurrents (es posen una vegada). */
  recurring: { amount: number; category: CostCategory; every: 'week' | 'month'; note: string; hours?: number; startDaysAgo: number }[]
  /** Despeses puntuals: dies enrere des d'avui. */
  once: { daysAgo: number; amount: number; category: CostCategory; note: string }[]
  /** Hores de cura familiar en els mals dies. */
  careHoursBadDay: number
  aids: (Omit<Aid, 'appliedAt' | 'resolvedAt' | 'payAt'> & { appliedDaysAgo?: number; resolvedDaysAgo?: number; payInDays?: number })[]
  relapses: number
}

export const PROFILES: DemoProfile[] = [
  {
    id: 'marta',
    name: 'Marta',
    age: 34,
    condition: 'EM',
    sensitivity: ['heat'],
    city: { name: 'Barcelona', lat: 41.39, lon: 2.17 },
    wearable: 'health-connect',
    truth: { tempMax: 1.1, sleepHours: -0.7, stress: 0.35, coldMin: 0.05 },
    bias: -1.2,
    symptoms: ['fatigue', 'vision', 'tingling', 'cognition'],
    recurring: [
      { amount: 40, category: 'terapia', every: 'week', note: 'Fisioteràpia', startDaysAgo: 330 },
      { amount: 48.5, category: 'medicacio', every: 'month', note: 'Copagament de medicació', startDaysAgo: 360 },
      { amount: 22, category: 'transport', every: 'month', note: 'Taxi a l’hospital de dia', startDaysAgo: 300 },
    ],
    once: [
      { daysAgo: 320, amount: 1250, category: 'casa', note: 'Canviar la banyera per una dutxa' },
      { daysAgo: 260, amount: 180, category: 'material', note: 'Armilla refrigerant' },
      { daysAgo: 150, amount: 95, category: 'altres', note: 'Ventilador i aire condicionat portàtil (part)' },
      { daysAgo: 40, amount: 60, category: 'terapia', note: 'Psicòloga' },
    ],
    careHoursBadDay: 2,
    aids: [
      { kind: 'discapacitat', name: 'Reconeixement del grau de discapacitat', amount: 0, period: 'once', status: 'concedit', covers: [], appliedDaysAgo: 350, resolvedDaysAgo: 205 },
      { kind: 'habitatge', name: 'Subvencions per adaptar l’interior de l’habitatge', amount: 900, period: 'once', status: 'pendent', covers: ['casa'], appliedDaysAgo: 300 },
      { kind: 'entitat', name: 'Ajuts d’entitats (FEM i altres)', amount: 60, period: 'month', status: 'concedit', covers: ['terapia'], appliedDaysAgo: 120, resolvedDaysAgo: 75, payInDays: -60 },
      { kind: 'matricula', name: 'Matrícula gratuïta a la universitat', amount: 1100, period: 'once', status: 'preparant', covers: ['altres'], docs: ['dni'] },
    ],
    relapses: 2,
  },
  {
    id: 'jordi',
    name: 'Jordi',
    age: 52,
    condition: 'EM',
    sensitivity: ['cold'],
    city: { name: 'Vic', lat: 41.93, lon: 2.25 },
    wearable: 'garmin',
    truth: { tempMax: 0.1, coldMin: 0.8, firstCold: 0.7, tempDelta24h: 0.6, activity: 0.3 },
    bias: -1.3,
    symptoms: ['pain', 'gait', 'weakness', 'fatigue'],
    recurring: [
      { amount: 35, category: 'terapia', every: 'week', note: 'Fisioteràpia', startDaysAgo: 360 },
      { amount: 30, category: 'medicacio', every: 'month', note: 'Relaxants musculars', startDaysAgo: 340 },
      { amount: 45, category: 'transport', every: 'month', note: 'Gasolina i aparcament a l’hospital', startDaysAgo: 360 },
    ],
    once: [
      { daysAgo: 280, amount: 420, category: 'material', note: 'Bastó i ortesi de turmell' },
      { daysAgo: 70, amount: 160, category: 'altres', note: 'Escalfador elèctric' },
    ],
    careHoursBadDay: 3,
    aids: [
      { kind: 'discapacitat', name: 'Reconeixement del grau de discapacitat', amount: 0, period: 'once', status: 'concedit', covers: [], appliedDaysAgo: 600, resolvedDaysAgo: 430 },
      { kind: 'incapacitat', name: 'Incapacitat permanent', amount: 980, period: 'month', status: 'pendent', covers: ['feina'], appliedDaysAgo: 140 },
      { kind: 'pua', name: 'Ajuts d’atenció social a persones amb discapacitat (PUA)', amount: 300, period: 'once', status: 'concedit', covers: ['material'], appliedDaysAgo: 270, resolvedDaysAgo: 90, payInDays: 12 },
    ],
    relapses: 1,
  },
  {
    id: 'nuria',
    name: 'Núria',
    age: 61,
    condition: 'ELA',
    sensitivity: ['none'],
    city: { name: 'Girona', lat: 41.98, lon: 2.82 },
    wearable: 'apple',
    truth: { tempMax: 0.5, fatigue3d: 0.9, sleepHours: -0.5, restingHrDelta: 0.4 },
    bias: -0.7,
    symptoms: ['weakness', 'fatigue', 'gait', 'mood'],
    recurring: [
      { amount: 1450, category: 'cuidador', every: 'month', note: 'Cuidadora de dia', startDaysAgo: 240 },
      { amount: 60, category: 'terapia', every: 'week', note: 'Logopèdia', startDaysAgo: 300 },
      { amount: 85, category: 'medicacio', every: 'month', note: 'Medicació i suplements', startDaysAgo: 360 },
      { amount: 70, category: 'transport', every: 'month', note: 'Taxi adaptat', startDaysAgo: 250 },
    ],
    once: [
      { daysAgo: 230, amount: 3400, category: 'material', note: 'Cadira de rodes elèctrica (part no coberta)' },
      { daysAgo: 200, amount: 2100, category: 'casa', note: 'Rampa i porta del bany' },
      { daysAgo: 120, amount: 950, category: 'material', note: 'Llit articulat' },
      { daysAgo: 45, amount: 600, category: 'material', note: 'Comunicador amb els ulls (lloguer)' },
    ],
    careHoursBadDay: 6,
    aids: [
      { kind: 'dependencia', name: 'Prestació per dependència', amount: 400, period: 'month', status: 'pendent', covers: ['cures', 'cuidador'], appliedDaysAgo: 275, retroactive: true },
      { kind: 'ela-grau3', name: 'Grau III+ de dependència per a l’ELA', amount: 4929.5, period: 'month', status: 'preparant', covers: ['cures', 'cuidador'], docs: ['dni', 'tsi'] },
      { kind: 'pua', name: 'Ajuts d’atenció social a persones amb discapacitat (PUA)', amount: 1200, period: 'once', status: 'concedit', covers: ['material'], appliedDaysAgo: 225, resolvedDaysAgo: 60, payInDays: -30 },
      { kind: 'discapacitat', name: 'Reconeixement del grau de discapacitat', amount: 0, period: 'once', status: 'concedit', covers: [], appliedDaysAgo: 330, resolvedDaysAgo: 250 },
    ],
    relapses: 0,
  },
]

export const profileById = (id: string) => PROFILES.find((p) => p.id === id)

export type { Expense }
