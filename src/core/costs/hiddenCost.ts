import type { Aid, CostCategory, Expense } from '../db'
import { aidInfo } from './aidCatalog'
import { localDay } from '../diary/day'

/**
 * Cost ocult (requisit 4 del repte). La xifra estrella és el
 * «cost assumit de la pròpia butxaca abans que arribi l'ajut»:
 * tot el que s'ha pagat mentre hi havia algun ajut demanat i sense resoldre.
 */

export interface Occurrence {
  date: string
  amount: number
  category: CostCategory
  expenseId?: number
}

export interface AidWait {
  aid: Aid
  name: string
  /** Dies des de la sol·licitud fins a la resolució (o avui). */
  days: number
  pending: boolean
  legalDays?: number
  realDays?: number
  /** Despesa que cobreix aquest ajut, pagada durant l'espera. */
  advanced: number
  /** Ritme de despesa coberta durant l'espera (€/dia). */
  perDay: number
}

export interface HiddenCostSummary {
  total: number
  /** Diners que ja han arribat dels ajuts. */
  recovered: number
  /** El que s'ha pagat mentre algun ajut estava pendent: la xifra del repte. */
  advancedWhileWaiting: number
  /** El que encara no ha tornat: total menys recuperat. */
  neverBack: number
  byCategory: { category: CostCategory; amount: number }[]
  byMonth: { month: string; amount: number }[]
  waits: AidWait[]
  occurrences: Occurrence[]
  nextPayment?: { aid: Aid; date: string; amount: number }
  /** Despesa mitjana mensual dels últims 3 mesos (o del temps que fa que s'apunta, mínim un mes). */
  monthlyNow: number
}

/** Dia local (YYYY-MM-DD): mai UTC, perquè entre 00:00 i 02:00 la data no quadraria amb el diari. */
export const todayIso = () => localDay()
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

function addPeriod(date: string, every: 'week' | 'month', n: number) {
  const d = new Date(date + 'T12:00:00Z')
  if (every === 'week') d.setUTCDate(d.getUTCDate() + 7 * n)
  else d.setUTCMonth(d.getUTCMonth() + n)
  return d.toISOString().slice(0, 10)
}

/** Converteix les despeses recurrents en una ocurrència per setmana o mes, fins avui. */
export function expand(expenses: Expense[], today = todayIso()): Occurrence[] {
  const out: Occurrence[] = []
  for (const e of expenses) {
    if (!e.every) {
      if (e.date <= today) out.push({ date: e.date, amount: e.amount, category: e.category, expenseId: e.id })
      continue
    }
    const end = e.until && e.until < today ? e.until : today
    for (let i = 0, d = e.date; d <= end && i < 600; i++, d = addPeriod(e.date, e.every, i)) {
      out.push({ date: d, amount: e.amount, category: e.category, expenseId: e.id })
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

const monthsBetween = (a: string, b: string) => Math.max(0, daysBetween(a, b) / 30.44)

/** Diners rebuts d'un ajut fins avui. */
export function received(aid: Aid, today = todayIso()) {
  if (aid.status !== 'concedit') return 0
  const start = aid.payAt ?? aid.resolvedAt
  if (!start || start > today) return 0
  if (aid.period === 'once') return aid.amount
  let months = Math.floor(monthsBetween(start, today)) + 1
  if (aid.retroactive && aid.appliedAt && aid.resolvedAt) months += Math.floor(monthsBetween(aid.appliedAt, aid.resolvedAt))
  return months * aid.amount
}

/** Amb `from`, només compta el que s'ha pagat i cobrat entre `from` i `today` (informe d'un període). */
export function hiddenCost(expenses: Expense[], aids: Aid[], today = todayIso(), from = ''): HiddenCostSummary {
  const occ = expand(expenses, today).filter((o) => o.date >= from)
  const total = occ.reduce((s, o) => s + o.amount, 0)
  const before = from ? localDay(new Date(Date.parse(from + 'T12:00') - 86_400_000)) : ''
  const recovered = aids.reduce((s, a) => s + received(a, today) - (before ? received(a, before) : 0), 0)

  // Finestres d'espera: de la sol·licitud a la resolució (o avui si és pendent).
  const windows = aids
    .filter((a) => a.appliedAt && a.status !== 'preparant')
    .map((a) => [a.appliedAt!, a.resolvedAt ?? today] as const)
  const inWait = (d: string) => windows.some(([a, b]) => d >= a && d <= b)
  const advancedWhileWaiting = windows.length ? occ.filter((o) => inWait(o.date)).reduce((s, o) => s + o.amount, 0) : total

  const cat = new Map<CostCategory, number>()
  const months = new Map<string, number>()
  for (const o of occ) {
    cat.set(o.category, (cat.get(o.category) ?? 0) + o.amount)
    months.set(o.date.slice(0, 7), (months.get(o.date.slice(0, 7)) ?? 0) + o.amount)
  }

  const waits: AidWait[] = aids
    .filter((a) => a.appliedAt && a.status !== 'preparant')
    .map((a) => {
      const end = a.resolvedAt ?? today
      const days = Math.max(0, daysBetween(a.appliedAt!, end))
      const covers = a.covers.length ? a.covers : null
      const advanced = occ
        .filter((o) => o.date >= a.appliedAt! && o.date <= end && (!covers || covers.includes(o.category)))
        .reduce((s, o) => s + o.amount, 0)
      const info = aidInfo(a.kind)
      return {
        aid: a,
        name: a.name,
        days,
        pending: !a.resolvedAt,
        legalDays: info?.legalDays,
        realDays: info?.realDays?.days,
        advanced,
        perDay: days ? advanced / days : 0,
      }
    })
    .sort((x, y) => Number(y.pending) - Number(x.pending) || y.days - x.days)

  const upcoming = aids
    .filter((a) => a.status === 'concedit' && a.payAt && a.payAt > today)
    .sort((a, b) => a.payAt!.localeCompare(b.payAt!))[0]

  const since = localDay(new Date(Date.parse(today + 'T12:00') - 91 * 86_400_000))
  const last3 = occ.filter((o) => o.date > since).reduce((s, o) => s + o.amount, 0)

  // Amb menys de 3 mesos apuntats es divideix pel temps real; per sota d'un mes compta com un mes.
  const tracked = occ.length ? Math.min(91, daysBetween(occ[0].date, today) + 1) : 0
  const months3 = Math.max(1, (tracked * 3) / 91)

  return {
    total,
    recovered,
    advancedWhileWaiting,
    neverBack: Math.max(0, total - recovered),
    byCategory: [...cat].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
    byMonth: [...months].sort().map(([month, amount]) => ({ month, amount })),
    waits,
    occurrences: occ,
    nextPayment: upcoming ? { aid: upcoming, date: upcoming.payAt!, amount: upcoming.amount } : undefined,
    monthlyNow: last3 / months3,
  }
}
