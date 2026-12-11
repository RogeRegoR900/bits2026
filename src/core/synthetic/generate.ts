import { db, clearAll, type Aid, type Checkin, type Episode, type Expense, type WeatherHour, type WearableDay } from '../db'
import { addDays, buildSources, featuresFor, isoDay } from '../predictor/features'
import type { FeatureKey } from '../predictor/types'
import populationWeights from '../predictor/population-weights.json'

/** PRNG determinista perquè la demo sigui reproduïble. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))

/**
 * Pacient sintètic: la "veritat" d'aquesta persona és més sensible a la calor i al son
 * que la mitjana poblacional, perquè la demo mostri com el model aprèn patrons individuals.
 */
const PERSON_WEIGHTS: Record<FeatureKey, number> = {
  ...(populationWeights.weights as Record<FeatureKey, number>),
  tempMax: 1.1,
  sleepHours: -0.7,
  stress: 0.35,
}

const SYMPTOMS = ['fatiga', 'formigueig', 'visió borrosa', 'equilibri', 'dolor', 'boira mental']

export async function generateDemoPatient({ days = 365, seed = 42 } = {}) {
  const rnd = mulberry32(seed)
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd())
  const today = isoDay(new Date())
  const start = addDays(today, -days)

  // Meteo horària tipus Barcelona (estacionalitat + onades de calor + fronts)
  const weather: WeatherHour[] = []
  let pressure = 1015
  let anomaly = 0
  for (let d = 0; d <= days + 2; d++) {
    const day = addDays(start, d)
    const doy = (Date.parse(day) - Date.parse(day.slice(0, 4) + '-01-01')) / 86_400_000
    const seasonal = 16.5 + 7.5 * Math.sin(((doy - 110) / 365) * 2 * Math.PI)
    anomaly = 0.8 * anomaly + gauss() * 1.6
    if (rnd() < 0.03) anomaly += 5 // onada de calor
    pressure = clamp(pressure + gauss() * 3 - (pressure - 1015) * 0.15, 990, 1035)
    for (let h = 0; h < 24; h++) {
      weather.push({
        hour: `${day}T${String(h).padStart(2, '0')}:00`,
        temp: +(seasonal + anomaly + 4 * Math.sin(((h - 9) / 24) * 2 * Math.PI)).toFixed(1),
        humidity: Math.round(clamp(68 - 10 * Math.sin(((h - 9) / 24) * 2 * Math.PI) + gauss() * 6, 30, 98)),
        pressure: +(pressure + gauss() * 0.4).toFixed(1),
      })
    }
  }

  // Brots (relapses) i rellotge
  const relapseStarts = [Math.floor(days * 0.18), Math.floor(days * 0.62)].map((d) => addDays(start, d))
  const episodes: Episode[] = relapseStarts.map((s, i) => ({
    start: s,
    end: addDays(s, 9 + i * 4),
    type: 'brot',
    intensity: 4,
    note: i === 0 ? 'Neuritis òptica, ull esquerre' : 'Debilitat a la cama dreta',
  }))
  const inRelapse = (day: string) => episodes.some((e) => e.start <= day && (e.end ?? e.start) >= day)

  const wearable: WearableDay[] = []
  const checkins: Checkin[] = []
  for (let d = 0; d <= days; d++) {
    const day = addDays(start, d)
    const sleepMin = Math.round(clamp(420 + gauss() * 70, 240, 600))
    wearable.push({
      date: day,
      restingHr: Math.round(64 + gauss() * 3 + (inRelapse(day) ? 6 : 0)),
      hrv: Math.round(clamp(45 + gauss() * 10 - (inRelapse(day) ? 12 : 0), 15, 90)),
      steps: Math.round(clamp(6500 + gauss() * 2500 - (inRelapse(day) ? 3500 : 0), 300, 18000)),
      sleepMin,
    })
  }

  const sources = buildSources([], weather, wearable, episodes)
  const pw = populationWeights as { bias: number; mean: Record<FeatureKey, number>; std: Record<FeatureKey, number> }
  for (let d = 0; d <= days; d++) {
    const day = addDays(start, d)
    if (rnd() < 0.08 && day !== today) continue // dies sense registre, com a la vida real
    const wear = wearable[d]
    const base: Checkin = {
      date: day,
      sleepHours: +(wear.sleepMin / 60).toFixed(1),
      stress: Math.round(clamp(4 + gauss() * 2, 0, 10)),
      activity: Math.round(clamp(wear.steps / 1500, 0, 10)),
      fatigue: 0,
      mood: 0,
      symptoms: [],
    }
    sources.checkins.set(day, base)
    const f = featuresFor(day, sources)
    let logit = pw.bias
    for (const k of Object.keys(PERSON_WEIGHTS) as FeatureKey[]) {
      logit += PERSON_WEIGHTS[k] * ((f[k] - pw.mean[k]) / pw.std[k])
    }
    if (inRelapse(day)) logit += 2.5
    const bad = rnd() < 1 / (1 + Math.exp(-logit))
    base.fatigue = Math.round(bad ? clamp(8 + gauss() * 0.8, 7, 10) : clamp(3.5 + gauss() * 1.3, 0, 6))
    base.mood = Math.round(clamp(7 - base.fatigue * 0.5 + gauss(), 0, 10))
    base.symptoms = bad ? SYMPTOMS.filter(() => rnd() < 0.3).slice(0, 3) : []
    if (bad && !base.symptoms.length) base.symptoms = ['fatiga']
    checkins.push(base)
    if (bad && !inRelapse(day) && rnd() < 0.35) {
      episodes.push({
        start: `${day}T${String(9 + Math.floor(rnd() * 10)).padStart(2, '0')}:00`,
        type: base.symptoms[0],
        intensity: 2 + Math.floor(rnd() * 2),
      })
    }
  }

  // Cost ocult: despeses i ajuts
  const expenses: Expense[] = []
  for (let d = 0; d <= days; d++) {
    const day = addDays(start, d)
    const date = new Date(day)
    if (date.getUTCDate() === 3) expenses.push({ date: day, amount: 48.5, category: 'medicacio', note: 'Copagament medicació' })
    if (date.getUTCDay() === 2) expenses.push({ date: day, amount: 40, category: 'terapia', note: 'Fisioteràpia' })
    if (date.getUTCDay() === 4 && rnd() < 0.5) expenses.push({ date: day, amount: 22, category: 'transport', note: 'Taxi a l\'hospital' })
    if (inRelapse(day) && rnd() < 0.5) expenses.push({ date: day, amount: 60, category: 'cures', note: 'Hores de cuidadora' })
  }
  expenses.push({ date: addDays(start, 40), amount: 1250, category: 'adaptacions', note: 'Adaptació del bany' })
  expenses.push({ date: addDays(start, 95), amount: 340, category: 'adaptacions', note: 'Bastó i ortesi' })

  const aids: Aid[] = [
    { name: 'Reconeixement del grau de discapacitat', appliedAt: addDays(start, 10), resolvedAt: addDays(start, 150), amount: 0, status: 'concedit' },
    { name: "Ajut per a l'adaptació de l'habitatge", appliedAt: addDays(start, 45), amount: 900, status: 'pendent' },
    { name: 'Prestació per dependència', appliedAt: addDays(start, 70), amount: 2400, status: 'pendent' },
  ]

  await clearAll()
  await db.transaction('rw', db.tables, async () => {
    await db.weather.bulkPut(weather)
    await db.wearable.bulkPut(wearable)
    await db.checkins.bulkPut(checkins)
    await db.episodes.bulkAdd(episodes)
    await db.expenses.bulkAdd(expenses)
    await db.aids.bulkAdd(aids)
  })
  return { days, checkins: checkins.length, episodes: episodes.length }
}
