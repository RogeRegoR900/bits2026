import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../core/db'
import { hiddenCost } from '../../core/costs/hiddenCost'

const eur = (n: number) => n.toLocaleString('ca', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

export function CostsPage() {
  const data = useLiveQuery(async () => hiddenCost(await db.expenses.toArray(), await db.aids.toArray()))
  if (!data) return null
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Costos i ajuts</h1>
      <section className="rounded-2xl border border-gray-200 p-5 dark:border-gray-800">
        <p className="text-sm text-gray-500">Cost avançat abans de rebre cap ajut</p>
        <p className="text-5xl font-bold">{eur(data.advancedBeforeAid)}</p>
        <p className="text-sm text-gray-500">Total gastat: {eur(data.totalSpent)} · Ajuts rebuts: {eur(data.totalAidReceived)}</p>
      </section>
      <section>
        <h2 className="text-lg font-semibold">Ajuts</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {data.waits.map((w) => (
            <li key={w.name}>
              {w.name}: {w.days} dies {w.pending ? "d'espera (pendent)" : 'fins a la resolució'}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
