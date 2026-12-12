import type { WeatherHour } from '../../core/db'
import { localDay } from '../../core/diary/day'
import { addDays, energyCurve, type Prediction } from '../../core/predictor'
import type { Condition } from '../../core/prefs/prefs'
import { addLink } from '../../core/share/activeLinks'
import { expiryFor, HOUR_FROM, HOUR_TO, linkUrl, newId, type SharedDay, type SharedLink, type ShareSpan, type ShareUntil } from '../../core/share/link'
import { bestWindow, topFactors } from '../today/forecast'

export interface ShareOptions {
  causes: boolean
  span: ShareSpan
  until: ShareUntil
  /** Dies, quan `until` és 'custom'. */
  days: number
  label: string
}

export const DEFAULT_SHARE: ShareOptions = {
  causes: false,
  span: 1,
  until: '24h',
  days: 3,
  label: '',
}

/**
 * Construeix l'enllaç: la corba d'energia de cada dia que pot caldre mentre l'enllaç és viu
 * (fins a 7, el que arriba la previsió) i, si es vol, els factors principals.
 */
export function buildLink(o: ShareOptions, who: { name: string; condition: Condition }, week: { date: string; prediction: Prediction }[], weather: WeatherHour[], now = new Date()): SharedLink {
  const x = expiryFor(o.until, now, o.days)
  const today = localDay(now)
  const lastNeeded = x === null ? addDays(today, 6) : addDays(localDay(new Date(x - 1)), o.span - 1)
  const days: SharedDay[] = week
    .filter((w) => w.date >= today && w.date <= lastNeeded)
    .slice(0, 7)
    .map(({ date, prediction }) => {
      const hours = weather.filter((h) => h.hour.startsWith(date))
      const curve = energyCurve(prediction.risk, hours, HOUR_FROM, HOUR_TO)
      const day: SharedDay = {
        d: date,
        e: curve.map((c) => Math.round(c.energy * 100)),
        c: Math.round(prediction.confidence * 100),
      }
      if (o.causes) day.f = topFactors(prediction, hours, bestWindow(curve).label).map((f) => [f.key, f.status, f.hour])
      return day
    })
  return {
    v: 2,
    id: newId(),
    n: who.name,
    cond: who.condition,
    t: now.getTime(),
    x,
    s: o.span,
    k: o.causes,
    days,
  }
}

/** Envia l'enllaç (full de compartir del sistema o porta-retalls) i el desa a la llista d'actius. */
export async function sendLink(link: SharedLink, label: string): Promise<'shared' | 'copied' | 'cancelled'> {
  const url = linkUrl(link)
  addLink({
    id: link.id,
    label,
    url,
    t: link.t,
    x: link.x,
    s: link.s,
    k: link.k,
  })
  if (navigator.share) {
    try {
      await navigator.share({
        title: link.n ? `Com està ${link.n}` : 'Com estic',
        url,
      })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    return 'copied'
  } catch {
    return 'cancelled'
  }
}
