import { ChevronLeft, ChevronRight, Info } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { localDay } from '../../core/diary/day'
import { bandOf } from '../../core/predictor'
import { BAND_INK } from '../../ui/Gauge'
import { dayOf, longDate } from '../today/forecast'

const MONTHS = ['Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny', 'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre']
const HEAD = ['Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds', 'Dg']

/**
 * Calendari del mes per triar un dia. Només es poden triar els dies amb previsió, amb el seu color a sota.
 * Es pot passar als mesos de més enllà: en tocar-hi un dia, un avís diu fins on arriba.
 */
export function MonthPicker({ days, value, onChange }: { days: { d: string; score: number }[]; value: string; onChange: (d: string) => void }) {
  const today = localDay()
  const [month, setMonth] = useState(value.slice(0, 7))
  const scores = new Map(days.map((x) => [x.d, x.score]))
  const first = dayOf(`${month}-01`)
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const lead = (first.getDay() + 6) % 7
  // Els mesos amb dies per triar i, després, fins a un any des d'avui (per veure l'avís).
  const last = days.at(-1)?.d ?? today
  const months = [...new Set(days.map((x) => x.d.slice(0, 7)))]
  for (let m = dayOf(`${months.at(-1) ?? today.slice(0, 7)}-01`); months.length < 13; ) {
    m.setMonth(m.getMonth() + 1)
    months.push(`${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`)
  }
  const at = months.indexOf(month)
  const [tooFar, setTooFar] = useState(false)
  useEffect(() => {
    if (!tooFar) return
    const t = setTimeout(() => setTooFar(false), 3500)
    return () => clearTimeout(t)
  }, [tooFar])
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
      <div className="relative">
      <div role="radiogroup" aria-label="Quin dia" className="grid h-52 auto-rows-fr grid-cols-7 gap-x-0.5">
        {Array.from({ length: count }, (_, i) => {
          const d = `${month}-${String(i + 1).padStart(2, '0')}`
          const score = scores.get(d)
          const on = d === value
          const far = d > last
          return (
            <button
              key={d}
              role="radio"
              aria-checked={on}
              disabled={score === undefined && !far}
              aria-disabled={far || undefined}
              aria-label={score === undefined ? longDate(d) : `${d === today ? 'Avui, ' : ''}${longDate(d)}: ${score}`}
              onClick={() => (far ? setTooFar(true) : onChange(d))}
              style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
              className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-inner border-2 leading-none ${on ? 'border-primary bg-primary-soft' : 'border-transparent'} ${score === undefined ? 'text-muted opacity-40' : 'font-bold text-ink'}`}
            >
              <span className={`num text-body leading-none ${d === today ? 'underline decoration-2 underline-offset-4' : ''}`}>{i + 1}</span>
              {score !== undefined && <span className="mt-0.5 h-1.5 w-5 rounded-full" style={{ background: BAND_INK[bandOf(score)] }} />}
            </button>
          )
        })}
      </div>
      <AnimatePresence>
        {tooFar && (
          <motion.p
            role="status"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="absolute inset-x-1 bottom-1 flex items-center gap-2 rounded-inner bg-ink px-3 py-2.5 text-caption font-bold text-surface shadow-soft"
          >
            <Info size={20} strokeWidth={2.4} className="shrink-0" aria-hidden="true" />
            Com a molt, 3 mesos endavant
          </motion.p>
        )}
      </AnimatePresence>
      </div>
    </div>
  )
}
