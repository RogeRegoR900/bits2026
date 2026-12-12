import type { Checkin, Episode, WeatherHour, WearableDay } from '../db'
import { sunTimes } from '../sun'
import type { DayFeatures, LabeledDay } from './types'

export const isoDay = (d: Date) => d.toISOString().slice(0, 10)
export const addDays = (day: string, n: number) => {
  const d = new Date(day + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return isoDay(d)
}

export interface DailyWeather {
  date: string
  tempMax: number
  tempMin: number
  tempMean: number
  humidity: number
  pressure: number
}

export function dailyWeather(hours: WeatherHour[]): Map<string, DailyWeather> {
  const byDay = new Map<string, WeatherHour[]>()
  for (const h of hours) {
    const d = h.hour.slice(0, 10)
    if (!byDay.has(d)) byDay.set(d, [])
    byDay.get(d)!.push(h)
  }
  const out = new Map<string, DailyWeather>()
  for (const [date, hs] of byDay) {
    const avg = (f: (h: WeatherHour) => number) => hs.reduce((s, h) => s + f(h), 0) / hs.length
    out.set(date, {
      date,
      tempMax: Math.max(...hs.map((h) => h.temp)),
      tempMin: Math.min(...hs.map((h) => h.temp)),
      tempMean: avg((h) => h.temp),
      humidity: avg((h) => h.humidity),
      pressure: avg((h) => h.pressure),
    })
  }
  return out
}

export const isBadDay = (c: Checkin, episodes: Episode[]) =>
  c.fatigue >= 7 || episodes.some((e) => e.start.slice(0, 10) <= c.date && (e.end ?? e.start).slice(0, 10) >= c.date && e.intensity >= 3)

export interface Sources {
  checkins: Map<string, Checkin>
  weather: Map<string, DailyWeather>
  wearable: Map<string, WearableDay>
  episodes: Episode[]
  baselineHr: number
  lat: number
  lon: number
  /** Dies amb febre o infecció anotada (diari, `kind: 'fever'`). */
  fevers: Set<string>
}

export function buildSources(
  checkins: Checkin[],
  weatherHours: WeatherHour[],
  wearable: WearableDay[],
  episodes: Episode[],
  where: { lat: number; lon: number } = { lat: 41.39, lon: 2.17 },
  fevers: string[] = [],
): Sources {
  const hrs = wearable.map((w) => w.restingHr).sort((a, b) => a - b)
  return {
    checkins: new Map(checkins.map((c) => [c.date, c])),
    weather: dailyWeather(weatherHours),
    wearable: new Map(wearable.map((w) => [w.date, w])),
    episodes,
    baselineHr: hrs.length ? hrs[Math.floor(hrs.length / 2)] : 65,
    lat: where.lat,
    lon: where.lon,
    fevers: new Set(fevers),
  }
}

/**
 * Variables per al dia `day`: meteo d'aquell dia (o previsió) i estat personal
 * de l'últim registre disponible fins al dia anterior.
 */
export function featuresFor(day: string, s: Sources): DayFeatures {
  const w = s.weather.get(day)
  const wPrev = s.weather.get(addDays(day, -1))
  // Estat personal sense mirar el mateix dia: el registre del dia es completa al vespre, i les
  // variables de l'estrès i l'activitat del dia són el resultat que volem predir (fuita). Només
  // el son és de la nit anterior, així que és l'únic del mateix dia.
  const sleep = s.checkins.get(day)?.sleepHours
  let last: Checkin | undefined
  const fat: number[] = []
  for (let i = 1; i <= 7; i++) {
    const c = s.checkins.get(addDays(day, -i))
    if (!c) continue
    last ??= c
    if (fat.length < 3) fat.push(c.fatigue)
  }
  const relapses = s.episodes
    .filter((e) => e.type === 'brot' && e.start.slice(0, 10) < day)
    .map((e) => e.start.slice(0, 10))
    .sort()
  const lastRelapse = relapses.at(-1)
  const daysSince = lastRelapse
    ? Math.round((Date.parse(day) - Date.parse(lastRelapse)) / 86_400_000)
    : 365
  const wear = s.wearable.get(day) ?? s.wearable.get(addDays(day, -1))
  // Primers freds: quant més fred fa avui que la mitjana de les dues setmanes anteriors.
  const prev: number[] = []
  for (let i = 1; i <= 14; i++) {
    const p = s.weather.get(addDays(day, -i))
    if (p) prev.push(p.tempMean)
  }
  const prevMean = prev.length >= 5 ? prev.reduce((a, b) => a + b, 0) / prev.length : undefined
  const sun = sunTimes(day, s.lat, s.lon)
  return {
    tempMax: w?.tempMax ?? 20,
    coldMin: w ? Math.max(0, 12 - w.tempMin) : 2,
    firstCold: w && prevMean !== undefined ? Math.max(0, prevMean - w.tempMean) : 0.8,
    daylight: sun.sunset - sun.sunrise,
    tempDelta24h: w && wPrev ? Math.abs(w.tempMean - wPrev.tempMean) : 2,
    humidity: w?.humidity ?? 65,
    pressureDrop24h: w && wPrev ? Math.max(0, wPrev.pressure - w.pressure) : 0,
    sleepHours: sleep ?? 7,
    stress: last?.stress ?? 4,
    activity: last?.activity ?? 4,
    fatigue3d: fat.length ? fat.reduce((a, b) => a + b, 0) / fat.length : 4.5,
    daysSinceRelapse: Math.min(daysSince, 365),
    restingHrDelta: wear ? wear.restingHr - s.baselineHr : 0,
    // La febre d'ahir encara compta: el cos tarda a refredar-se.
    fever: s.fevers.has(day) || s.fevers.has(addDays(day, -1)) ? 1 : 0,
  }
}

export const inRelapse = (day: string, episodes: Episode[]) =>
  episodes.some((e) => e.type === 'brot' && e.start.slice(0, 10) <= day && (e.end ?? e.start).slice(0, 10) >= day)

/**
 * Els dies dins d'un brot no s'usen per entrenar: el brot no depèn d'aquests factors i n'emmascararia l'efecte.
 * Tampoc els de febre: és una regla fixa, i així el seu pes no es mou dels pesos poblacionals.
 */
export function labeledHistory(s: Sources): LabeledDay[] {
  return [...s.checkins.values()]
    .filter((c) => !inRelapse(c.date, s.episodes))
    .map((c) => ({ features: featuresFor(c.date, s), badDay: isBadDay(c, s.episodes), date: c.date }))
    .filter((d) => !d.features.fever)
}
