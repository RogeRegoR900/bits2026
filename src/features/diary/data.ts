import { useLiveQuery } from 'dexie-react-hooks'
import { expand } from '../../core/costs/hiddenCost'
import { db, type Aid, type Checkin, type Episode, type Expense } from '../../core/db'
import { localDay } from '../../core/diary/day'
import { episodesOnDay } from '../../core/diary/summary'
import { addDays, buildSources, createModel, featuresFor, inRelapse, isBadDay, labeledHistory } from '../../core/predictor'
import { usePrefs } from '../../core/prefs/prefs'

/** Com va anar un dia: verd, groc o vermell. `none` = no hi ha res anotat. */
export type DayTone = 'good' | 'warn' | 'bad' | 'none'

/** Mateix criteri que l'etiqueta del model: mal dia = fatiga ≥ 7 o episodi d'intensitat ≥ 3. */
export function dayTone(c: Checkin | undefined, eps: Episode[]): DayTone {
  if (eps.some((e) => e.intensity >= 3)) return 'bad'
  if (c) {
    if (isBadDay(c, eps)) return 'bad'
    if (c.fatigue >= 5 || eps.length) return 'warn'
    return 'good'
  }
  return eps.length ? 'warn' : 'none'
}

export interface MonthDay {
  date: string
  tone: DayTone
  episode: boolean
}

export const monthKey = (date: string) => date.slice(0, 7)
const monthEnd = (month: string) => addDays(`${addMonths(month, 1)}-01`, -1)
export function addMonths(month: string, n: number) {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + n, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

/** Dies del mes amb el seu color i si hi va haver algun episodi, i el que s'ha gastat aquell mes. */
export function useMonth(month: string) {
  return useLiveQuery(async () => {
    const from = `${month}-01`
    const to = monthEnd(month)
    const [checkins, episodes, expenses] = await Promise.all([
      db.checkins.where('date').between(from, to, true, true).toArray(),
      db.episodes.toArray(),
      db.expenses.toArray(),
    ])
    const byDate = new Map(checkins.map((c) => [c.date, c]))
    const today = localDay()
    const days: MonthDay[] = []
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const eps = d <= today ? episodesOnDay(d, episodes, today) : []
      days.push({ date: d, tone: d <= today ? dayTone(byDate.get(d), eps) : 'none', episode: eps.length > 0 })
    }
    const spent = expand(expenses, today < to ? today : to)
      .filter((o) => o.date >= from)
      .reduce((s, o) => s + o.amount, 0)
    return { days, spent }
  }, [month])
}

/** Finestra de comprovació de l'encert: últims 60 dies. */
const WINDOW = 60

/**
 * Encert de la previsió, sense fer trampa: el model s'entrena només amb els dies
 * d'abans de la finestra i després es compara el que hauria previst (risc ≥ 0,5)
 * amb el que va passar de veritat (mal dia o no) a cada dia de la finestra.
 */
export function useForecastCheck() {
  const { location, sensitivity } = usePrefs()
  return useLiveQuery(async () => {
    const [checkins, weather, wearable, episodes] = await Promise.all([db.checkins.toArray(), db.weather.toArray(), db.wearable.toArray(), db.episodes.toArray()])
    const today = localDay()
    const cutoff = addDays(today, -WINDOW)
    const all = buildSources(checkins, weather, wearable, episodes, location)
    const model = createModel(sensitivity)
    model.train(labeledHistory(buildSources(checkins.filter((c) => c.date < cutoff), weather, wearable, episodes, location)))
    const days = new Map<string, { risk: number; bad: boolean; hit: boolean }>()
    for (const c of checkins) {
      if (c.date < cutoff || c.date >= today || inRelapse(c.date, episodes)) continue
      const risk = model.predict(featuresFor(c.date, all)).risk
      const bad = isBadDay(c, episodes)
      days.set(c.date, { risk, bad, hit: risk >= 0.5 === bad })
    }
    const hits = [...days.values()].filter((d) => d.hit).length
    return { days, accuracy: days.size >= 7 ? Math.round((hits / days.size) * 100) : undefined }
  }, [location.lat, location.lon, sensitivity])
}

/** Despesa coberta per un ajut que encara no s'havia resolt aquell dia (el cost que avances). */
export const pendingAid = (date: string, category: Expense['category'], aids: Aid[]) =>
  aids.some(
    (a) =>
      a.appliedAt &&
      a.appliedAt <= date &&
      a.covers.includes(category) &&
      (a.status === 'pendent' || (a.resolvedAt && a.resolvedAt > date)) &&
      a.status !== 'denegat',
  )
