import { factorByKey, type FactorKey } from '../../core/catalog'
import { hiddenCost } from '../../core/costs/hiddenCost'
import { db, type Checkin, type Episode, type WearableDay, type WeatherHour } from '../../core/db'
import { localDay, localStamp } from '../../core/diary/day'
import { addDays, buildSources, createModel, FEATURES, featuresFor, forecastFeatures, inRelapse, isBadDay, labeledHistory, learnHabits, priorFor, type FeatureKey } from '../../core/predictor'
import type { Prefs } from '../../core/prefs/prefs'
import { episodesOnDay } from '../../core/diary/summary'
import { dayTone } from '../diary/data'

/**
 * Dades de l'informe per al metge. El model s'obté només per core/predictor/index.ts.
 * Població = pesos de la literatura (sense ajust de sensibilitat); pacient = pesos personalitzats.
 */

export const PAST_WEEKS = 26
export const NEXT_WEEKS = 12

export const FEATURE_FACTOR: Record<FeatureKey, FactorKey> = {
  tempMax: 'heat',
  coldMin: 'cold',
  firstCold: 'firstCold',
  tempDelta24h: 'tempChange',
  daylight: 'daylight',
  humidity: 'humidity',
  pressureDrop24h: 'pressure',
  sleepHours: 'sleep',
  stress: 'stress',
  activity: 'activity',
  fatigue3d: 'accumulatedFatigue',
  daysSinceRelapse: 'recentRelapse',
  restingHrDelta: 'heartRate',
  fever: 'fever',
}
export const featureLabel = (k: FeatureKey) => factorByKey[FEATURE_FACTOR[k]].label

/** L'etiqueta d'aquests factors anomena el valor baix (poca llum, brot fa pocs dies). */
const LOW_POLE: FeatureKey[] = ['daylight', 'daysSinceRelapse']
/** Pes tal com s'ha de llegir al costat de l'etiqueta del factor: positiu = pesa. */
export const shownWeight = (k: FeatureKey, w: number) => (LOW_POLE.includes(k) ? -w : w)
/** Cap on juga en contra cada factor. Si les dades surten al revés que el nom, no es mostra com a desencadenant. */
const agrees = (k: FeatureKey, dir: number) => k === 'activity' || dir === (k === 'sleepHours' || LOW_POLE.includes(k) ? -1 : 1)

const hoursBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 3_600_000

export interface WeekBar {
  start: string
  /** Mals dies observats (passat) o esperats (futur). */
  value: number
  /** Dies amb registre (passat). */
  logged: number
  future: boolean
  /** Futur: amb previsió meteo real (true) o amb el clima de l'any passat. */
  forecast?: boolean
  relapse?: boolean
}

export interface MonthRow {
  month: string
  logged: number
  fatigue: number | null
  sleep: number | null
  bad: number
  episodes: number
  relapses: number
}

export interface Trigger {
  key: FeatureKey
  rate: number
  base: number
  n: number
  /** El factor juga en contra quan val `limit` o més (dir 1) o `limit` o menys (dir -1). */
  limit: number
  dir: 1 | -1
}

/** Finestra de comprovació de l'encert (dies). */
const CHECK_DAYS = 60

/**
 * Encert de la previsió, sense fer trampa: el model s'entrena només amb els dies d'abans de la
 * finestra i es compara el que hauria previst (risc ≥ 0,5) amb el que va passar cada dia.
 */
function forecastAccuracy(checkins: Checkin[], weather: WeatherHour[], wearable: WearableDay[], episodes: Episode[], { location, sensitivity }: Prefs, today: string) {
  const cutoff = addDays(today, -CHECK_DAYS)
  const all = buildSources(checkins, weather, wearable, episodes, location)
  const model = createModel(sensitivity)
  model.train(labeledHistory(buildSources(checkins.filter((c) => c.date < cutoff), weather, wearable, episodes, location)))
  const days = checkins.filter((c) => c.date >= cutoff && c.date < today && !inRelapse(c.date, episodes))
  const hits = days.filter((c) => model.predict(featuresFor(c.date, all)).risk >= 0.5 === isBadDay(c, episodes)).length
  return days.length >= 7 ? Math.round((hits / days.length) * 100) : undefined
}

export interface ReportRange {
  from: string
  to: string
}

/**
 * Sense `range`, els últims 6 mesos (les targetes). Amb `range` (el document per al metge),
 * NOMÉS entren les dades d'aquells dies: registres, episodis, pesos del model, despeses i ajuts.
 */
export async function loadReport(prefs: Prefs, range?: ReportRange) {
  const now = localDay()
  /** Últim dia del període. La previsió només hi surt si el període arriba fins avui. */
  const today = range?.to ?? now
  const current = today >= now
  const since = range?.from ?? addDays(today, -PAST_WEEKS * 7)
  const within = (d: string) => !range || (d >= since && d <= today)
  const [checkins, weather, wearable, episodes, expenses, aids] = await Promise.all([
    db.checkins.toArray(),
    db.weather.toArray(),
    db.wearable.toArray(),
    db.episodes.toArray(),
    db.expenses.toArray(),
    db.aids.toArray(),
  ])

  // Model personal i població.
  const seen = range ? episodes.filter((e) => e.start.slice(0, 10) <= today && (e.ongoing ? now : (e.end ?? e.start).slice(0, 10)) >= since) : episodes
  const sources = buildSources(checkins, weather, wearable, seen, prefs.location)
  const model = createModel(prefs.sensitivity)
  const history = labeledHistory(sources).filter((h) => within(h.date!))
  model.train(history)
  const personal = model.getWeights()
  const population = priorFor(['none'])

  // Període.
  const inPeriod = checkins.filter((c) => c.date >= since && c.date <= today)
  const eps = episodes
    .filter((e) => e.start.slice(0, 10) <= today && (range ? (e.ongoing ? now : (e.end ?? e.start).slice(0, 10)) : e.start.slice(0, 10)) >= since)
    .sort((a, b) => a.start.localeCompare(b.start))
  const relapses = eps.filter((e) => e.type === 'brot')
  const long = eps.filter((e) => e.type !== 'brot' && episodeHours(e) > 24)
  // «Dia bo» vol dir el mateix que al Diari: ni fatiga de 5 o més ni cap episodi.
  const goodDays = inPeriod.filter((c) => dayTone(c, episodesOnDay(c.date, episodes, today)) === 'good').length
  const badDays = inPeriod.filter((c) => isBadDay(c, episodes)).length

  // L'encert només surt a les targetes: el document d'un període no el porta.
  const accuracy = range ? undefined : forecastAccuracy(checkins, weather, wearable, episodes, prefs, today)

  // Setmanes passades (dilluns a diumenge).
  const d0 = new Date(today + 'T12:00')
  const monday = addDays(today, -((d0.getDay() + 6) % 7))
  const relapseOn = (a: string, b: string) => relapses.some((e) => e.start.slice(0, 10) <= b && (e.end ?? e.start).slice(0, 10) >= a)
  const sinceDay = new Date(since + 'T12:00').getDay()
  const firstMonday = range ? addDays(since, -((sinceDay + 6) % 7)) : addDays(monday, -(PAST_WEEKS - 1) * 7)
  const weekCount = Math.round((Date.parse(monday) - Date.parse(firstMonday)) / (7 * 86_400_000)) + 1
  const past: WeekBar[] = Array.from({ length: weekCount }, (_, i) => {
    const start = addDays(firstMonday, i * 7)
    const end = addDays(start, 6)
    const cs = checkins.filter((c) => c.date >= start && c.date <= end && c.date <= today && within(c.date))
    return {
      start,
      value: cs.filter((c) => isBadDay(c, episodes)).length,
      logged: cs.length,
      future: false,
      relapse: relapseOn(start, end),
    }
  })

  // Setmanes que vénen: previsió meteo on n'hi ha; després, el clima del mateix dia de l'any passat.
  const byDay = new Map<string, WeatherHour[]>()
  for (const h of weather) {
    const d = h.hour.slice(0, 10)
    if (!byDay.has(d)) byDay.set(d, [])
    byDay.get(d)!.push(h)
  }
  const extra: WeatherHour[] = []
  const realUntil = [...byDay.keys()].sort().at(-1) ?? today
  for (let i = 0; i < NEXT_WEEKS * 7 + 7; i++) {
    const d = addDays(today, i)
    if (byDay.has(d)) continue
    for (const h of byDay.get(addDays(d, -364)) ?? []) extra.push({ ...h, hour: d + h.hour.slice(10) })
  }
  const futureSources = buildSources(checkins, [...weather, ...extra], wearable, seen, prefs.location)
  // Com més lluny, menys se sap (son, estrès, temps): el risc és la mitjana sobre aquesta incertesa.
  const habits = learnHabits(futureSources, today)
  const predictAhead = (d: string) => {
    const f = forecastFeatures(d, today, futureSources, habits)
    return model.predict(f.mean, '48h', f.sd).risk
  }
  const next: WeekBar[] = Array.from({ length: current ? NEXT_WEEKS : 0 }, (_, i) => {
    const start = addDays(monday, (i + 1) * 7)
    let value = 0
    for (let k = 0; k < 7; k++) value += predictAhead(addDays(start, k))
    return {
      start,
      value,
      logged: 0,
      future: true,
      forecast: addDays(start, 6) <= realUntil,
    }
  })
  // La setmana en curs: el que ja ha passat + el que es preveu.
  const cur = past.at(-1)!
  for (let d = addDays(today, 1); current && d <= addDays(monday, 6); d = addDays(d, 1)) cur.value += predictAhead(d)

  // Mesos.
  const months = new Map<string, MonthRow>()
  for (let d = since; d <= today; d = addDays(d, 1)) {
    const m = d.slice(0, 7)
    if (!months.has(m))
      months.set(m, {
        month: m,
        logged: 0,
        fatigue: 0,
        sleep: 0,
        bad: 0,
        episodes: 0,
        relapses: 0,
      })
  }
  for (const c of inPeriod) {
    const r = months.get(c.date.slice(0, 7))!
    r.logged++
    r.fatigue! += c.fatigue
    r.sleep! += c.sleepHours
    if (isBadDay(c, episodes)) r.bad++
  }
  for (const e of eps) {
    const r = months.get(e.start.slice(0, 7))
    if (!r) continue
    if (e.type === 'brot') r.relapses++
    else r.episodes++
  }
  const monthRows = [...months.values()].map((r) => ({
    ...r,
    fatigue: r.logged ? r.fatigue! / r.logged : null,
    sleep: r.logged ? r.sleep! / r.logged : null,
  }))

  // Desencadenants: taxa de mals dies quan el factor està al quartil desfavorable (segons el pes personal).
  const base = history.length ? history.filter((h) => h.badDay).length / history.length : 0
  const triggers: Trigger[] = FEATURES.map((k) => {
    const sign = Math.sign(personal.weights[k]) || 1
    const vals = history.map((h) => h.features[k] * sign).sort((a, b) => a - b)
    const q = vals[Math.floor(vals.length * 0.75)]
    const group = history.filter((h) => h.features[k] * sign >= q)
    // Una variable gairebé constant no separa res.
    if (!history.length || group.length > history.length * 0.4 || group.length < 8) return { key: k, rate: 0, base, n: 0, limit: 0, dir: 1 as const }
    return {
      key: k,
      rate: group.filter((h) => h.badDay).length / group.length,
      base,
      n: group.length,
      limit: q * sign,
      dir: sign as 1 | -1,
    }
  })
    .filter((t) => t.n > 0 && t.rate >= t.base * 1.15 && agrees(t.key, t.dir))
    .sort((a, b) => b.rate / Math.max(0.01, b.base) - a.rate / Math.max(0.01, a.base))
    .slice(0, 4)

  // Dies durs contra la resta: mitjanes del que la persona ha apuntat (i la màxima d'aquell dia).
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
  const hardDays = inPeriod.filter((c) => isBadDay(c, episodes))
  const otherDays = inPeriod.filter((c) => !isBadDay(c, episodes))
  const compare = (value: (c: (typeof inPeriod)[number]) => number) => ({ hard: avg(hardDays.map(value)), other: avg(otherDays.map(value)) })
  const contrast = {
    sleep: compare((c) => c.sleepHours),
    fatigue: compare((c) => c.fatigue),
    stress: compare((c) => c.stress),
    activity: compare((c) => c.activity),
    tempMax: compare((c) => featuresFor(c.date, sources).tempMax),
  }

  // Ajuts: només els que s'esperaven o es van demanar dins del període, amb l'estat que tenien a l'últim dia.
  const periodAids = !range
    ? aids
    : aids
        .filter((a) => a.appliedAt && a.appliedAt <= today && (a.resolvedAt ?? today) >= since)
        .map((a) => (a.resolvedAt && a.resolvedAt > today ? { ...a, resolvedAt: undefined, payAt: undefined, status: 'pendent' as const } : a))

  return {
    contrast,
    firstExpense: range ? since : expenses.map((e) => e.date).sort()[0],
    generated: now,
    range,
    today,
    since,
    logged: inPeriod.length,
    periodDays: Math.round((Date.parse(today) - Date.parse(since)) / 86_400_000) + 1,
    badDays,
    goodDays,
    accuracy,
    episodes: eps,
    relapses,
    long,
    weeks: [...past, ...next],
    months: monthRows,
    personal,
    population,
    triggers,
    cost: range ? hiddenCost(expenses, periodAids, today, since) : hiddenCost(expenses, aids),
  }
}

export type ReportData = Awaited<ReturnType<typeof loadReport>>
export const episodeHours = (e: Episode) => hoursBetween(e.start, e.end ?? (e.ongoing ? localStamp() : e.start))
