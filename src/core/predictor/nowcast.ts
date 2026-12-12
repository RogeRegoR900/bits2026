import type { Episode } from '../db'
import { energyAt, type HourEnergy } from './energy'
import type { EpisodePattern } from './pattern'

/**
 * Ajust d'avui amb el que ja ha passat (com la previsió del temps, que es corregeix amb cada
 * observació). La previsió del model és el punt de partida; a sobre:
 *
 * 1. Cada episodi declarat abaixa l'energia des de la seva hora, segons la intensitat, mentre dura;
 *    quan passa, es recupera en un parell d'hores. Diversos a la vegada no sumen sencers (són sovint
 *    el mateix mal moment): compta el més fort i un quart dels altres, amb un topall.
 * 2. Risc que es repeteixi: si el teu historial diu que després d'un episodi sovint en ve un altre,
 *    les hores següents baixen pel valor esperat. Com més estona passa sense que torni, menys risc
 *    (probabilitat condicionada a no haver-lo tingut fins ara).
 * 3. Cada «Com estic» ancora la corba: passa pel valor que has dit i torna a poc a poc cap a la
 *    previsió (unes 3 h).
 *
 * Tot és additiu i per parts, de manera que cada part es pot ensenyar com una fila amb punts.
 */

const STEP = 0.25

/** Quanta energia (0-1) treu un episodi segons la intensitat (2 lleu, 3 moderat, 4 fort). */
const DEPTH: Record<number, number> = { 1: 0.1, 2: 0.15, 3: 0.28, 4: 0.4, 5: 0.45 }
const depthOf = (e: Episode) => (e.type === 'brot' ? 0.4 : (DEPTH[e.intensity] ?? 0.25))
/** Recuperació després d'un episodi (h) i quant dura l'efecte d'un «Com estic» (h). */
const RECOVER = 1.5
const CHECK_FADE = 3
/** Un episodi repetit sol ser una mica més suau que el primer (valor esperat). */
const REPEAT_SHARE = 0.6
/** Episodis que coincideixen: quant compta cada un a més del més fort, baixada màxima i energia mínima que queda. */
const OVERLAP = 0.25
const MAX_DROP = 0.55
const FLOOR = 0.08

const hourIn = (stamp: string, date: string) => (stamp.slice(0, 10) < date ? 0 : stamp.slice(0, 10) > date ? 24 : Number(stamp.slice(11, 13)) + Number(stamp.slice(14, 16)) / 60)

export interface LivePart {
  kind: 'episode' | 'repeat' | 'check'
  /** Episodi (per a 'episode' i 'repeat', l'últim del dia). */
  episode?: Episode
  /** Hora del «Com estic». */
  at?: number
  /** Canvi d'energia (−1 a 1) a l'hora h. */
  delta: (h: number) => number
}

export interface Nowcast {
  curve: HourEnergy[]
  parts: LivePart[]
  /** Probabilitat que en vingui un altre (des d'ara), si n'hi ha hagut algun avui. */
  repeatChance?: number
}

export function nowcast(
  base: HourEnergy[],
  date: string,
  episodes: Episode[],
  checks: { hour: number; energy: number }[],
  pattern: EpisodePattern,
  now?: number,
): Nowcast {
  const parts: LivePart[] = []
  const eps = [...episodes].sort((a, b) => a.start.localeCompare(b.start))

  // 1. Episodis declarats.
  const endOf = (e: Episode) => {
    const s = hourIn(e.start, date)
    if (e.end) return hourIn(e.end, date)
    if (e.ongoing) return Math.max(now ?? s, s + pattern.duration)
    return s + pattern.duration
  }
  for (const e of eps) {
    const s = hourIn(e.start, date)
    const end = endOf(e)
    const d = depthOf(e)
    parts.push({
      kind: 'episode',
      episode: e,
      // Baixa en el quart d'hora d'abans (perquè a l'hora de l'episodi ja hi sigui tota), es queda mentre dura i després es recupera.
      delta: (h) => (h < s - STEP ? 0 : h < s ? -d * (1 - (s - h) / STEP) : h <= end ? -d : -d * Math.exp(-(h - end) / RECOVER)),
    })
  }

  // 2. Risc que es repeteixi (només símptomes; un brot ja queda fora del model).
  const sym = eps.filter((e) => e.type !== 'brot')
  let repeatChance: number | undefined
  if (sym.length) {
    const last = sym.at(-1)!
    const t0 = endOf(last)
    const from = Math.max(t0, now ?? t0)
    const p = pattern.pRepeat
    const survive = (t: number) => 1 - p * (1 - Math.exp(-Math.max(0, t - t0) / pattern.gap))
    const sFrom = survive(from)
    const d = (sym.reduce((a, e) => a + depthOf(e), 0) / sym.length) * REPEAT_SHARE
    repeatChance = 1 - survive(24) / sFrom
    parts.push({
      kind: 'repeat',
      episode: last,
      delta: (h) => (h <= from ? 0 : -d * ((sFrom - survive(h)) / sFrom)),
    })
  }

  // Fins aquí totes les parts resten. S'escalen juntes perquè la suma no s'enfonsi i cada fila
  // continuï dient la seva part (i perquè «Com estic» no hagi de compensar punts que no existeixen).
  const raws = parts.map((p) => p.delta)
  const share = (h: number) => {
    const drops = raws.map((f) => -f(h))
    const total = drops.reduce((a, b) => a + b, 0)
    if (total <= 0) return 1
    const top = Math.max(...drops)
    return Math.min(top + OVERLAP * (total - top), MAX_DROP, Math.max(0, energyAt(base, h) - FLOOR)) / total
  }
  parts.forEach((p, i) => (p.delta = (h) => raws[i](h) * share(h)))

  const hours = Array.from({ length: Math.round((base.at(-1)!.hour - base[0].hour) / STEP) + 1 }, (_, i) => base[0].hour + i * STEP)
  const sum = (h: number) => parts.reduce((a, p) => a + p.delta(h), 0)

  // 3. «Com estic», en ordre: cadascun corregeix el que queda de diferència a la seva hora.
  for (const c of [...checks].sort((a, b) => a.hour - b.hour)) {
    if (now !== undefined && c.hour > now) continue
    const r = c.energy - (energyAt(base, c.hour) + sum(c.hour))
    const t = c.hour
    // La corba té un punt cada quart d'hora: ja val tot al quart on cau, perquè el número d'ara sigui el que has dit.
    const q = base[0].hour + Math.floor((t - base[0].hour) / STEP) * STEP
    parts.push({ kind: 'check', at: t, delta: (h) => (h < q - STEP ? 0 : h < q ? r * (1 - (q - h) / STEP) : r * Math.exp(-Math.max(0, h - t) / CHECK_FADE)) })
  }

  const curve = hours.map((hour) => ({ hour, energy: Math.max(0.03, Math.min(0.97, energyAt(base, hour) + sum(hour))) }))
  return { curve, parts, repeatChance }
}
