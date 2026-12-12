import type { WeatherHour } from '../db'
import type { FeatureKey, OpenWeights, Prediction } from './types'

/**
 * De la predicció (risc del dia) a allò que veu la persona: energia per hores i benestar
 * sobre 100. Tot el que és «model» viu a core/predictor; la UI només consumeix aquestes funcions.
 */

export interface HourEnergy {
  hour: number
  /** Energia estimada 0-1 per a aquella hora. */
  energy: number
  reason?: string
}

/**
 * Ritme típic de la fatiga en EM: millor al matí, pitjor a mitja tarda, una mica millor al vespre.
 * Continu perquè la corba no faci esglaons.
 */
const circadian = (h: number) => 0.06 - 0.16 * Math.exp(-((h - 16) ** 2) / (2 * 2.5 ** 2)) - 0.05 * Math.max(0, h - 21)

/** Corba d'energia horària: risc del dia + ritme circadiari + calor de cada hora (Uhthoff). */
export function energyCurve(dayRisk: number, hours: WeatherHour[], from = 7, to = 22): HourEnergy[] {
  const byHour = new Map(hours.map((h) => [Number(h.hour.slice(11, 13)), h]))
  return Array.from({ length: to - from + 1 }, (_, i) => {
    const hour = i + from
    const temp = byHour.get(hour % 24)?.temp
    const heat = temp !== undefined && temp > 27 ? -(temp - 27) * 0.04 : 0
    // risc 0 → ~0,88; risc 0,5 → ~0,55; risc 1 → ~0,2 (abans del ritme del dia)
    const energy = Math.max(0.03, Math.min(0.97, 0.2 + 0.68 * (1 - dayRisk) + circadian(hour) + heat))
    return { hour, energy, reason: heat < -0.08 ? `Calor (${Math.round(temp!)} °C)` : undefined }
  })
}

/** Energia (0-1) a una hora qualsevol, interpolant la corba. */
export function energyAt(curve: HourEnergy[], h: number) {
  if (!curve.length) return 0.5
  if (h <= curve[0].hour) return curve[0].energy
  for (let i = 0; i < curve.length - 1; i++) {
    const a = curve[i]
    const b = curve[i + 1]
    if (h <= b.hour) return a.energy + ((h - a.hour) / (b.hour - a.hour)) * (b.energy - a.energy)
  }
  return curve.at(-1)!.energy
}

/** Benestar sobre 100: ara (si es dona l'hora) o la mitjana de les hores de dia (9-21 h). */
export function wellbeing(curve: HourEnergy[], hour?: number) {
  if (hour !== undefined) return Math.round(energyAt(curve, hour) * 100)
  const day = curve.filter((c) => c.hour >= 9 && c.hour <= 21)
  return Math.round((day.reduce((s, c) => s + c.energy, 0) / Math.max(1, day.length)) * 100)
}

/** Benestar per a cada grau de fatiga (0-10): verd fins a 4, groc 5 i 6, vermell des de 7, com el Diari. */
const FATIGUE_SCORE = [100, 92, 84, 76, 68, 55, 45, 35, 25, 15, 5]
/** Fatiga que diu la persona → benestar sobre 100. L'única escala de tota l'app. */
export function fatigueScore(fatigue: number) {
  const f = Math.max(0, Math.min(10, fatigue))
  const i = Math.min(9, Math.floor(f))
  return Math.round(FATIGUE_SCORE[i] + (f - i) * (FATIGUE_SCORE[i + 1] - FATIGUE_SCORE[i]))
}

export type Band = 'good' | 'warn' | 'bad'
/** Llindars del número de benestar (docs/disseny.md): verd ≥ 65, groc 40–64, vermell < 40. */
export const bandOf = (score: number): Band => (score >= 65 ? 'good' : score >= 40 ? 'warn' : 'bad')

/**
 * Punts de benestar (sobre 100) que aporta cada factor ara mateix.
 * Impacte en log-odds × pendent de la sigmoide (risc·(1−risc)) × 100. Positiu = t'ajuda.
 */
export function contributions(p: Prediction) {
  const slope = p.risk * (1 - p.risk) * 100
  return p.factors.map((f) => ({ key: f.key, value: f.value, points: -f.impact * slope }))
}

/**
 * Els mateixos punts, però amb el temps d'una hora concreta: la calor, el fred i la humitat
 * es tornen a calcular amb els valors d'aquella hora (mateixos pesos oberts); la resta és del dia.
 */
export function contributionsAt(p: Prediction, w: OpenWeights, at?: WeatherHour) {
  const base = contributions(p)
  if (!at) return base
  const slope = p.risk * (1 - p.risk) * 100
  const hourly: Partial<Record<FeatureKey, number>> = { tempMax: at.temp, coldMin: Math.max(0, 12 - at.temp), humidity: at.humidity }
  return base.map((c) => {
    const x = hourly[c.key]
    if (x === undefined) return c
    const impact = w.weights[c.key] * ((x - w.mean[c.key]) / (w.std[c.key] || 1))
    return { ...c, value: x, points: -impact * slope }
  })
}

/** Marge d'incertesa (0-1 en energia) a `hoursAhead` hores vista: creix amb el temps i baixa amb la confiança. */
export const marginAt = (confidence: number, hoursAhead: number) => (0.05 + (1 - confidence) * 0.08) * (0.5 + Math.min(1, Math.max(0, hoursAhead) / 12))
