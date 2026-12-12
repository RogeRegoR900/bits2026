import { addDays, featuresFor, type Sources } from './features'
import { STATE_MEMORY } from './nowcast'
import type { DayFeatures, FeatureKey, LabeledDay, Prediction } from './types'

/**
 * El futur no se sap: les variables d'un dia que encara no ha arribat són una estimació amb error.
 *
 * - Personals (son, estrès, activitat, fatiga, pols): previsió AR(1) apresa de la persona. Demà
 *   s'assembla molt a avui; d'aquí a una setmana, a la teva mitjana. L'error creix amb els dies:
 *   σ(h) = σ · √(1 − ρ^2h).
 * - Meteo: la previsió s'equivoca més com més lluny. Suposem 1,2 °C avui i 0,35 °C més cada dia,
 *   fins a 4,5 °C (a partir d'aquí, la previsió no diu més que el clima de l'època).
 *
 * El model fa la mitjana del risc sobre aquest error (vegeu `expectedRisk`).
 */

const PERSONAL = ['sleepHours', 'stress', 'activity', 'fatigue'] as const
type Personal = (typeof PERSONAL)[number]

/** Prior quan hi ha poques dades: desviació típica i persistència d'un dia a l'altre. */
const PRIOR: Record<Personal, { sd: number; rho: number }> = {
  sleepHours: { sd: 1, rho: 0.3 },
  stress: { sd: 2, rho: 0.6 },
  activity: { sd: 2, rho: 0.5 },
  fatigue: { sd: 2, rho: 0.5 },
}
const PRIOR_N = 10

export interface Habits {
  mean: Record<Personal, number>
  sd: Record<Personal, number>
  rho: Record<Personal, number>
  /** Últim dia amb registre: a partir d'aquí, les variables personals són previsió. */
  last?: string
}

/** Mitjana, desviació i autocorrelació d'un dia al següent dels últims 90 dies de registres. */
export function learnHabits(s: Sources, before: string): Habits {
  const days = [...s.checkins.values()].filter((c) => c.date < before && c.date >= addDays(before, -90)).sort((a, b) => a.date.localeCompare(b.date))
  const h = { mean: {}, sd: {}, rho: {}, last: [...s.checkins.keys()].filter((d) => d <= before).sort().at(-1) } as Habits
  for (const k of PERSONAL) {
    const xs = days.map((c) => c[k])
    const n = xs.length
    const m = n ? xs.reduce((a, b) => a + b, 0) / n : 0
    const v = n > 1 ? xs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1) : 0
    // Parelles de dies consecutius per a la persistència.
    let num = 0
    let pairs = 0
    for (let i = 1; i < n; i++) {
      if (addDays(days[i - 1].date, 1) !== days[i].date) continue
      num += (xs[i] - m) * (xs[i - 1] - m)
      pairs++
    }
    const rho = pairs > 2 && v > 0 ? Math.max(0, Math.min(0.95, num / pairs / v)) : PRIOR[k].rho
    h.mean[k] = n ? m : NaN
    h.sd[k] = Math.sqrt((v * n + PRIOR[k].sd ** 2 * PRIOR_N) / (n + PRIOR_N))
    h.rho[k] = (rho * pairs + PRIOR[k].rho * PRIOR_N) / (pairs + PRIOR_N)
  }
  return h
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

export interface FeatureForecast {
  /** Valor esperat de cada variable. */
  mean: DayFeatures
  /** Desviació típica (mateixes unitats). 0 = se sap. */
  sd: Partial<Record<FeatureKey, number>>
}

/**
 * Variables d'un dia (avui o futur) amb la seva incertesa. `today` és el primer dia de previsió
 * meteorològica (lead 0).
 */
export function forecastFeatures(day: string, today: string, s: Sources, habits: Habits): FeatureForecast {
  const mean = featuresFor(day, s)
  const sd: FeatureForecast['sd'] = {}

  // Meteo
  const lead = Math.max(0, daysBetween(today, day))
  const hasForecast = s.weather.has(day)
  const tErr = hasForecast ? Math.min(4.5, 1.2 + 0.35 * lead) : 4.5
  sd.tempMax = tErr
  sd.coldMin = tErr * 0.7 // només compta per sota de 12 °C
  sd.firstCold = tErr * 0.6
  sd.tempDelta24h = tErr * 0.5
  sd.humidity = hasForecast ? Math.min(12, 5 + 1.5 * lead) : 12
  sd.pressureDrop24h = hasForecast ? Math.min(4, 1 + 0.5 * lead) : 4

  // Personals: es parteix de l'últim registre. El son és de la nit abans del dia; l'estrès i
  // l'activitat que compten són els del dia anterior (vegeu `featuresFor`), i la fatiga, la dels 3 anteriors.
  const last = habits.last ? s.checkins.get(habits.last) : undefined
  const h = habits.last ? Math.max(0, daysBetween(habits.last, day)) : 7
  const ahead = (k: Personal, steps: number, fallback: number) => {
    const m = Number.isNaN(habits.mean[k]) ? fallback : habits.mean[k]
    return { x: m + habits.rho[k] ** steps * ((last?.[k] ?? m) - m), err: habits.sd[k] * Math.sqrt(1 - habits.rho[k] ** (2 * steps)) }
  }
  if (h > 0) {
    const sleep = ahead('sleepHours', h, mean.sleepHours)
    mean.sleepHours = sleep.x
    sd.sleepHours = sleep.err
    sd.restingHrDelta = 3 * Math.sqrt(1 - 0.5 ** (2 * h))
  }
  if (h > 1) {
    const stress = ahead('stress', h - 1, mean.stress)
    const activity = ahead('activity', h - 1, mean.activity)
    const fatigue = ahead('fatigue', h - 1, mean.fatigue3d)
    mean.stress = stress.x
    sd.stress = stress.err
    mean.activity = activity.x
    sd.activity = activity.err
    // Dels 3 dies anteriors, només són previsió els que encara no s'han registrat.
    const unknown = Math.min(3, h - 1)
    mean.fatigue3d = ((3 - unknown) * mean.fatigue3d + unknown * fatigue.x) / 3
    sd.fatigue3d = (fatigue.err * Math.sqrt(unknown)) / 3
  }
  return { mean, sd }
}

/** El que cal per saber quant es pot equivocar la previsió a qualsevol distància d'ara. */
export interface Horizon {
  /** Error típic de l'energia (0-1) en un dia de la persona, encara que se'n sàpiguen totes les variables. */
  state: number
  /** Desviació de la log-odds per les variables no sabudes, a 0, 24, 48... hores d'ara (mai no baixa). */
  inputs: number[]
}

/** Error d'ara mateix: el que hi ha entre el que dius (o mesura el rellotge) i com estàs. */
const NOW_ERROR = 0.02
/** Pendent energia / log-odds en un dia de risc mitjà. Constant, perquè la franja creixi sempre amb el temps. */
const SLOPE = 0.68 * 0.21
const STATE_PRIOR = { sd: 0.17, n: 10 }

/**
 * Aprèn el marge de la persona: quant s'ha separat la seva energia real (fatiga anotada) de la que
 * deia el model, i quant creix la incertesa de les variables dels dies que vénen.
 */
export function learnHorizon(past: LabeledDay[], s: Sources, riskOf: (f: DayFeatures) => number, week: Prediction[]): Horizon {
  let sq = STATE_PRIOR.sd ** 2 * STATE_PRIOR.n
  let n = STATE_PRIOR.n
  for (const d of past.slice(-90)) {
    const c = d.date ? s.checkins.get(d.date) : undefined
    if (!c) continue
    sq += (1 - c.fatigue * 0.08 - (0.2 + 0.68 * (1 - riskOf(d.features)))) ** 2
    n++
  }
  let top = 0
  // Ara mateix les variables se saben; a partir d'aquí, el que digui cada dia.
  const inputs = week.map((p, i) => (i === 0 ? 0 : (top = Math.max(top, p.uncertainty?.sd ?? 0))))
  return { state: Math.sqrt(sq / n), inputs }
}

/**
 * Marge (±, 0-1 en energia) a `hours` hores d'ara. Una sola corba contínua per a avui, demà i la
 * setmana: gairebé zero ara, creix de pressa les primeres hores (l'estat) i després a poc a poc
 * (temps, son, estrès). `stateHours`: hores des de l'última vegada que la persona ha dit com està;
 * si en fa moltes, tampoc no se sap del cert com està ara.
 */
export function horizonMargin(hz: Horizon, hours: number, stateHours = hours) {
  const h = Math.max(0, hours)
  const i = Math.min(hz.inputs.length - 1, Math.floor(h / 24))
  const j = Math.min(hz.inputs.length - 1, i + 1)
  const inputs = hz.inputs.length ? hz.inputs[i] + (hz.inputs[j] - hz.inputs[i]) * Math.min(1, h / 24 - i) : 0
  const state = hz.state * Math.sqrt(1 - Math.exp((-2 * Math.max(0, stateHours)) / STATE_MEMORY))
  return Math.hypot(NOW_ERROR, state, SLOPE * inputs)
}

/** Vores de la franja sense sortir mai de 0-1: a prop del límit, el marge s'arrodoneix en lloc de tallar-se. */
export function bandEdges(energy: number, up: number, down: number) {
  const soft = (m: number, room: number) => (room <= 0 ? 0 : room * (1 - Math.exp(-m / room)))
  return { lo: energy - soft(down, energy), hi: energy + soft(up, 1 - energy) }
}

/** Marge genèric quan només se sap la confiança (enllaç compartit): mateixa forma, valors típics. */
export const marginAt = (confidence: number, hours: number) =>
  horizonMargin({ state: STATE_PRIOR.sd + (1 - confidence) * 0.05, inputs: [0, 0.8, 1, 1.1, 1.2, 1.3, 1.4] }, hours)
