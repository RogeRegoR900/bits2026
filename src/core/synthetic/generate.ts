import { db, clearAll, type Aid, type Checkin, type DiaryEntry, type Episode, type Expense, type WeatherHour, type WearableDay } from '../db'
import { localDay } from '../diary/day'
import { halfHour } from '../diary/options'
import { addDays, buildSources, featuresFor } from '../predictor/features'
import type { FeatureKey } from '../predictor/types'
import { zOf } from '../predictor/scale'
import populationWeights from '../predictor/population-weights.json'
import { PROFILES, type DemoProfile } from './profiles'

/** Probabilitat real (sintètica) que després d'un episodi en vingui un altre el mateix dia. */
export const REPEAT_TRUTH = 0.5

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
/** Anotacions d'un dia passat, coherents amb el check-in (en desfer-ne el resum surten els mateixos valors). */
function diaryDay(c: Checkin, rnd: () => number): DiaryEntry[] {
  const { date } = c
  const at = (h: number) => `${date}T${String(h).padStart(2, '0')}:${String(Math.floor(rnd() * 60)).padStart(2, '0')}`
  const scale = (v: number) => clamp(Math.round(v), 1, 10) // el diari va de l'1 al 10
  const sleep = halfHour(c.sleepHours)
  const out: DiaryEntry[] = [{ date, at: at(7 + Math.floor(rnd() * 2)), kind: 'sleep', value: sleep, extra: sleep < 6 ? 'cansat' : sleep < 7.5 ? 'normal' : 'descansat' }]
  // Dos «Com estic» (fatiga i estrès alhora): al matí més suau, a la tarda el pic del dia.
  const state = (h: number, fatigue: number) => {
    const when = at(h)
    out.push({ date, at: when, kind: 'fatigue', value: scale(fatigue), extra: 'moment' }, { date, at: when, kind: 'stress', value: scale(c.stress), extra: 'moment' })
  }
  state(9 + Math.floor(rnd() * 3), c.fatigue - 1 - Math.floor(rnd() * 2))
  state(16 + Math.floor(rnd() * 5), c.fatigue)
  if (c.activity >= 1) {
    const value = c.activity >= 7 ? 3 : 2 // intensitat; la càrrega del resum és minuts × intensitat / 12
    const minutes = Math.max(5, Math.round((c.activity * 12) / (value === 3 ? 1.6 : 1) / 5) * 5)
    const extra = ['Caminar', 'Caminar', 'Estiraments', 'Bicicleta', 'Fisioteràpia'][Math.floor(rnd() * 5)]
    out.push({ date, at: at(12 + Math.floor(rnd() * 3)), kind: 'activity', value, minutes, extra })
  }
  return out
}

const HOURLY = 'temperature_2m,relative_humidity_2m,surface_pressure,weather_code'

async function openMeteo(url: string, params: Record<string, string>): Promise<WeatherHour[]> {
  const u = new URL(url)
  u.search = new URLSearchParams({ ...params, hourly: HOURLY, timezone: 'auto' }).toString()
  const res = await fetch(u)
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`)
  const j = await res.json()
  return j.hourly.time
    .map((t: string, i: number) => ({
      hour: t,
      temp: j.hourly.temperature_2m[i],
      humidity: j.hourly.relative_humidity_2m[i],
      pressure: j.hourly.surface_pressure[i],
      code: j.hourly.weather_code?.[i] ?? undefined,
    }))
    .filter((h: WeatherHour) => h.temp !== null && h.pressure !== null)
}

/** Meteo real de l'últim any (arxiu d'Open-Meteo) + els últims dies i la previsió. */
export async function realWeather(lat: number, lon: number, from: string, to: string): Promise<WeatherHour[]> {
  const coords = { latitude: String(lat), longitude: String(lon) }
  const [archive, recent] = await Promise.all([
    openMeteo('https://archive-api.open-meteo.com/v1/archive', { ...coords, start_date: from, end_date: addDays(to, -6) }),
    openMeteo('https://api.open-meteo.com/v1/forecast', { ...coords, past_days: '10', forecast_days: '15' }),
  ])
  const byHour = new Map(archive.map((h) => [h.hour, h]))
  for (const h of recent) byHour.set(h.hour, h)
  return [...byHour.values()].sort((a, b) => a.hour.localeCompare(b.hour))
}

/** Còpia de la meteo real d'un perfil demo (scripts/demo-weather.ts), des del dia `from`. */
async function savedWeather(id: string, from: string): Promise<WeatherHour[]> {
  const res = await fetch(`/demo-weather/${id}.json`)
  if (!res.ok) throw new Error(`demo-weather ${res.status}`)
  const j: { hour: string[]; temp: number[]; humidity: number[]; pressure: number[]; code: (number | null)[] } = await res.json()
  return j.hour.map((hour, i) => ({ hour, temp: j.temp[i], humidity: j.humidity[i], pressure: j.pressure[i], code: j.code[i] ?? undefined })).filter((h) => h.hour >= from)
}

/** Meteo inventada (si no hi ha connexió ni còpia): estacionalitat + onades de calor + fronts. */
function fakeWeather(start: string, days: number, lat: number, rnd: () => number, gauss: () => number): WeatherHour[] {
  const out: WeatherHour[] = []
  let pressure = 1015
  let anomaly = 0
  const base = 16.5 - (lat - 41.4) * 3
  for (let d = 0; d <= days + 15; d++) {
    const day = addDays(start, d)
    const doy = (Date.parse(day) - Date.parse(day.slice(0, 4) + '-01-01')) / 86_400_000
    const seasonal = base + 7.5 * Math.sin(((doy - 110) / 365) * 2 * Math.PI)
    anomaly = 0.8 * anomaly + gauss() * 1.6
    if (rnd() < 0.03) anomaly += 5
    pressure = clamp(pressure + gauss() * 3 - (pressure - 1015) * 0.15, 990, 1035)
    for (let h = 0; h < 24; h++) {
      out.push({
        hour: `${day}T${String(h).padStart(2, '0')}:00`,
        temp: +(seasonal + anomaly + 4 * Math.sin(((h - 9) / 24) * 2 * Math.PI)).toFixed(1),
        humidity: Math.round(clamp(68 - 10 * Math.sin(((h - 9) / 24) * 2 * Math.PI) + gauss() * 6, 30, 98)),
        pressure: +(pressure + gauss() * 0.4).toFixed(1),
      })
    }
  }
  return out
}

export interface DemoOptions {
  days?: number
  seed?: number
  /** Fes servir la meteo real de la ciutat (necessita connexió). */
  real?: boolean
  careRate?: number
  /** Proporció de dies sense registre (per defecte cap: l'any sencer). */
  gaps?: number
}

/** Genera tres anys de dades d'un perfil demo i el desa a la base de dades (substitueix el que hi hagi). */
export async function generateDemo(profile: DemoProfile = PROFILES[0], { days = 3 * 365, seed = 42, real = true, careRate = 15, gaps = 0 }: DemoOptions = {}) {
  const rnd = mulberry32(seed + profile.id.length * 101)
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd())
  const today = localDay()
  const start = addDays(today, -days)
  const { lat, lon } = profile.city

  let weather: WeatherHour[] = []
  let weatherSource: 'real' | 'simulada' = 'simulada'
  if (real) {
    try {
      weather = await realWeather(lat, lon, start, today)
      weatherSource = 'real'
    } catch {
      weather = []
    }
    // Sense Open-Meteo (p. ex. sense xarxa), la còpia desada de la meteo real d'aquest perfil.
    if (weather.length < days * 20) {
      weather = await savedWeather(profile.id, start).catch(() => [])
      if (weather.length >= days * 20) weatherSource = 'real'
    }
  }
  if (weather.length < days * 20) weather = fakeWeather(start, days, lat, rnd, gauss)

  // Brots: repartits per l'any
  const episodes: Episode[] = []
  // `relapses` és per any: repartits per tot l'historial, l'últim fa uns mesos.
  const nRel = Math.round((profile.relapses * days) / 365)
  for (let i = 0; i < nRel; i++) {
    const s = addDays(start, Math.floor(days * (0.08 + (i * 0.78) / Math.max(1, nRel - 1 || 1))))
    episodes.push({ start: s, end: addDays(s, 9 + (i % 2) * 4), type: 'brot', intensity: 4, note: i % 2 === 0 ? 'Neuritis òptica, ull esquerre' : 'Debilitat a la cama dreta' })
  }
  const inRelapse = (day: string) => episodes.some((e) => e.type === 'brot' && e.start <= day && (e.end ?? e.start) >= day)

  // Rellotge: son, passos i pols.
  const wearable: WearableDay[] = []
  // Un dia s'assembla a l'anterior: soroll amb memòria (mateixa variància que el soroll independent).
  const sticky = (rho: number) => {
    let x: number | undefined
    return () => (x = x === undefined ? gauss() : rho * x + Math.sqrt(1 - rho * rho) * gauss())
  }
  const [hrDay, stepsDay, sleepDay, stressDay] = [sticky(0.5), sticky(0.5), sticky(0.35), sticky(0.65)]
  for (let d = 0; d <= days; d++) {
    const day = addDays(start, d)
    wearable.push({
      date: day,
      restingHr: Math.round(64 + hrDay() * 3 + (inRelapse(day) ? 6 : 0)),
      hrv: Math.round(clamp(45 + gauss() * 10 - (inRelapse(day) ? 12 : 0), 15, 90)),
      steps: Math.round(clamp(6500 + stepsDay() * 2500 - (inRelapse(day) ? 3500 : 0), 150, 18000)),
      sleepMin: Math.round(clamp(420 + sleepDay() * 70, 240, 600)),
    })
  }

  // Guió del dia de la demo: la nit passada i el pols d'avui.
  const script = profile.today
  if (script) {
    const w = wearable.at(-1)!
    if (script.sleep !== undefined) w.sleepMin = Math.round(script.sleep * 60)
    if (script.hr !== undefined) w.restingHr = 64 + script.hr
  }
  const recentOf = (day: string) => {
    if (!script?.recent) return undefined
    const back = Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000)
    return back >= 1 && back <= script.recent.length ? script.recent[script.recent.length - back] : undefined
  }
  const nowH = new Date().getHours() + new Date().getMinutes() / 60

  const truth: Record<FeatureKey, number> = { ...(populationWeights.weights as Record<FeatureKey, number>), ...profile.truth }
  const sources = buildSources([], weather, wearable, episodes, profile.city)
  const pw = populationWeights as { mean: Record<FeatureKey, number>; std: Record<FeatureKey, number> }
  const checkins: Checkin[] = []
  // El diari té el seu propi atzar perquè no canviï les dades que aprèn el model.
  const diaryRnd = mulberry32(seed + 7919)
  const entries: DiaryEntry[] = []
  const badDays: string[] = []
  for (let d = 0; d <= days; d++) {
    const day = addDays(start, d)
    if (rnd() < gaps && day !== today) continue
    const wear = wearable[d]
    const base: Checkin = {
      date: day,
      sleepHours: +(wear.sleepMin / 60).toFixed(1),
      stress: Math.round(clamp(4 + stressDay() * 2, 0, 10)),
      activity: Math.round(clamp(wear.steps / 1500, 0, 10)),
      fatigue: 0,
      mood: 0,
      symptoms: [],
    }
    const forced = recentOf(day)
    if (forced) base.stress = forced.stress
    sources.checkins.set(day, base)
    if (day === today) {
      const said = script?.checks.filter((c) => c.h <= nowH).at(-1)
      checkins.push({ ...base, stress: script?.recent?.at(-1)?.stress ?? base.stress, fatigue: said?.fatigue ?? 4, mood: 6 })
      continue
    }
    const f = featuresFor(day, sources)
    let logit = profile.bias
    for (const k of Object.keys(truth) as FeatureKey[]) logit += truth[k] * zOf(pw, k, f[k])
    if (inRelapse(day)) logit += 2.5
    const bad = rnd() < 1 / (1 + Math.exp(-logit))
    base.fatigue = Math.round(bad ? clamp(8 + gauss() * 0.8, 7, 10) : clamp(3 + gauss() * 1.2, 1, 6))
    if (forced) base.fatigue = forced.fatigue
    base.mood = Math.round(clamp(7 - base.fatigue * 0.5 + gauss(), 0, 10))
    base.symptoms = bad ? profile.symptoms.filter(() => rnd() < 0.35).slice(0, 2) : []
    if (bad && !base.symptoms.length) base.symptoms = [profile.symptoms[0]]
    checkins.push(base)
    entries.push(...diaryDay(base, diaryRnd))
    if (bad) badDays.push(day)
    if (bad && !inRelapse(day) && rnd() < 0.4) {
      // Patró a aprendre: la meitat de les vegades, un altre episodi la mateixa tarda, 3-5 h després del primer.
      const again = rnd() < REPEAT_TRUTH
      const h = 9 + Math.floor(rnd() * (again ? 6 : 9))
      const dur = again ? 1 + Math.floor(rnd() * 2) : 2 + Math.floor(rnd() * 8)
      const intensity = 2 + Math.floor(rnd() * 2)
      const at = (x: number) => `${day}T${String(Math.min(23, x)).padStart(2, '0')}:00`
      episodes.push({ start: at(h), end: at(h + dur), type: base.symptoms[0], intensity })
      if (again) {
        const h2 = h + 3 + Math.floor(rnd() * 3)
        episodes.push({ start: at(h2), end: at(h2 + 2), type: base.symptoms.at(-1)!, intensity: 2 + Math.floor(rnd() * 2) })
      }
    }
  }

  // La fatiga va de l'1 al 10. Es corregeix al final perquè la sèrie sintètica no canviï.
  for (const c of checkins) c.fatigue = Math.max(1, c.fatigue)

  // Anotacions del diari d'avui (perquè el Diari no surti buit): el son del rellotge i, del guió, només el que ja ha passat.
  const stamp = (h: number) => `${today}T${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')}`
  const slept = halfHour(checkins.at(-1)!.sleepHours)
  entries.push({ date: today, at: `${today}T07:40`, kind: 'sleep', value: slept, extra: slept < 6 ? 'cansat' : slept < 7.5 ? 'normal' : 'descansat' })
  if (script) {
    const stress = clamp(checkins.at(-1)!.stress, 1, 10)
    for (const c of script.checks.filter((c) => c.h <= nowH))
      entries.push({ date: today, at: stamp(c.h), kind: 'fatigue', value: c.fatigue, extra: 'moment' }, { date: today, at: stamp(c.h), kind: 'stress', value: stress, extra: 'moment' })
    for (const e of (script.episodes ?? []).filter((e) => e.h <= nowH)) episodes.push({ start: stamp(e.h), end: stamp(Math.min(23.9, e.h + e.dur)), type: e.type, intensity: e.intensity })
    for (const a of script.activities.filter((a) => a.h <= nowH)) entries.push({ date: today, at: stamp(a.h), kind: 'activity', value: 2, minutes: a.minutes, extra: a.what })
  } else {
    if (nowH >= 11) entries.push({ date: today, at: `${today}T11:20`, kind: 'fatigue', value: 3, extra: 'moment' })
    if (nowH >= 13) entries.push({ date: today, at: `${today}T13:00`, kind: 'activity', value: 2, minutes: 30, extra: 'Caminar' })
  }

  // Cost ocult
  const expenses: Expense[] = []
  for (const r of profile.recurring) expenses.push({ date: addDays(today, -r.startDaysAgo), amount: r.amount, category: r.category, every: r.every, note: r.note })
  for (const o of profile.once) expenses.push({ date: addDays(today, -o.daysAgo), amount: o.amount, category: o.category, note: o.note })
  for (const day of badDays) {
    if (rnd() < 0.6) expenses.push({ date: day, amount: profile.careHoursBadDay * careRate, category: 'cures', note: 'Cura familiar' })
    if (rnd() < 0.15) expenses.push({ date: day, amount: 4 * 16, hours: 4, category: 'feina', note: 'Hores de feina perdudes' })
  }
  const aids: Aid[] = profile.aids.map(({ appliedDaysAgo, resolvedDaysAgo, payInDays, ...a }) => ({
    ...a,
    appliedAt: appliedDaysAgo !== undefined ? addDays(today, -appliedDaysAgo) : undefined,
    resolvedAt: resolvedDaysAgo !== undefined ? addDays(today, -resolvedDaysAgo) : undefined,
    payAt: payInDays !== undefined ? addDays(today, payInDays) : resolvedDaysAgo !== undefined ? addDays(today, -resolvedDaysAgo + 30) : undefined,
  }))

  await clearAll()
  await db.transaction('rw', db.tables, async () => {
    await db.weather.bulkPut(weather)
    await db.wearable.bulkPut(wearable)
    await db.checkins.bulkPut(checkins)
    await db.episodes.bulkAdd(episodes)
    await db.entries.bulkAdd(entries)
    await db.expenses.bulkAdd(expenses)
    await db.aids.bulkAdd(aids)
    await db.workPay.put({ id: 'me', rate: 16, unit: 'hour', dayHours: 8 })
  })
  return { profile: profile.id, days, checkins: checkins.length, episodes: episodes.length, weather: weatherSource }
}

/** Compatibilitat: el pacient demo de sempre (Marta) amb meteo simulada. */
export const generateDemoPatient = (o: DemoOptions = {}) => generateDemo(PROFILES[0], { real: false, ...o })
