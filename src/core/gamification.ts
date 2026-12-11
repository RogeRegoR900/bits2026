import type { Checkin } from './db'
import { addDays } from './predictor/features'
import { localDay } from './diary/day'

export interface Badge {
  id: string
  label: string
  earned: boolean
}

/** Ratxa de dies seguits amb alguna anotació (avui compta si ja s'ha fet; si no, comença ahir). Un dia sense res la torna a 0. */
export function streak(loggedDays: Iterable<string>, today = localDay()) {
  const days = new Set(loggedDays)
  let d = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(d)) {
    n++
    d = addDays(d, -1)
  }
  return n
}

export function badges(checkins: Checkin[]): Badge[] {
  const s = streak(checkins.map((c) => c.date))
  return [
    { id: 'first', label: 'Primer registre', earned: checkins.length >= 1 },
    { id: 'week', label: '7 dies seguits', earned: s >= 7 },
    { id: 'month', label: '30 dies seguits', earned: s >= 30 },
    { id: 'model', label: 'El model ja et coneix (60 dies)', earned: checkins.length >= 60 },
  ]
}
