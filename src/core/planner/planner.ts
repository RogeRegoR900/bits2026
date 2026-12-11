import type { Plan, WeatherHour } from '../db'

export interface HourEnergy {
  hour: number
  /** Energia estimada 0-1 per a aquella hora. */
  energy: number
  reason?: string
}

/**
 * Corba d'energia horària: parteix del risc del dia i la modula amb el ritme típic de la fatiga
 * en EM (millor al matí, pitjor a mitja tarda, una mica millor al vespre) i amb la calor de cada hora.
 * El ritme és continu perquè la corba no faci esglaons.
 */
const circadian = (h: number) => 0.1 - 0.22 * Math.exp(-((h - 16) ** 2) / (2 * 2.5 ** 2))

export function energyCurve(dayRisk: number, hours: WeatherHour[], from = 7, to = 22): HourEnergy[] {
  const byHour = new Map(hours.map((h) => [Number(h.hour.slice(11, 13)), h]))
  return Array.from({ length: to - from + 1 }, (_, i) => {
    const hour = i + from
    const temp = byHour.get(hour % 24)?.temp
    const heat = temp !== undefined && temp > 27 ? -(temp - 27) * 0.04 : 0
    const energy = Math.max(0, Math.min(1, 1 - dayRisk + circadian(hour) + heat))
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
