import { localDay } from '../../core/diary/day'
import { addDays } from '../../core/predictor'
import { untilText, type ShareSpan } from '../../core/share/link'
import { WEEKDAY, WEEKDAY_LONG, dayOf } from '../today/forecast'

/** Canvi que es nota: el que canvia entra amb un petit salt. */
export const POP = { initial: { opacity: 0, scale: 0.85 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.85 }, transition: { type: 'spring', stiffness: 500, damping: 30 } } as const

export const dayShort = (d: string, today = localDay()) => (d === today ? 'Avui' : d === addDays(today, 1) ? 'Demà' : `${WEEKDAY[dayOf(d).getDay()]} ${dayOf(d).getDate()}`)

/** Quina vista obre l'altra persona: «Cada dia», «Cada dia i l'endemà», «Només dissabte 12 (avui)». */
export const viewText = (span: ShareSpan, day?: string, today = localDay()) => {
  if (!day) return span === 1 ? 'Cada dia' : span === 2 ? 'Cada dia i l’endemà' : '7 dies vista'
  const rel = day === today ? ' (avui)' : day === addDays(today, 1) ? ' (demà)' : ''
  return `Només ${WEEKDAY_LONG[dayOf(day).getDay()].toLowerCase()} ${dayOf(day).getDate()}${rel}`
}

export const untilShort = (x: number | null) => {
  const t = x === null ? 'sense data final' : untilText(x)
  return t[0].toUpperCase() + t.slice(1)
}
