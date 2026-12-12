import type { Episode } from '../db'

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
}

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
const PRIOR = { p: 0.4, n: 5, gap: 3, duration: 3 }

export function episodePattern(episodes: Episode[], before?: string): EpisodePattern {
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
  return {
    days,
    repeats,
    pRepeat: (repeats + PRIOR.p * PRIOR.n) / (days + PRIOR.n),
    gap: (median(gaps, PRIOR.gap) * gaps.length + PRIOR.gap * 2) / (gaps.length + 2),
    duration: (median(durations, PRIOR.duration) * durations.length + PRIOR.duration * 2) / (durations.length + 2),
  }
}
