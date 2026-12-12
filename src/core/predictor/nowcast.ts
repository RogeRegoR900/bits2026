import type { Episode } from '../db'
import { energyAt, type HourEnergy } from './energy'
import { depthOf, episodeChance, type EpisodePattern } from './pattern'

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
 *    previsió (vegeu STATE_MEMORY). És el que més pesa en les hores que vénen.
 *
 * 4. Imprevistos: el que encara no ha passat no se sap. Si avui no hi ha hagut cap episodi, pot
 *    venir-ne un a qualsevol hora que queda: la probabilitat surt del risc del dia i del teu ritme
 *    d'episodis, i l'hora, de quan solen començar els teus. Les hores futures baixen pel valor
 *    esperat i la franja d'incertesa s'eixampla cap avall (els episodis només treuen energia).
 *
 * Tot és additiu i per parts, de manera que cada part es pot ensenyar com una fila amb punts.
 */

const STEP = 0.25

/** Recuperació després d'un episodi (h). */
const RECOVER = 1.5
/**
 * Memòria de l'estat (h): el pes d'un «Com estic» baixa com e^(−h/12). Al cap de 2 h encara val un
 * 85 %, al cap de 6 h un 60 % i al cap de 12 h un 37 %. La incertesa (uncertainty.ts) fa servir la mateixa.
 */
export const STATE_MEMORY = 12
/** Un episodi repetit sol ser una mica més suau que el primer (valor esperat). */
const REPEAT_SHARE = 0.6
/** Episodis que coincideixen: quant compta cada un a més del més fort, baixada màxima i energia mínima que queda. */
const OVERLAP = 0.25
const MAX_DROP = 0.55
const FLOOR = 0.08

const hourIn = (stamp: string, date: string) => (stamp.slice(0, 10) < date ? 0 : stamp.slice(0, 10) > date ? 24 : Number(stamp.slice(11, 13)) + Number(stamp.slice(14, 16)) / 60)

export interface LivePart {
  kind: 'episode' | 'repeat' | 'unforeseen' | 'check'
  /** Episodi (per a 'episode' i 'repeat', l'últim del dia). */
  episode?: Episode
  /** Hora del «Com estic». */
  at?: number
  /** Canvi d'energia (−1 a 1) a l'hora h (valor esperat). */
  delta: (h: number) => number
  /** Variància d'aquest canvi a l'hora h: les parts que encara no se saben (repetició, imprevistos). */
  variance?: (h: number) => number
}

export interface Nowcast {
  curve: HourEnergy[]
  parts: LivePart[]
  /** Probabilitat que en vingui un altre (des d'ara), si n'hi ha hagut algun avui. */
  repeatChance?: number
  /** Probabilitat de tenir un episodi d'aquí al final del dia, si encara no n'hi ha hagut cap. */
  unforeseenChance?: number
  /**
   * Marge extra a l'hora h per les parts incertes: `up` és fins on arribaria si no passa res
   * (la corba és un valor esperat) i `down`, la desviació típica cap avall.
   */
  spread: (h: number) => { up: number; down: number }
}

export function nowcast(
  base: HourEnergy[],
  date: string,
  episodes: Episode[],
  checks: { hour: number; energy: number }[],
  pattern: EpisodePattern,
  now?: number,
  /** Risc del dia segons el model. Sense, no es compten els imprevistos. */
  dayRisk?: number,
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
    const q = (h: number) => (h <= from ? 0 : (sFrom - survive(h)) / sFrom)
    parts.push({
      kind: 'repeat',
      episode: last,
      delta: (h) => -d * q(h),
      variance: (h) => d * d * q(h) * (1 - q(h)),
    })
  }

  // 4. Imprevistos: un primer episodi que encara no ha arribat.
  let unforeseenChance: number | undefined
  if (!sym.length && dayRisk !== undefined) {
    const from = now ?? base[0].hour
    const P = episodeChance(pattern, dayRisk)
    const f = pattern.startHour
    // Probabilitat (sense condicionar) que el primer episodi del dia hagi començat abans de t.
    const F = (t: number) => {
      let acc = 0
      for (let b = 0; b < 24 && b < t; b++) acc += f[b] * Math.min(1, t - b)
      return acc
    }
    const none = 1 - P * F(from)
    unforeseenChance = (P * (1 - F(from))) / none
    // Densitat de començar a t sabent que fins ara no n'hi ha hagut cap.
    const g = (t: number) => (P * f[Math.floor(t) % 24]) / none
    // Efecte a h d'un episodi que comença a t: tot mentre dura, i es recupera després.
    const k = (u: number) => (u < 0 ? 0 : u <= pattern.duration ? 1 : Math.exp(-(u - pattern.duration) / RECOVER))
    const d = pattern.depth
    const moments = (h: number) => {
      let m1 = 0
      let m2 = 0
      for (let t = from + STEP / 2; t < h; t += STEP) {
        const w = g(t) * STEP * k(h - t)
        m1 += w
        m2 += w * k(h - t)
      }
      return [m1, m2]
    }
    parts.push({
      kind: 'unforeseen',
      delta: (h) => -d * moments(h)[0],
      variance: (h) => {
        const [m1, m2] = moments(h)
        return d * d * Math.max(0, m2 - m1 * m1)
      },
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
  const vars = parts.map((p) => p.variance)
  parts.forEach((p, i) => {
    p.delta = (h) => raws[i](h) * share(h)
    const v = vars[i]
    if (v) p.variance = (h) => v(h) * share(h) ** 2
  })

  const grid = Array.from({ length: Math.round((base.at(-1)!.hour - base[0].hour) / STEP) + 1 }, (_, i) => base[0].hour + i * STEP)
  // També el minut exacte de cada «Com estic», perquè la corba hi passi de debò.
  const said = checks.map((c) => c.hour).filter((h) => h > grid[0] && h < grid.at(-1)! && (now === undefined || h <= now))
  const hours = [...new Set([...grid, ...said])].sort((a, b) => a - b)
  const sum = (h: number) => parts.reduce((a, p) => a + p.delta(h), 0)

  // 3. «Com estic», en ordre: cadascun corregeix el que queda de diferència a la seva hora.
  for (const c of [...checks].sort((a, b) => a.hour - b.hour)) {
    if (now !== undefined && c.hour > now) continue
    const r = c.energy - (energyAt(base, c.hour) + sum(c.hour))
    const t = c.hour
    // La corba té un punt cada quart d'hora: ja val tot al quart on cau, perquè el número d'ara sigui el que has dit.
    const q = base[0].hour + Math.floor((t - base[0].hour) / STEP) * STEP
    parts.push({ kind: 'check', at: t, delta: (h) => (h < q - STEP ? 0 : h < q ? r * (1 - (q - h) / STEP) : r * Math.exp(-Math.max(0, h - t) / STATE_MEMORY)) })
  }

  const curve = hours.map((hour) => ({ hour, energy: Math.max(0.03, Math.min(0.97, energyAt(base, hour) + sum(hour))) }))
  const uncertain = parts.filter((p) => p.variance)
  const spread = (h: number) => ({
    up: -uncertain.reduce((a, p) => a + p.delta(h), 0),
    down: Math.sqrt(uncertain.reduce((a, p) => a + p.variance!(h), 0)),
  })
  return { curve, parts, repeatChance, unforeseenChance, spread }
}
