import type { WeatherHour } from '../db'
import type { FeatureKey, OpenWeights, Prediction } from './types'
import { zOf } from './scale'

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

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x))
const logit = (p: number) => Math.log(Math.max(1e-4, p) / Math.max(1e-4, 1 - p))

/**
 * Hora del dia en què més es nota cada factor personal (el gràfic hi posa la icona): el son curt,
 * en llevar-se i al matí; l'estrès o l'ànim i el cansament acumulat, a la tarda.
 */
export const PERSONAL_PEAK: Partial<Record<FeatureKey, number>> = {
  sleepHours: 9,
  restingHrDelta: 9,
  daysSinceRelapse: 11,
  activity: 12,
  stress: 16,
  fatigue3d: 17,
}
/** Quant es concentra un factor personal a la seva hora (0 = igual tot el dia). */
const TIMING = 1.1
const SPREAD = 2.8
const DAY_HOURS = Array.from({ length: 13 }, (_, i) => 9 + i)
const bump = (h: number, peak: number) => Math.exp(-((h - peak) ** 2) / (2 * SPREAD ** 2))
/**
 * Pes d'un factor personal a l'hora h respecte de la seva mitjana del dia: més a prop de la seva hora,
 * més. La mitjana de 9 a 21 h és 1, de manera que el dia sencer no canvia.
 */
export function timingAt(k: FeatureKey, h: number) {
  const peak = PERSONAL_PEAK[k]
  if (peak === undefined) return 1
  const mean = DAY_HOURS.reduce((a, x) => a + bump(x, peak), 0) / DAY_HOURS.length
  return Math.max(0.2, 1 + TIMING * (bump(h, peak) - mean))
}

/** Valors del temps d'una hora, en les variables del model que canvien d'hora en hora. */
const hourlyValues = (at: WeatherHour): Partial<Record<FeatureKey, number>> => ({ tempMax: at.temp, coldMin: Math.max(0, 12 - at.temp), humidity: at.humidity })

/**
 * Canvi de la log-odds a l'hora h respecte del dia: el temps d'aquella hora (el fred del matí, la
 * calor del migdia, la humitat de la boira) i els factors personals a l'hora en què més es noten.
 * Els mateixos pesos oberts; només es reparteixen al llarg del dia.
 */
export function hourShift(p: Prediction, w: OpenWeights, hours: WeatherHour[]) {
  const byHour = new Map(hours.map((x) => [Number(x.hour.slice(11, 13)), x]))
  return (h: number) => {
    let d = 0
    const at = byHour.get(Math.round(h) % 24)
    const hv = at ? hourlyValues(at) : {}
    for (const f of p.factors) {
      const x = hv[f.key]
      if (x !== undefined) d += w.weights[f.key] * zOf(w, f.key, x) - f.impact
      else if (PERSONAL_PEAK[f.key] !== undefined) d += f.impact * (timingAt(f.key, h) - 1)
    }
    return d
  }
}

/**
 * Corba d'energia horària: risc del dia + ritme circadiari + calor forta (Uhthoff) i, si es dona,
 * `shift`: el canvi de log-odds de cada hora (hourShift).
 */
export function energyCurve(dayRisk: number, hours: WeatherHour[], from = 7, to = 22, shift?: (h: number) => number): HourEnergy[] {
  const byHour = new Map(hours.map((h) => [Number(h.hour.slice(11, 13)), h]))
  const base = logit(dayRisk)
  return Array.from({ length: to - from + 1 }, (_, i) => {
    const hour = i + from
    const temp = byHour.get(hour % 24)?.temp
    const heat = temp !== undefined && temp > 27 ? -(temp - 27) * 0.04 : 0
    const risk = shift ? sigmoid(base + shift(hour)) : dayRisk
    // risc 0 → ~0,88; risc 0,5 → ~0,55; risc 1 → ~0,2 (abans del ritme del dia)
    const energy = Math.max(0.03, Math.min(0.97, 0.2 + 0.68 * (1 - risk) + circadian(hour) + heat))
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

/** Energia que treu un risc (0-1), en punts sobre 100: la mateixa escala que energyCurve. */
const SPAN = 68
/** Punts que aporta un factor: l'energia que tindries sense ell menys la que tens. Positiu = t'ajuda. */
const pointsOf = (L: number, impact: number) => SPAN * (sigmoid(L) - sigmoid(L - impact)) * -1

/**
 * Punts de benestar (sobre 100) que aporta cada factor el dia: quanta energia hi hauria sense ell
 * (impacte en log-odds, positiu = et pesa). No sumen exactament: la sigmoide no és una recta.
 */
export function contributions(p: Prediction) {
  const L = logit(p.risk)
  return p.factors.map((f) => ({ key: f.key, value: f.value, impact: f.impact, points: pointsOf(L, f.impact) }))
}

/**
 * Els mateixos punts, però a una hora concreta: la calor, el fred i la humitat es tornen a calcular
 * amb els valors d'aquella hora (mateixos pesos oberts) i els factors personals pesen més a prop de la seva hora.
 */
export function contributionsAt(p: Prediction, w: OpenWeights, at?: WeatherHour) {
  if (!at) return contributions(p)
  const h = Number(at.hour.slice(11, 13))
  const L = logit(p.risk) + hourShift(p, w, [at])(h)
  const hourly = hourlyValues(at)
  return p.factors.map((f) => {
    const x = hourly[f.key]
    const impact = x !== undefined ? w.weights[f.key] * zOf(w, f.key, x) : f.impact * timingAt(f.key, h)
    return { key: f.key, value: x ?? f.value, impact, points: pointsOf(L, impact) }
  })
}
