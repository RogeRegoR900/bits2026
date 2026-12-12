import { useLiveQuery } from 'dexie-react-hooks'
import { Check, CircleCheck, Trash2 } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { db } from '../../core/db'
import { deleteState, updateState } from '../../core/diary/actions'
import { bandOf, fatigueScore } from '../../core/predictor'
import { Sheet } from '../../ui/Sheet'
import { SheetHero } from '../../ui/SheetHero'
import { TAP } from '../../ui/motion'
import { FatigueGrid, STRESS, StressPicker } from './CheckinForm'

const TONE = {
  good: { bg: 'var(--color-good-soft)', fg: 'var(--color-good)', card: 'var(--color-good-card)' },
  warn: { bg: 'var(--color-warn-soft)', fg: 'var(--color-warn)', card: 'var(--color-warn-card)' },
  bad: { bg: 'var(--color-danger-soft)', fg: 'var(--color-danger)', card: 'var(--color-danger-card)' },
} as const

/**
 * Fitxa d'un «Com estic» (en tocar-lo al gràfic o a «Què m'afecta»): es veu i s'edita al mateix lloc,
 * sense crear-ne un de nou. `points`: quant pesa a l'hora que es mira.
 */
export function StateEdit({ id, points, onClose }: { id: number | null; points?: number; onClose: () => void }) {
  const data = useLiveQuery(async () => {
    if (id === null) return null
    const e = await db.entries.get(id)
    if (!e) return null
    const twin = (await db.entries.where('date').equals(e.date).toArray()).find((x) => x.kind === 'stress' && x.extra === 'moment' && Math.abs(Date.parse(x.at) - Date.parse(e.at)) <= 60_000)
    return { e, stress: twin?.value }
  }, [id])
  return (
    <Sheet open={id !== null && !!data} title={data ? `Com estaves a les ${data.e.at.slice(11, 16)}` : ''} onClose={onClose}>
      {data && <Form key={data.e.id} id={data.e.id!} fatigue={data.e.value} stress={data.stress} points={points} onDone={onClose} />}
    </Sheet>
  )
}

function Form({ id, fatigue: f0, stress: s0, points, onDone }: { id: number; fatigue: number; stress?: number; points?: number; onDone: () => void }) {
  const [fatigue, setFatigue] = useState(Math.max(1, Math.round(f0)))
  const [stress, setStress] = useState(s0 === undefined ? 5 : STRESS.reduce((b, x) => (Math.abs(x.value - s0) < Math.abs(b.value - s0) ? x : b)).value)
  const [sure, setSure] = useState(false)
  const score = fatigueScore(fatigue)
  const t = TONE[bandOf(score)]
  const changed = fatigue !== Math.max(1, Math.round(f0)) || (s0 !== undefined && stress !== s0) || s0 === undefined
  return (
    <div className="grid gap-1">
      <SheetHero
        icon={CircleCheck}
        round={false}
        bg={t.bg}
        fg={t.fg}
        card={t.card}
        title={`Fatiga ${fatigue} de 10`}
        sub={points !== undefined && Math.abs(points) >= 0.5 ? 'Punts que hi suma ara a la previsió' : 'La previsió parteix d’aquí'}
        value={points !== undefined && Math.abs(points) >= 0.5 ? `${points > 0 ? '+' : '−'}${Math.abs(Math.round(points))}` : undefined}
      />
      <p className="mb-2 mt-4 text-caption font-bold text-ink">Quanta fatiga tenies?</p>
      <FatigueGrid value={fatigue} onChange={setFatigue} />
      <p className="mb-2 mt-5 text-caption font-bold text-ink">En quin estat estaves?</p>
      <StressPicker value={stress} onChange={setStress} />
      <div className="sticky bottom-[calc(-1.25rem-env(safe-area-inset-bottom))] z-10 -mx-5 mt-4 bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3">
        <motion.button
          whileTap={TAP}
          disabled={!changed}
          onClick={async () => {
            await updateState(id, { fatigue, stress })
            onDone()
          }}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-title font-bold text-surface disabled:bg-track disabled:text-muted"
        >
          <Check size={22} strokeWidth={2.8} aria-hidden="true" />
          Desa els canvis
        </motion.button>
        <button
          onClick={async () => {
            if (!sure) return setSure(true)
            await deleteState(id)
            onDone()
          }}
          className={`mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-full font-bold ${sure ? 'bg-danger text-surface' : 'bg-danger-soft text-danger'}`}
        >
          <Trash2 size={22} strokeWidth={2.3} aria-hidden="true" />
          {sure ? 'Toca per esborrar-ho' : 'Esborra'}
        </button>
      </div>
    </div>
  )
}
