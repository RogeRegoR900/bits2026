import type { Plan } from '../db'

import type { HourEnergy } from '../predictor/energy'
export { energyCurve, type HourEnergy } from '../predictor/energy'

export interface Suggestion {
  plan: Plan
  fromHour?: number
  toHour: number
  reason: string
}

/** Proposa moure les tasques exigents i flexibles a les hores amb més energia. */
export function suggestReschedule(plans: Plan[], curve: HourEnergy[]): Suggestion[] {
  const ranked = [...curve].sort((a, b) => b.energy - a.energy)
  const taken = new Set(plans.filter((p) => !p.flexible && p.hour !== undefined).map((p) => p.hour!))
  const out: Suggestion[] = []
  for (const plan of plans.filter((p) => p.flexible).sort((a, b) => b.effort - a.effort)) {
    const best = ranked.find((h) => !taken.has(h.hour))
    if (!best) break
    taken.add(best.hour)
    if (plan.hour === best.hour) continue
    const current = curve.find((h) => h.hour === plan.hour)
    if (current && current.energy >= best.energy - 0.1) continue
    out.push({
      plan,
      fromHour: plan.hour,
      toHour: best.hour,
      reason:
        current?.reason ??
        (plan.effort === 3 ? 'És exigent: millor quan tindràs més energia' : 'Tindràs més energia a aquesta hora'),
    })
  }
  return out
}
