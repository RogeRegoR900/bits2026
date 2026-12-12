import { localDay } from '../../core/diary/day'
import { addDays } from '../../core/predictor'
import { untilText, type ShareSpan } from '../../core/share/link'
import { WEEKDAY, WEEKDAY_LONG, dayOf } from '../today/forecast'

/** Canvi que es nota: el que canvia entra amb un petit salt. */
export const POP = { initial: { opacity: 0, scale: 0.85 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.85 }, transition: { type: 'spring', stiffness: 500, damping: 30 } } as const

export const dayShort = (d: string, today = localDay()) => (d === today ? 'Avui' : d === addDays(today, 1) ? 'Demà' : `${WEEKDAY[dayOf(d).getDay()]} ${dayOf(d).getDate()}`)

/** Quina vista obre l'altra persona: «Cada dia», «Cada dia i l'endemà», «Només dimarts 15». */
export const viewText = (span: ShareSpan, day?: string) => (day ? `Només ${/^(Avui|Demà)$/.test(dayShort(day)) ? dayShort(day).toLowerCase() : `${WEEKDAY_LONG[dayOf(day).getDay()].toLowerCase()} ${dayOf(day).getDate()}`}` : span === 1 ? 'Cada dia' : span === 2 ? 'Cada dia i l’endemà' : '7 dies vista')

export const untilShort = (x: number | null) => {
  const t = x === null ? 'sense data final' : untilText(x)
  return t[0].toUpperCase() + t.slice(1)
}
