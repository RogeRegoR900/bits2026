import type { Aid, CostCategory, Expense } from '../db'
import type { Sensitivity, WearableKind } from '../prefs/prefs'
import type { FeatureKey } from '../predictor/types'
import type { SymptomKey } from '../catalog'

/**
 * Perfils demo (persones inventades), amb tres anys de registres i la meteo real de la seva ciutat.
 * Cada un té una «veritat» de pesos diferent perquè la demo ensenyi que el model aprèn patrons
 * individuals, i un guió per al dia d'avui que fa que el dia tingui un mal moment i un de bo:
 * - Jordi (EM secundària progressiva, Vic): el fred. Matí glaçat i dolent, tarda molt millor.
 * - Marta (EM remitent-recurrent, Barcelona): l'estrès i el cansament. Bon matí, tarda difícil.
 * - Núria (EM primària progressiva, Girona): la humitat i el son. Només el migdia és bo.
 * - Laia: la demo completa. Li afecta tot el clima i té de tot: brots, els vuit símptomes,
 *   despeses de totes les categories i ajuts en tots els estats.
 */

/** El dia de la demo: com ha dormit, com han anat els últims dies i què ha anotat avui (només el que ja ha passat). */
export interface TodayScript {
  /** Hores de son de la nit passada (rellotge). Sense guió, les que surtin. */
  sleep?: number
  /** Pols en repòs respecte del seu habitual. */
  hr?: number
  /** Els tres últims dies, del més antic a ahir: fatiga (1-10) i estrès o ànim (0-10). */
  recent?: { fatigue: number; stress: number }[]
  /** «Com estic» d'avui: hora i fatiga (1-10). */
  checks: { h: number; fatigue: number }[]
  /** Episodis d'avui: hora d'inici, durada (h), símptoma i intensitat. */
  episodes?: { h: number; dur: number; type: SymptomKey; intensity: number }[]
  /** Activitat d'avui: hora, minuts i què. */
  activities: { h: number; minutes: number; what: string }[]
}
export interface DemoProfile {
  id: string
  name: string
  age: number
  /** Forma d'EM, com la diria l'equip clínic. */
  type: string
  today?: TodayScript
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
    type: 'EM remitent-recurrent',
    sensitivity: ['heat'],
    city: { name: 'Barcelona', lat: 41.39, lon: 2.17 },
    wearable: 'health-connect',
    truth: { tempMax: 1.1, sleepHours: -0.7, stress: 0.9, fatigue3d: 0.8, coldMin: 0.05 },
    bias: -1.9,
    // Setmana de tancament a la feina: dorm bé, però l'estrès i el cansament pesen a la tarda.
    today: {
      sleep: 7.6,
      recent: [{ fatigue: 6, stress: 8 }, { fatigue: 7, stress: 9 }, { fatigue: 7, stress: 9 }],
      checks: [{ h: 8.6, fatigue: 3 }, { h: 11.3, fatigue: 3 }, { h: 15.2, fatigue: 7 }],
      episodes: [{ h: 14.7, dur: 1.5, type: 'tingling', intensity: 3 }],
      activities: [{ h: 10.2, minutes: 25, what: 'Caminar' }],
    },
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
      { daysAgo: 0, amount: 12, category: 'medicacio', note: 'Farmàcia' },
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
    type: 'EM secundària progressiva',
    sensitivity: ['cold', 'swings'],
    city: { name: 'Vic', lat: 41.93, lon: 2.25 },
    wearable: 'garmin',
    truth: { tempMax: 0, coldMin: 1.6, firstCold: 0.2, tempDelta24h: 0.3, sleepHours: -0.5, activity: 0.2 },
    bias: -2.2,
    // Glaçada a Vic: el fred li encarcara les cames i dorm malament. Quan surt el sol, remunta.
    today: {
      sleep: 6.1,
      hr: 2,
      recent: [{ fatigue: 3, stress: 3 }, { fatigue: 4, stress: 3 }, { fatigue: 4, stress: 3 }],
      checks: [{ h: 8.2, fatigue: 6 }, { h: 12.6, fatigue: 3 }, { h: 16.1, fatigue: 2 }],
      episodes: [{ h: 8.8, dur: 1.5, type: 'pain', intensity: 2 }, { h: 8.8, dur: 1.5, type: 'gait', intensity: 2 }],
      activities: [{ h: 10.9, minutes: 15, what: 'Estiraments' }, { h: 14.5, minutes: 30, what: 'Caminar' }],
    },
    symptoms: ['pain', 'gait', 'weakness', 'fatigue'],
    recurring: [
      { amount: 35, category: 'terapia', every: 'week', note: 'Fisioteràpia', startDaysAgo: 360 },
      { amount: 30, category: 'medicacio', every: 'month', note: 'Relaxants musculars', startDaysAgo: 340 },
      { amount: 45, category: 'transport', every: 'month', note: 'Gasolina i aparcament a l’hospital', startDaysAgo: 360 },
    ],
    once: [
      { daysAgo: 280, amount: 420, category: 'material', note: 'Bastó i ortesi de turmell' },
      { daysAgo: 70, amount: 160, category: 'altres', note: 'Escalfador elèctric' },
      { daysAgo: 0, amount: 9, category: 'transport', note: 'Taxi' },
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
    type: 'EM primària progressiva',
    sensitivity: ['humid'],
    city: { name: 'Girona', lat: 41.98, lon: 2.82 },
    wearable: 'apple',
    truth: { tempMax: 0.5, coldMin: 0, firstCold: 0, humidity: 0.9, fatigue3d: 0.9, sleepHours: -0.9, restingHrDelta: 0.3 },
    bias: -2.1,
    // Humitat i una nit dolenta: matí pesat, una bona estona al migdia (aire sec) i el cansament torna al vespre.
    today: {
      sleep: 5.4,
      hr: 1,
      recent: [{ fatigue: 5, stress: 2 }, { fatigue: 5, stress: 2 }, { fatigue: 6, stress: 2 }],
      checks: [{ h: 9.1, fatigue: 7 }, { h: 12.4, fatigue: 3 }, { h: 18.3, fatigue: 8 }],
      episodes: [{ h: 17.6, dur: 2, type: 'weakness', intensity: 3 }],
      activities: [{ h: 11.2, minutes: 30, what: 'Fisioteràpia' }],
    },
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
      { daysAgo: 45, amount: 600, category: 'material', note: 'Grua de transferència (lloguer)' },
      { daysAgo: 0, amount: 18, category: 'transport', note: 'Taxi adaptat' },
    ],
    careHoursBadDay: 6,
    aids: [
      { kind: 'dependencia', name: 'Prestació per dependència', amount: 400, period: 'month', status: 'pendent', covers: ['cures', 'cuidador'], appliedDaysAgo: 275, retroactive: true },
      { kind: 'pua', name: 'Ajuts d’atenció social a persones amb discapacitat (PUA)', amount: 1200, period: 'once', status: 'concedit', covers: ['material'], appliedDaysAgo: 225, resolvedDaysAgo: 60, payInDays: -30 },
      { kind: 'discapacitat', name: 'Reconeixement del grau de discapacitat', amount: 0, period: 'once', status: 'concedit', covers: [], appliedDaysAgo: 330, resolvedDaysAgo: 250 },
    ],
    relapses: 0,
  },
  {
    id: 'laia',
    name: 'Laia',
    age: 45,
    type: 'EM remitent-recurrent',
    sensitivity: ['heat', 'cold', 'swings', 'humid'],
    city: { name: 'Tarragona', lat: 41.12, lon: 1.25 },
    wearable: 'apple',
    truth: { tempMax: 0.8, coldMin: 0.4, tempDelta24h: 0.4, humidity: 0.3, sleepHours: -0.6, stress: 0.5 },
    bias: -1.9,
    today: {
      checks: [{ h: 8.9, fatigue: 5 }, { h: 11.3, fatigue: 3 }, { h: 17.2, fatigue: 4 }],
      activities: [{ h: 13, minutes: 30, what: 'Caminar' }],
    },
    symptoms: ['fatigue', 'weakness', 'gait', 'cognition', 'vision', 'pain', 'tingling', 'mood'],
    recurring: [
      { amount: 40, category: 'terapia', every: 'week', note: 'Fisioteràpia', startDaysAgo: 364 },
      { amount: 55, category: 'medicacio', every: 'month', note: 'Copagament de medicació', startDaysAgo: 364 },
      { amount: 35, category: 'transport', every: 'month', note: 'Aparcament i tren a l’hospital', startDaysAgo: 360 },
      { amount: 48, category: 'cuidador', every: 'week', note: 'Ajuda a casa, 4 h', startDaysAgo: 210 },
    ],
    once: [
      { daysAgo: 345, amount: 220, category: 'material', note: 'Armilla i mocador refrigerants' },
      { daysAgo: 290, amount: 890, category: 'casa', note: 'Aire condicionat al dormitori' },
      { daysAgo: 215, amount: 140, category: 'altres', note: 'Informe mèdic privat' },
      { daysAgo: 160, amount: 1480, category: 'casa', note: 'Plat de dutxa i barres al bany' },
      { daysAgo: 95, amount: 310, category: 'material', note: 'Bastó plegable i plantilles' },
      { daysAgo: 50, amount: 180, category: 'terapia', note: 'Psicòloga, 3 sessions' },
      { daysAgo: 12, amount: 75, category: 'altres', note: 'Manta elèctrica' },
      { daysAgo: 0, amount: 14, category: 'medicacio', note: 'Farmàcia' },
    ],
    careHoursBadDay: 3,
    aids: [
      { kind: 'discapacitat', name: 'Reconeixement del grau de discapacitat', amount: 0, period: 'once', status: 'concedit', covers: [], appliedDaysAgo: 355, resolvedDaysAgo: 190 },
      { kind: 'entitat', name: 'Ajuts d’entitats (FEM i altres)', amount: 80, period: 'month', status: 'concedit', covers: ['terapia'], appliedDaysAgo: 300, resolvedDaysAgo: 250, payInDays: -220 },
      { kind: 'pua', name: 'Ajuts d’atenció social a persones amb discapacitat (PUA)', amount: 600, period: 'once', status: 'concedit', covers: ['material'], appliedDaysAgo: 170, resolvedDaysAgo: 30, payInDays: 20 },
      { kind: 'habitatge', name: 'Subvencions per adaptar l’interior de l’habitatge', amount: 1200, period: 'once', status: 'pendent', covers: ['casa'], appliedDaysAgo: 150 },
      { kind: 'dependencia', name: 'Prestació per dependència', amount: 290, period: 'month', status: 'pendent', covers: ['cures', 'cuidador'], appliedDaysAgo: 200, retroactive: true },
      { kind: 'incapacitat', name: 'Incapacitat permanent', amount: 850, period: 'month', status: 'denegat', covers: ['feina'], appliedDaysAgo: 320, resolvedDaysAgo: 110 },
      { kind: 'matricula', name: 'Matrícula gratuïta a la universitat', amount: 1100, period: 'once', status: 'preparant', covers: ['altres'], docs: ['dni'] },
    ],
    relapses: 2,
  },
]

export const profileById = (id: string) => PROFILES.find((p) => p.id === id)

export type { Expense }
