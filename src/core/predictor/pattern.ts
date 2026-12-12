import type { Episode } from '../db'
import { HALF_LIFE_DAYS } from './logistic'

/** El teu patró d'episodis, après de l'historial (els brots en queden fora: són una altra cosa). */
export interface EpisodePattern {
  /** Dies amb algun episodi. */
  days: number
  /** D'aquests, quants en van tenir un altre més tard el mateix dia. */
  repeats: number
  /** Probabilitat que, després d'un episodi, en vingui un altre aquell dia (amb prior). */
  pRepeat: number
  /** Hores típiques entre el primer i el segon. */
  gap: number
  /** Durada típica d'un episodi, en hores. */
  duration: number
  /** Probabilitat que un dia qualsevol en porti algun (dies amb episodi / dies registrats, amb prior). */
  pDay: number
  /** Proporció de mals dies de l'historial: el risc «habitual» de la persona. */
  badRate: number
  /** A quina hora sol començar el primer episodi del dia: 24 valors que sumen 1. */
  startHour: number[]
  /** Energia (0-1) que sol treure un episodi, segons les intensitats que has anotat. */
  depth: number
}

/** Quanta energia (0-1) treu un episodi segons la intensitat (2 lleu, 3 moderat, 4 fort). */
const DEPTH: Record<number, number> = { 1: 0.1, 2: 0.15, 3: 0.28, 4: 0.4, 5: 0.45 }
export const depthOf = (e: Episode) => (e.type === 'brot' ? 0.4 : (DEPTH[e.intensity] ?? 0.25))

const hourOf = (s: string) => Number(s.slice(11, 13)) + Number(s.slice(14, 16)) / 60
const median = (xs: number[], dflt: number) => {
  if (!xs.length) return dflt
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}

/**
 * Prior: 2 de cada 5 dies amb un episodi en porten un altre (força 5 dies), 3 h entre ells i 3 h
 * de durada. Amb pocs episodis propis domina el prior; amb molts, el teu patró.
 */
const PRIOR = { p: 0.4, n: 5, gap: 3, duration: 3, pDay: 0.15, nDay: 10, badRate: 0.3, depth: 0.2, nDepth: 3, nHour: 8 }

/**
 * Prior de l'hora d'inici: repartit entre les 8 i les 21 h, una mica més a la tarda (quan la fatiga
 * de l'EM sol pujar). Pesa com 8 episodis.
 */
const PRIOR_HOUR = Array.from({ length: 24 }, (_, h) => (h < 8 || h > 21 ? 0 : 1 + 0.6 * Math.exp(-((h - 15) ** 2) / 18)))

/**
 * `observed`: els dies registrats (abans de `before`) i si van ser mals dies. Amb ells s'aprèn el
 * ritme d'episodis i el risc habitual, amb més pes als dies recents (com el model). Sense, el prior.
 */
export function episodePattern(episodes: Episode[], before?: string, observed: { date?: string; badDay: boolean }[] = []): EpisodePattern {
  const byDay = new Map<string, number[]>()
  for (const e of episodes) {
    if (e.type === 'brot') continue
    const d = e.start.slice(0, 10)
    if (before && d >= before) continue
    if (!byDay.has(d)) byDay.set(d, [])
    byDay.get(d)!.push(hourOf(e.start))
  }
  let repeats = 0
  const gaps: number[] = []
  for (const hs of byDay.values()) {
    hs.sort((a, b) => a - b)
    const next = hs.find((h) => h >= hs[0] + 1)
    if (next !== undefined) {
      repeats++
      gaps.push(next - hs[0])
    }
  }
  const durations = episodes
    .filter((e) => e.type !== 'brot' && e.end && e.end.slice(0, 10) === e.start.slice(0, 10))
    .map((e) => hourOf(e.end!) - hourOf(e.start))
    .filter((h) => h > 0)
  const days = byDay.size
  // Hora del primer episodi de cada dia, suavitzada amb les hores veïnes (±1 h) i el prior.
  const hist = PRIOR_HOUR.map((x) => (x / PRIOR_HOUR.reduce((a, b) => a + b, 0)) * PRIOR.nHour)
  for (const hs of byDay.values())
    for (const [dh, w] of [[-1, 0.25], [0, 0.5], [1, 0.25]]) {
      const b = Math.floor(hs[0]) + dh
      if (b >= 0 && b < 24) hist[b] += w
    }
  const total = hist.reduce((a, b) => a + b, 0)
  const sym = episodes.filter((e) => e.type !== 'brot' && (!before || e.start.slice(0, 10) < before))
  // Ritme d'episodis i risc habitual, amb els dies recents pesant més (mitja vida de HALF_LIFE_DAYS).
  const dated = observed.filter((o) => o.date && (!before || o.date < before))
  const ref = Date.parse(before ?? dated.reduce((a, o) => (o.date! > a ? o.date! : a), '1970-01-01'))
  let wSum = 0
  let wEp = 0
  let wBad = 0
  for (const o of dated) {
    const w = 0.5 ** ((ref - Date.parse(o.date!)) / 86_400_000 / HALF_LIFE_DAYS)
    wSum += w
    if (byDay.has(o.date!)) wEp += w
    if (o.badDay) wBad += w
  }
  return {
    days,
    repeats,
    pRepeat: (repeats + PRIOR.p * PRIOR.n) / (days + PRIOR.n),
    gap: (median(gaps, PRIOR.gap) * gaps.length + PRIOR.gap * 2) / (gaps.length + 2),
    duration: (median(durations, PRIOR.duration) * durations.length + PRIOR.duration * 2) / (durations.length + 2),
    pDay: (wEp + PRIOR.pDay * PRIOR.nDay) / (wSum + PRIOR.nDay),
    badRate: (wBad + PRIOR.badRate * PRIOR.nDay) / (wSum + PRIOR.nDay),
    startHour: hist.map((x) => x / total),
    depth: (sym.reduce((a, e) => a + depthOf(e), 0) + PRIOR.depth * PRIOR.nDepth) / (sym.length + PRIOR.nDepth),
  }
}

/**
 * Probabilitat de tenir algun episodi en un dia amb risc `risk`. Riscos proporcionals: el ritme
 * d'episodis de la persona (`pDay`) es multiplica pel risc del dia respecte al seu risc habitual.
 */
export function episodeChance(p: EpisodePattern, risk: number) {
  const ratio = Math.min(4, Math.max(0, risk / p.badRate))
  return 1 - (1 - p.pDay) ** ratio
}
