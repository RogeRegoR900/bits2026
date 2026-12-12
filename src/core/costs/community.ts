/**
 * Comunitat sintètica per al panell d'entitats i la targeta «Tu i la resta».
 * Calibrada amb les xifres de la presentació (docs/repte.md):
 * - espera mitjana de la dependència a Catalunya: 261 dies (llei: 180; Pla Cura: 60);
 * - les famílies paguen de 7.000 a 18.000 € l'any (≈ 580–1.500 € al mes).
 * Són dades SIMULADES: quan hi hagi aportacions reals (amb consentiment), substitueixen aquestes.
 */

export interface CommunityRecord {
  id: number
  condition: 'EM' | 'ELA'
  kind: 'dependencia' | 'discapacitat' | 'pua' | 'habitatge'
  waitDays: number
  pending: boolean
  /** € pagats mentre esperava (arrodonit a 50 €). */
  advanced: number
  monthly: number
  you?: boolean
}

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const MEDIAN_WAIT = { dependencia: 240, discapacitat: 150, pua: 200, habitatge: 170 }

let cache: CommunityRecord[] | null = null

export function community(n = 500): CommunityRecord[] {
  if (cache) return cache
  const r = rng(2026)
  const gauss = () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r())
  const out: CommunityRecord[] = []
  for (let i = 0; i < n; i++) {
    const condition = r() < 0.12 ? 'ELA' : 'EM'
    const u = r()
    const kind = u < 0.55 ? 'dependencia' : u < 0.8 ? 'discapacitat' : u < 0.92 ? 'pua' : 'habitatge'
    // log-normal: la cua llarga d'esperes de més d'un any
    const waitDays = Math.round(Math.min(900, Math.max(25, MEDIAN_WAIT[kind] * Math.exp(gauss() * 0.42))))
    const monthly = Math.round(Math.exp(Math.log(condition === 'ELA' ? 2400 : 850) + gauss() * 0.35))
    out.push({
      id: i,
      condition,
      kind,
      waitDays,
      pending: r() < 0.35,
      advanced: Math.round(((monthly * waitDays) / 30.44) / 50) * 50,
      monthly,
    })
  }
  cache = out
  return out
}

export const median = (xs: number[]) => {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

/** Percentil (0-100) on cau `x` dins de `xs`. */
export const percentile = (xs: number[], x: number) => (xs.length ? Math.round((xs.filter((v) => v < x).length / xs.length) * 100) : 0)

/** Què s'aporta a la recerca: res que identifiqui la persona. */
export interface Contribution {
  condition: 'EM' | 'ELA'
  kind: string
  waitDays: number
  pending: boolean
  /** Arrodonit a 100 € perquè no sigui una empremta. */
  advanced: number
  /** Mes (no dia) de la sol·licitud. */
  appliedMonth: string
}

const CONTRIB_KEY = 'clariana:contributed'

export function savedContribution(): Contribution[] | null {
  try {
    const raw = localStorage.getItem(CONTRIB_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveContribution(c: Contribution[] | null) {
  if (c) localStorage.setItem(CONTRIB_KEY, JSON.stringify(c))
  else localStorage.removeItem(CONTRIB_KEY)
}
