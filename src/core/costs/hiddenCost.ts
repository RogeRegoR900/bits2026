import type { Aid, Expense } from '../db'

export interface HiddenCostSummary {
  totalSpent: number
  totalAidReceived: number
  /** Diners avançats per la família abans de rebre cap ajut. */
  advancedBeforeAid: number
  /** Dies d'espera de cada ajut (resolts o encara pendents). */
  waits: { name: string; days: number; pending: boolean }[]
  byCategory: Record<Expense['category'], number>
  byMonth: { month: string; amount: number }[]
}

const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

export function hiddenCost(expenses: Expense[], aids: Aid[], today = new Date().toISOString().slice(0, 10)): HiddenCostSummary {
  const totalSpent = expenses.reduce((s, e) => s + e.amount, 0)
  const granted = aids.filter((a) => a.status === 'concedit' && a.resolvedAt)
  const totalAidReceived = granted.reduce((s, a) => s + a.amount, 0)
  const firstPaidAid = granted.filter((a) => a.amount > 0).map((a) => a.resolvedAt!).sort()[0]
  const advancedBeforeAid = expenses
    .filter((e) => !firstPaidAid || e.date < firstPaidAid)
    .reduce((s, e) => s + e.amount, 0)
  const byCategory = {} as Record<Expense['category'], number>
  const months = new Map<string, number>()
  for (const e of expenses) {
    byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount
    months.set(e.date.slice(0, 7), (months.get(e.date.slice(0, 7)) ?? 0) + e.amount)
  }
  return {
    totalSpent,
    totalAidReceived,
    advancedBeforeAid,
    waits: aids.map((a) => ({ name: a.name, days: days(a.appliedAt, a.resolvedAt ?? today), pending: !a.resolvedAt })),
    byCategory,
    byMonth: [...months].sort().map(([month, amount]) => ({ month, amount })),
  }
}
