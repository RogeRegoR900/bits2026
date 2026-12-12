import { useLiveQuery } from 'dexie-react-hooks'
import { FileText } from 'lucide-react'
import { useState } from 'react'
import { db } from '../../core/db'
import { localDay } from '../../core/diary/day'
import { addDays } from '../../core/predictor'
import { Button } from '../../ui/kit'
import { Sheet } from '../../ui/Sheet'
import type { ReportRange } from './reportData'

const PRESETS = [
  { label: '1 mes', days: 30 },
  { label: '3 mesos', days: 91 },
  { label: '6 mesos', days: 182 },
]

/**
 * Abans de fer el PDF cal dir de quin dia a quin dia: el metge només veu aquell període.
 * No hi ha cap període triat per defecte, a posta.
 */
export function RangePicker({ open, consented, onClose, onConfirm }: { open: boolean; consented: boolean; onClose: () => void; onConfirm: (r: ReportRange) => void }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const today = localDay()
  const valid = !!from && !!to && from <= to && to <= today
  const days = useLiveQuery(async () => (valid ? { from, to, n: (await db.checkins.toArray()).filter((c) => c.date >= from && c.date <= to).length } : null), [from, to, valid])
  const count = days && days.from === from && days.to === to ? days.n : null
  // Un botó apagat sense explicació sembla espatllat: sempre es diu què falta.
  const hint = !from && !to ? ''
    : !from ? 'Falta la data «Des del».'
    : !to ? 'Falta la data «Fins al».'
    : from > today || to > today ? 'No pots triar dies que encara no han arribat.'
    : from > to ? '«Des del» ha de ser abans de «Fins al».'
    : count === null ? ''
    : count === 0 ? 'No hi ha cap dia anotat en aquest període.'
    : count === 1 ? '1 dia anotat.'
    : `${count} dies anotats.`
  // El cas més habitual és «des d'aquell dia fins avui»: així n'hi ha prou amb triar una data.
  const pickFrom = (v: string) => {
    setFrom(v)
    if (v && !to) setTo(today)
  }

  const field = (label: string, value: string, set: (v: string) => void, min?: string, max = today) => (
    <label className="flex min-w-0 flex-[1_1_13rem] flex-col gap-1 text-caption font-bold text-muted">
      {label}
      <input type="date" value={value} min={min} max={max} onChange={(e) => set(e.target.value)} className="min-h-[max(48px,var(--spacing)*12)] w-full min-w-0 appearance-none rounded-inner border-2 border-line bg-surface px-2 text-body text-ink" />
    </label>
  )

  return (
    <Sheet open={open} title="Quins dies vols incloure?" onClose={onClose}>
      <p className="text-body leading-snug">El metge només veurà les dades d’aquests dies.</p>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {PRESETS.map((p) => {
          const start = addDays(today, -(p.days - 1))
          const on = from === start && to === today
          return (
            <button
              key={p.label}
              aria-pressed={on}
              onClick={() => {
                setFrom(start)
                setTo(today)
              }}
              className={`min-h-12 rounded-full text-body font-bold ${on ? 'bg-primary text-white' : 'bg-bg text-ink'}`}
            >
              {p.label}
            </button>
          )
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        {field('Des del', from, pickFrom, undefined, to || today)}
        {field('Fins al', to, setTo, from || undefined)}
      </div>
      <p className="mt-3 min-h-6 text-caption text-muted" aria-live="polite">
        {hint}
      </p>
      {!consented && <p className="mt-2 text-caption leading-snug text-muted">L’informe no s’envia sol: tu decideixes si el comparteixes. Pots retirar aquest permís a Ajustos.</p>}
      <div className="mt-4">
        <Button onClick={() => onConfirm({ from, to })} disabled={!valid || !count} icon={FileText}>
          {consented ? 'Genera el PDF' : 'Accepto i genero el PDF'}
        </Button>
      </div>
    </Sheet>
  )
}
