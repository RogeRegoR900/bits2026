import { energyAt, type HourEnergy } from './energy'

/** Per sota d'aquesta probabilitat d'episodi el dia no s'avisa: seria soroll. */
export const ALERT_FROM = 0.2

export interface AttackWindow {
  from: number
  to: number
  /** Probabilitat (0-1) que vingui un episodi aquell dia. */
  chance: number
}

/**
 * On pot venir un episodi: les `len` hores seguides de menys energia prevista entre les 9 i les 21 h
 * (la baixada de la tarda, les hores de més calor o, per a qui li afecta el fred, les del matí). Només si la probabilitat del dia arriba a ALERT_FROM.
 * `after`: avui, només les hores que encara han de venir. `extra(h)`: energia que treu o dona el temps d'aquella hora
 * respecte del dia (p. ex. el fred del matí per a qui és sensible al fred), perquè la corba només porta la calor.
 */
export function attackWindow(curve: HourEnergy[], chance: number, { len = 3, after = 9, extra = (_h: number): number => 0 } = {}): AttackWindow | undefined {
  if (chance < ALERT_FROM || !curve.length) return undefined
  let best: { from: number; e: number } | undefined
  for (let from = Math.max(8, Math.ceil(after)); from + len <= 21; from++) {
    let e = 0
    for (let t = from; t <= from + len; t += 0.5) e += energyAt(curve, t) + extra(t)
    if (!best || e < best.e) best = { from, e }
  }
  return best && { from: best.from, to: best.from + len, chance }
}
