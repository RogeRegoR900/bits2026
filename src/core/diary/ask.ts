import { db } from '../db'
import { localDay, localStamp } from './day'

/** Si fa més d'aquestes hores que no dius com estàs, el Pronòstic t'ho demana en lloc del gràfic. */
export const ASK_AFTER_HOURS = 2
/** De matinada no es pregunta: el gràfic i la previsió comencen a les 6 h. */
const FIRST_HOUR = 6
/** Quan es va tocar «Omet» per última vegada (no és cap dada de salut): val 2 h. */
const KEY = 'clariana:skipped-at'

/** L'últim instant d'avui en què la persona ha dit com està: un «Com estic» o un episodi (inici o final). */
export async function lastStateAt(now = new Date()): Promise<string | undefined> {
  const today = localDay(now)
  const [entries, episodes] = await Promise.all([db.entries.where('date').equals(today).toArray(), db.episodes.where('start').startsWith(today).toArray()])
  const stamps = [...entries.filter((e) => e.kind === 'fatigue' && !e.retro).map((e) => e.at), ...episodes.flatMap((e) => (e.end ? [e.start, e.end] : [e.start]))]
  return stamps.filter((s) => s <= localStamp(now)).sort().at(-1)
}

const within = (ms: number, now: Date) => now.getTime() - ms < ASK_AFTER_HOURS * 3_600_000

export async function shouldAsk(now = new Date()) {
  if (now.getHours() < FIRST_HOUR) return false
  // Primer els registres: així qui ho vigila (useLiveQuery) s'entera quan se n'esborra un.
  const last = await lastStateAt(now)
  if (within(Number(localStorage.getItem(KEY) ?? 0), now)) return false
  return !last || !within(Date.parse(last), now)
}

/** S'ha esborrat un registre d'avui: es torna a poder preguntar, encara que abans s'hagués omès. */
export const clearSkipped = () => localStorage.removeItem(KEY)
export const markSkipped = () => localStorage.setItem(KEY, String(Date.now()))
