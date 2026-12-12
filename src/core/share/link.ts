import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import type { FactorKey } from '../catalog'
import type { Condition } from '../prefs/prefs'

/**
 * Enllaç per a amics i família. Tot l'estat va dins del fragment (#) de l'URL: el navegador
 * no l'envia mai a cap servidor. Com que no hi ha servidor, l'enllaç porta la seva caducitat
 * i qui l'obre la comprova; «aturar» un enllaç només el treu de la llista local.
 */

export type ShareSpan = 1 | 2 | 7
/** Quant dura un enllaç: d'hores a mesos. */
export type DurationUnit = 'h' | 'd' | 'w' | 'm'
export interface Duration {
  n: number
  u: DurationUnit
}
/**
 * Passos del selector: les hores passen a dies, els dies a setmanes i les setmanes a mesos.
 * Amb + i − es recorre la llista sencera.
 */
export const DURATION_STEPS: Duration[] = [
  ...[1, 2, 3, 6, 12, 24].map((n) => ({ n, u: 'h' as const })),
  ...[2, 3, 4, 5, 6].map((n) => ({ n, u: 'd' as const })),
  ...[1, 2, 3].map((n) => ({ n, u: 'w' as const })),
  ...[1, 2, 3, 4, 6, 9, 12].map((n) => ({ n, u: 'm' as const })),
]
const UNIT_NAME: Record<DurationUnit, [string, string]> = { h: ['hora', 'hores'], d: ['dia', 'dies'], w: ['setmana', 'setmanes'], m: ['mes', 'mesos'] }
export const durationText = ({ n, u }: Duration) => `${n} ${UNIT_NAME[u][n === 1 ? 0 : 1]}`
/** El que tria qui comparteix. Es desa amb l'enllaç actiu per poder-lo editar. */
export interface ShareOptions {
  /** 'live' = el dia a dia (cada dia es veu aquell dia); 'day' = sempre el mateix dia. */
  mode: 'live' | 'day'
  /** El dia concret (YYYY-MM-DD), quan `mode` és 'day'. */
  day: string
  causes: boolean
  span: ShareSpan
  /** Durada del dia a dia; null = sense data final. Un dia concret caduca quan s'acaba el dia. */
  until: Duration | null
  label: string
}

export type FactorStatus = 'ok' | 'warn' | 'risk'

export interface SharedDay {
  /** Dia local (YYYY-MM-DD). */
  d: string
  /** Energia de les 6 a les 24 h, en centèsimes (19 valors). */
  e: number[]
  /** Confiança del model, en centèsimes. */
  c: number
  /** Factors principals (només si es comparteixen les causes): clau, estat i hora. */
  f?: [FactorKey, FactorStatus, number][]
}

export interface SharedLink {
  v: 2
  id: string
  /** Nom de qui comparteix (pot ser buit). */
  n: string
  cond: Condition
  /** Creat i caducitat (ms). `x` null = fins que s'aturi (o s'acabi la previsió). */
  t: number
  x: number | null
  /** Quants dies es veuen a la vegada des d'avui (1, 2 o 7). */
  s: ShareSpan
  /** true si es veuen les causes (factors). */
  k: boolean
  /**
   * 'd' = un dia concret: sempre es veu aquell dia (el primer de `days`), encara que ja hagi passat.
   * Si no hi és, és el dia a dia: cada dia es veu el dia d'aquell moment.
   */
  m?: 'd'
  days: SharedDay[]
}

export const HOUR_FROM = 6
export const HOUR_TO = 24

export const encodeLink = (s: SharedLink) => compressToEncodedURIComponent(JSON.stringify(s))

export function decodeLink(hash: string): SharedLink | null {
  try {
    const json = decompressFromEncodedURIComponent(hash.replace(/^#/, ''))
    if (!json) return null
    const s = JSON.parse(json) as SharedLink
    return s && s.v === 2 && Array.isArray(s.days) ? s : null
  } catch {
    return null
  }
}

export const linkUrl = (s: SharedLink) => `${location.origin}/compartit#${encodeLink(s)}`

/** Caducitat en ms: la fi del dia concret, o la durada triada des d'ara. */
export function expiryFor(o: Pick<ShareOptions, 'mode' | 'day' | 'until'>, from = new Date()): number | null {
  if (o.mode === 'day') return new Date(`${o.day}T00:00`).setHours(24)
  if (!o.until) return null
  const { n, u } = o.until
  if (u === 'h') return from.getTime() + n * 3_600_000
  // Dies, setmanes i mesos: fins a la mitjanit de l'últim dia.
  const d = new Date(from)
  d.setHours(0, 0, 0, 0)
  if (u === 'm') {
    const day = d.getDate()
    d.setMonth(d.getMonth() + n)
    if (d.getDate() !== day) d.setDate(0) // 31 de gener + 1 mes = final de febrer
  }
  else d.setDate(d.getDate() + n * (u === 'w' ? 7 : 1))
  return d.getTime()
}

const WEEKDAY_LOWER = ['diumenge', 'dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres', 'dissabte']
const MONTHS = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre']
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

/** «a les 14:00», «a mitjanit», «dijous», «al 12 de març», «a l’1 d’abril». */
export function untilText(x: number | null, now = new Date()): string {
  if (x === null) return 'fins que s’aturi'
  const at = new Date(x)
  const midnight = at.getHours() === 0 && at.getMinutes() === 0
  const last = midnight ? new Date(x - 1) : at
  const time = `${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  if (sameDay(last, now)) return midnight ? 'fins a mitjanit' : `fins a les ${time}`
  if (sameDay(last, tomorrow)) return midnight ? 'fins demà a la nit' : `fins demà a les ${time}`
  if (x - now.getTime() < 7 * 86_400_000) return `fins ${WEEKDAY_LOWER[last.getDay()]}${midnight ? '' : ` a les ${time}`}`
  const day = last.getDate()
  const m = MONTHS[last.getMonth()]
  const of = /^[aeiou]/.test(m) ? `d’${m}` : `de ${m}`
  return `fins ${day === 1 || day === 11 ? 'a l’' : 'al '}${day} ${of}`
}

export const isExpired = (s: { x: number | null }, now = Date.now()) => s.x !== null && now >= s.x

export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, 10)
