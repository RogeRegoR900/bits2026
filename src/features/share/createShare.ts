import type { WeatherHour } from '../../core/db'
import { localDay } from '../../core/diary/day'
import { addDays, energyCurve, hourShift, type HourEnergy, type OpenWeights, type Prediction } from '../../core/predictor'
import { addLink } from '../../core/share/activeLinks'
import { expiryFor, HOUR_FROM, HOUR_TO, linkUrl, newId, type SharedDay, type SharedLink, type ShareOptions } from '../../core/share/link'
import { bestWindow, topFactors } from '../today/forecast'

export const DEFAULT_SHARE: ShareOptions = {
  mode: 'live',
  day: '',
  causes: false,
  span: 1,
  until: { n: 24, u: 'h' },
  label: '',
}

/** Com a molt, els dies de previsió que porta un enllaç (els que calcula el Pronòstic). */
export const MAX_DAYS = 14
/** Fins on es pot triar un dia concret (més enllà de la previsió meteo, amb més incertesa). */
export const FAR_DAYS = 92

/**
 * Construeix l'enllaç: la corba d'energia de cada dia que pot caldre mentre l'enllaç és viu
 * (fins on arriba la previsió) o del dia triat i, si es vol, els factors principals.
 */
export function buildLink(
  o: ShareOptions,
  who: { name: string },
  week: { date: string; prediction: Prediction }[],
  weather: WeatherHour[],
  /** Corregeix la corba d'avui amb el que ja ha passat, igual que el Pronòstic (si no, l'amic veuria un altre número). */
  adjust?: (date: string, curve: HourEnergy[]) => HourEnergy[],
  now = new Date(),
  /** Pesos del model: amb ells, la corba segueix el temps i els factors de cada hora, com al Pronòstic. */
  weights?: OpenWeights,
): SharedLink {
  const x = expiryFor(o, now)
  const today = localDay(now)
  const fixed = o.mode === 'day'
  const lastNeeded = x === null ? addDays(today, MAX_DAYS - 1) : addDays(localDay(new Date(x - 1)), o.span - 1)
  const days: SharedDay[] = week
    .filter((w) => (fixed ? w.date === o.day : w.date >= today && w.date <= lastNeeded))
    .slice(0, MAX_DAYS)
    .map(({ date, prediction }) => {
      const hours = weather.filter((h) => h.hour.startsWith(date))
      const base = energyCurve(prediction.risk, hours, HOUR_FROM, HOUR_TO, weights && hourShift(prediction, weights, hours))
      const curve = adjust ? adjust(date, base) : base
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
    n: who.name.trim(),
    t: now.getTime(),
    x,
    s: fixed ? 1 : o.span,
    k: o.causes,
    ...(fixed ? { m: 'd' as const } : {}),
    days,
  }
}

/** Desa l'enllaç a la llista d'actius (amb la clau per poder-lo revocar). */
export function saveLink(link: SharedLink, o: ShareOptions, key?: string) {
  addLink({
    id: link.id,
    label: o.label,
    url: linkUrl(link),
    t: link.t,
    x: link.x,
    s: link.s,
    k: link.k,
    d: link.m === 'd' ? link.days[0]?.d : undefined,
    o,
    key,
  })
}

/** Full de compartir del sistema; si no n'hi ha, copia l'enllaç. */
export async function shareUrl(url: string, name: string): Promise<'shared' | 'copied' | 'cancelled'> {
  if (navigator.share) {
    try {
      await navigator.share({ title: name ? `${name} · Clariana` : 'El meu estat · Clariana', url })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
    }
  }
  return copyUrl(url)
}

export async function copyUrl(url: string): Promise<'copied' | 'cancelled'> {
  try {
    await navigator.clipboard.writeText(url)
    return 'copied'
  } catch {
    return 'cancelled'
  }
}
