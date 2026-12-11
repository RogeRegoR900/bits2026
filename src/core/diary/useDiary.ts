import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { streak } from '../gamification'
import { addDays } from '../predictor/features'
import { localDay } from './day'
import { compareRecent, episodesOnDay, summarize } from './summary'

/** Dies amb qualsevol anotació (diari, símptomes o registres antics). */
export async function loggedDays() {
  const [entryDays, checkinDays, episodes] = await Promise.all([
    db.entries.orderBy('date').uniqueKeys(),
    db.checkins.toCollection().primaryKeys(),
    db.episodes.toArray(),
  ])
  return new Set<string>([...(entryDays as string[]), ...checkinDays, ...episodes.map((e) => e.start.slice(0, 10))])
}

export function useStreak() {
  return useLiveQuery(async () => {
    const days = await loggedDays()
    const today = localDay()
    return { count: streak(days, today), loggedToday: days.has(today), best: bestStreak(days) }
  })
}

function bestStreak(days: Set<string>) {
  let best = 0
  for (const d of days) {
    if (days.has(addDays(d, -1))) continue // només comptem des de l'inici de cada tira
    let n = 0
    for (let x = d; days.has(x); x = addDays(x, 1)) n++
    best = Math.max(best, n)
  }
  return best
}

export function useDiary(date: string) {
  return useLiveQuery(async () => {
    const [entries, episodes] = await Promise.all([db.entries.where('date').equals(date).toArray(), db.episodes.toArray()])
    const summary = summarize(date, entries, episodes)
    return {
      entries: entries.sort((a, b) => a.at.localeCompare(b.at)),
      episodes: episodesOnDay(date, episodes).sort((a, b) => a.start.localeCompare(b.start)),
      summary,
      comparison: await compareRecent(summary),
    }
  }, [date])
}
