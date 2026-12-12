import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { localDay } from '../../core/diary/day'
import { bandOf } from '../../core/predictor'
import { BAND_INK } from '../../ui/Gauge'
import { dayOf, longDate } from '../today/forecast'

const MONTHS = ['Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny', 'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre']
const HEAD = ['Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds', 'Dg']

/** Calendari del mes per triar un dia. Només es poden tocar els dies amb previsió, amb el seu color a sota. */
export function MonthPicker({ days, value, onChange }: { days: { d: string; score: number }[]; value: string; onChange: (d: string) => void }) {
  const today = localDay()
  const [month, setMonth] = useState(value.slice(0, 7))
  const scores = new Map(days.map((x) => [x.d, x.score]))
  const first = dayOf(`${month}-01`)
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const lead = (first.getDay() + 6) % 7
  // Només es passa a un mes que tingui algun dia per triar.
  const months = [...new Set(days.map((x) => x.d.slice(0, 7)))]
  const at = months.indexOf(month)
  const arrow = 'grid size-12 place-items-center rounded-full text-ink disabled:opacity-25'
  return (
    <div className="flex h-full flex-col rounded-card bg-bg px-2 pb-2">
      <div className="flex items-center justify-between">
        <button onClick={() => setMonth(months[at - 1])} disabled={at <= 0} aria-label="Mes anterior" className={arrow}>
          <ChevronLeft size={22} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <span className="text-body font-bold text-ink" aria-live="polite">
          {MONTHS[first.getMonth()]} {first.getFullYear()}
        </span>
        <button onClick={() => setMonth(months[at + 1])} disabled={at < 0 || at >= months.length - 1} aria-label="Mes següent" className={arrow}>
          <ChevronRight size={22} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
      <div className="grid grid-cols-7 pb-1 text-center text-micro font-bold text-muted" aria-hidden="true">
        {HEAD.map((h) => (
          <span key={h}>{h}</span>
        ))}
      </div>
      {/* Alçada fixa: els mesos de 4, 5 o 6 setmanes ocupen el mateix. */}
      <div role="radiogroup" aria-label="Quin dia" className="grid h-52 auto-rows-fr grid-cols-7 gap-x-0.5">
        {Array.from({ length: count }, (_, i) => {
          const d = `${month}-${String(i + 1).padStart(2, '0')}`
          const score = scores.get(d)
          const on = d === value
          return (
            <button
              key={d}
              role="radio"
              aria-checked={on}
              disabled={score === undefined}
              aria-label={score === undefined ? longDate(d) : `${d === today ? 'Avui, ' : ''}${longDate(d)}: ${score}`}
              onClick={() => onChange(d)}
              style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
              className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-inner border-2 leading-none ${on ? 'border-primary bg-primary-soft' : 'border-transparent'} ${score === undefined ? 'text-muted opacity-40' : 'font-bold text-ink'}`}
            >
              <span className={`num text-body leading-none ${d === today ? 'underline decoration-2 underline-offset-4' : ''}`}>{i + 1}</span>
              {score !== undefined && <span className="mt-0.5 h-1.5 w-5 rounded-full" style={{ background: BAND_INK[bandOf(score)] }} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
