import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../../core/db'
import { energyCurve, suggestReschedule } from '../../core/planner/planner'
import { addDays, isoDay } from '../../core/predictor/features'
import { usePrediction } from '../prediction/usePrediction'

/** Planifica demà segons l'energia prevista. Esquelet funcional, pendent de disseny. */
export function PlannerPage() {
  const tomorrow = addDays(isoDay(new Date()), 1)
  const p = usePrediction()
  const plans = useLiveQuery(() => db.plans.where('date').equals(tomorrow).toArray(), [tomorrow]) ?? []
  const weather = useLiveQuery(() => db.weather.where('hour').startsWith(tomorrow).toArray(), [tomorrow]) ?? []
  const [title, setTitle] = useState('')
  const [effort, setEffort] = useState<1 | 2 | 3>(2)
  if (!p) return null
  const curve = energyCurve(p.tomorrow.risk, weather)
  const suggestions = suggestReschedule(plans, curve)
  return (
    <div className="space-y-6">
      <h1 className="text-headline font-bold">Planifica demà</h1>
      <div className="flex h-24 items-end gap-1" aria-label="Energia prevista per hores">
        {curve.map((h) => (
          <div key={h.hour} className="flex-1 text-center text-micro">
            <div className="rounded-t bg-gray-400" style={{ height: `${h.energy * 80}px` }} title={h.reason} />
            {h.hour}
          </div>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!title.trim()) return
          await db.plans.add({ date: tomorrow, title: title.trim(), effort, flexible: true, hour: 16 })
          setTitle('')
        }}
      >
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Què vols fer?" className="min-h-12 flex-1 rounded-inner border px-3" />
        <select value={effort} onChange={(e) => setEffort(+e.target.value as 1 | 2 | 3)} className="rounded-inner border px-2">
          <option value={1}>Lleu</option>
          <option value={2}>Mitjà</option>
          <option value={3}>Exigent</option>
        </select>
        <button className="rounded-inner border px-4">Afegeix</button>
      </form>
      <ul className="space-y-2">
        {plans.map((pl) => (
          <li key={pl.id}>{pl.hour}:00 · {pl.title}</li>
        ))}
      </ul>
      {suggestions.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-title font-semibold">Suggeriments</h2>
          {suggestions.map((s) => (
            <div key={s.plan.id} className="flex items-center justify-between gap-3 rounded-inner border p-3">
              <span>Mou «{s.plan.title}» a les {s.toHour}:00 · {s.reason}</span>
              <button className="rounded-inner border px-3 py-2" onClick={() => db.plans.update(s.plan.id!, { hour: s.toHour })}>
                Fet
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
