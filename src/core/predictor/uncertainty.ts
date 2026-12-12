import { addDays, featuresFor, type Sources } from './features'
import type { DayFeatures, FeatureKey } from './types'

/**
 * El futur no se sap: les variables d'un dia que encara no ha arribat són una estimació amb error.
 *
 * - Personals (son, estrès, activitat, fatiga, pols): previsió AR(1) apresa de la persona. Demà
 *   s'assembla molt a avui; d'aquí a una setmana, a la teva mitjana. L'error creix amb els dies:
 *   σ(h) = σ · √(1 − ρ^2h).
 * - Meteo: la previsió s'equivoca més com més lluny (≈ 1,2 °C el primer dia i 0,6 °C més cada dia,
 *   ordre de magnitud dels models globals), fins a l'error del clima (5 °C), que és el sostre.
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
  const h = { mean: {}, sd: {}, rho: {}, last: days.at(-1)?.date } as Habits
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
  const tErr = hasForecast ? Math.min(5, 1.2 + 0.6 * lead) : 5
  sd.tempMax = tErr
  sd.coldMin = tErr * 0.7 // només compta per sota de 12 °C
  sd.firstCold = tErr * 0.6
  sd.tempDelta24h = tErr * 0.5
  sd.humidity = hasForecast ? Math.min(12, 5 + 1.5 * lead) : 12
  sd.pressureDrop24h = hasForecast ? Math.min(4, 1 + 0.5 * lead) : 4

  // Personals: quants dies fa de l'últim registre.
  const h = habits.last ? Math.max(0, daysBetween(habits.last, day) - (s.checkins.has(day) ? 1 : 0)) : 7
  if (h > 0) {
    const ar = (k: Personal, x: number) => {
      const m = Number.isNaN(habits.mean[k]) ? x : habits.mean[k]
      return m + habits.rho[k] ** h * (x - m)
    }
    const err = (k: Personal) => habits.sd[k] * Math.sqrt(1 - habits.rho[k] ** (2 * h))
    mean.sleepHours = ar('sleepHours', mean.sleepHours)
    mean.stress = ar('stress', mean.stress)
    mean.activity = ar('activity', mean.activity)
    mean.fatigue3d = ar('fatigue', mean.fatigue3d)
    sd.sleepHours = err('sleepHours')
    sd.stress = err('stress')
    sd.activity = err('activity')
    // La mitjana de 3 dies varia menys que un dia sol, i els dies ja registrats no varien.
    sd.fatigue3d = (err('fatigue') * Math.min(h, 3)) / 3 / Math.sqrt(Math.min(h, 3))
    sd.restingHrDelta = 3 * Math.sqrt(1 - 0.5 ** (2 * h))
  }
  return { mean, sd }
}
