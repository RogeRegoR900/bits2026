import type { Plan, WeatherHour } from '../db'

export interface HourEnergy {
  hour: number
  /** Energia estimada 0-1 per a aquella hora. */
  energy: number
  reason?: string
}

/**
 * Corba d'energia horària per a demà: parteix del risc del dia i la modula amb el ritme
 * típic de la fatiga en EM (millor al matí, pitjor a la tarda) i amb la calor de cada hora.
 */
export function energyCurve(dayRisk: number, hours: WeatherHour[]): HourEnergy[] {
  const byHour = new Map(hours.map((h) => [Number(h.hour.slice(11, 13)), h]))
  return Array.from({ length: 16 }, (_, i) => {
    const hour = i + 7
    const circadian = hour < 13 ? 0.1 : hour < 18 ? -0.12 : -0.05
    const temp = byHour.get(hour)?.temp
    const heat = temp !== undefined && temp > 27 ? -(temp - 27) * 0.04 : 0
    const energy = Math.max(0, Math.min(1, 1 - dayRisk + circadian + heat))
    return { hour, energy, reason: heat < -0.08 ? `Calor (${Math.round(temp!)} °C)` : undefined }
  })
}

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
