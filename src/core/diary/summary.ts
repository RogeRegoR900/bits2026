import { db, type Checkin, type DiaryEntry, type Episode } from '../db'
import { addDays } from '../predictor/features'
import { localDay } from './day'

const LOAD: Record<number, number> = { 1: 0.5, 2: 1, 3: 1.6, 4: 2.2 }
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

export interface DaySummary {
  date: string
  sleep?: { hours: number; quality?: string }
  activity: { minutes: number; load: number; sessions: number; overexertion: boolean }
  stress?: { value: number; peak: number }
  fatigue?: { peak: number; average: number }
  symptoms: string[]
  relapse: boolean
}

export function episodesOnDay(date: string, episodes: Episode[], today = localDay()) {
  return episodes.filter((e) => {
    const end = e.end ?? (e.ongoing ? today : e.start)
    return e.start.slice(0, 10) <= date && end.slice(0, 10) >= date
  })
}

const byTime = (a: DiaryEntry, b: DiaryEntry) => a.at.localeCompare(b.at)

export function summarize(date: string, all: DiaryEntry[], episodes: Episode[], today = localDay()): DaySummary {
  const entries = all.filter((e) => e.date === date).sort(byTime)
  const of = (k: DiaryEntry['kind']) => entries.filter((e) => e.kind === k)

  const sleep = of('sleep').at(-1)
  const acts = of('activity')
  const minutes = acts.reduce((s, a) => s + (a.minutes ?? 0), 0)
  const load = clamp(acts.reduce((s, a) => s + (a.minutes ?? 0) * (LOAD[a.value] ?? 1), 0) / 12, 0, 10)

  const stresses = of('stress')
  const stressDay = stresses.filter((s) => s.extra === 'dia').at(-1)
  const fatigues = of('fatigue')

  const eps = episodesOnDay(date, episodes, today)
  return {
    date,
    sleep: sleep && { hours: sleep.value, quality: sleep.extra },
    activity: { minutes, load, sessions: acts.length, overexertion: acts.some((a) => a.value === 4) },
    stress: stresses.length
      ? { value: stressDay ? stressDay.value : mean(stresses.map((s) => s.value)), peak: Math.max(...stresses.map((s) => s.value)) }
      : undefined,
    fatigue: fatigues.length ? { peak: Math.max(...fatigues.map((f) => f.value)), average: mean(fatigues.map((f) => f.value)) } : undefined,
    symptoms: [...new Set(eps.filter((e) => e.type !== 'brot').map((e) => e.type))],
    relapse: eps.some((e) => e.type === 'brot'),
  }
}

/**
 * Checkin diari per al predictor. Només es crea si hi ha fatiga anotada (és l'etiqueta de "mal dia").
 * Els camps no anotats agafen els mateixos valors neutres que ja usa el predictor (son 7 h, estrès 4).
 */
export function toCheckin(s: DaySummary): Checkin | null {
  if (!s.fatigue) return null
  return {
    date: s.date,
    fatigue: s.fatigue.peak,
    sleepHours: s.sleep?.hours ?? 7,
    stress: Math.round(s.stress?.value ?? 4),
    activity: Math.round(s.activity.load),
    symptoms: s.symptoms.map((x) => x.toLowerCase()),
    derived: true,
  }
}

export async function syncCheckin(date: string) {
  const [entries, episodes, existing] = await Promise.all([
    db.entries.where('date').equals(date).toArray(),
    db.episodes.toArray(),
    db.checkins.get(date),
  ])
  const c = toCheckin(summarize(date, entries, episodes))
  if (c) await db.checkins.put(c)
  else if (existing?.derived) await db.checkins.delete(date)
}

export async function syncRange(from: string, to: string) {
  for (let d = from; d <= to; d = addDays(d, 1)) await syncCheckin(d)
}

export interface Comparison {
  key: 'fatigue' | 'sleepHours' | 'stress' | 'activity'
  label: string
  value: number
  average: number
  trend: 'up' | 'down' | 'same'
  text: string
}

const COMPARE = [
  { key: 'fatigue', label: 'Fatiga', threshold: 1, up: 'Més fatiga que els teus últims dies', down: 'Menys fatiga que els teus últims dies', same: 'Fatiga com els últims dies' },
  { key: 'sleepHours', label: 'Son', threshold: 0.75, up: 'Has dormit més que els teus últims dies', down: 'Has dormit menys que els teus últims dies', same: 'Has dormit com els últims dies' },
  { key: 'stress', label: 'Estrès o ànim', threshold: 1, up: 'Més estrès o ànim més baix que els teus últims dies', down: 'Més calma que els teus últims dies', same: 'Estat com els últims dies' },
  { key: 'activity', label: 'Activitat', threshold: 1, up: "Més activitat que els teus últims dies", down: 'Menys activitat que els teus últims dies', same: 'Activitat com els últims dies' },
] as const

/** Només es comparen els camps que la persona ha anotat avui: no s'inventa res amb valors per defecte. */
export async function compareRecent(s: DaySummary): Promise<Comparison[]> {
  const logged = {
    fatigue: s.fatigue?.peak,
    sleepHours: s.sleep?.hours,
    stress: s.stress?.value,
    activity: s.activity.sessions ? s.activity.load : undefined,
  }
  const prev = await db.checkins.where('date').between(addDays(s.date, -5), s.date, true, false).toArray()
  if (!prev.length) return []
  return COMPARE.flatMap((c) => {
    const value = logged[c.key]
    if (value === undefined) return []
    const average = mean(prev.map((p) => p[c.key]))
    const diff = value - average
    const trend = diff >= c.threshold ? 'up' : diff <= -c.threshold ? 'down' : 'same'
    return [{ key: c.key, label: c.label, value, average, trend, text: c[trend] } as Comparison]
  })
}
