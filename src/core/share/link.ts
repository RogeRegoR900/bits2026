import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import type { FactorKey } from '../catalog'
import type { Condition } from '../prefs/prefs'

/**
 * Enllaç per a amics i família. Tot l'estat va dins del fragment (#) de l'URL: el navegador
 * no l'envia mai a cap servidor. Com que no hi ha servidor, l'enllaç porta la seva caducitat
 * i qui l'obre la comprova; «aturar» un enllaç només el treu de la llista local.
 */

export type ShareSpan = 1 | 2 | 7
export type ShareUntil = '24h' | '7d' | 'stop' | 'custom'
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

/** Caducitat en ms segons l'opció triada. */
export function expiryFor(until: ShareUntil, from = new Date(), days = 3): number | null {
  if (until === 'stop') return null
  if (until === '24h') return from.getTime() + 24 * 3_600_000
  // 7 dies o els que triïs: fins a la mitjanit de l'últim dia.
  const d = new Date(from)
  d.setHours(24, 0, 0, 0)
  d.setDate(d.getDate() + (until === '7d' ? 7 : days) - 1)
  return d.getTime()
}

export const isExpired = (s: { x: number | null }, now = Date.now()) => s.x !== null && now >= s.x

export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, 10)
