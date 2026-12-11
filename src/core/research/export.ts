import { db } from '../db'

/**
 * Exportació per a recerca: només amb consentiment explícit. Sense nom, sense ubicació exacta,
 * dates relatives al primer registre (desplaçament de dates) i sense notes de text lliure.
 */
export async function researchExport() {
  const [checkins, episodes, expenses] = await Promise.all([db.checkins.toArray(), db.episodes.toArray(), db.expenses.toArray()])
  const t0 = Date.parse(checkins.map((c) => c.date).sort()[0] ?? new Date().toISOString())
  const rel = (d: string) => Math.round((Date.parse(d) - t0) / 86_400_000)
  return {
    schema: 'dema-millor/research/v1',
    checkins: checkins.map(({ date, ...c }) => ({ day: rel(date), ...c })),
    episodes: episodes.map(({ start, end, type, intensity }) => ({ day: rel(start), durationDays: end ? rel(end) - rel(start) : 0, type, intensity })),
    expenses: expenses.map(({ date, amount, category }) => ({ day: rel(date), amount, category })),
  }
}

export function downloadJson(data: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  URL.revokeObjectURL(url)
}
