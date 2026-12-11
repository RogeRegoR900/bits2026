import type { Checkin } from './db'
import { addDays, isoDay } from './predictor/features'

export interface Badge {
  id: string
  label: string
  earned: boolean
}

/** Ratxa de dies seguits amb registre (avui compta si ja s'ha fet; si no, comença ahir). */
export function streak(checkins: Checkin[], today = isoDay(new Date())) {
  const days = new Set(checkins.map((c) => c.date))
  let d = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(d)) {
    n++
    d = addDays(d, -1)
  }
  return n
}

export function badges(checkins: Checkin[]): Badge[] {
  const s = streak(checkins)
  return [
    { id: 'first', label: 'Primer registre', earned: checkins.length >= 1 },
    { id: 'week', label: '7 dies seguits', earned: s >= 7 },
    { id: 'month', label: '30 dies seguits', earned: s >= 30 },
    { id: 'model', label: 'El model ja et coneix (60 dies)', earned: checkins.length >= 60 },
  ]
}
