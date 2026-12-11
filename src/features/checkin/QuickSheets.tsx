import { useState, type ReactNode } from 'react'
import { addEntry, addEpisode } from '../../core/diary/actions'
import { localDay } from '../../core/diary/day'
import {
  ACTIVITY_INTENSITY,
  ACTIVITY_MINUTES,
  ACTIVITY_TYPES,
  EPISODE_INTENSITY,
  FATIGUE_LEVELS,
  SLEEP_PRESETS,
  SLEEP_QUALITY,
  STARTED_AGO,
  STRESS_LEVELS,
  SYMPTOMS,
  type Level,
} from '../../core/diary/options'
import { Sheet } from '../../ui/Sheet'

export type SheetKind = 'sleep' | 'activity' | 'stress' | 'fatigue' | 'symptom' | 'relapse'
export interface SheetState {
  kind: SheetKind
  /** Per a estrès i fatiga: anotació d'un moment o resum de tot el dia (abans d'anar a dormir). */
  scope?: 'moment' | 'dia'
}

const TITLES: Record<SheetKind, string> = {
  sleep: 'Com has dormit?',
  activity: 'Has fet activitat',
  stress: 'Com d’estressat estàs?',
  fatigue: 'Quanta fatiga tens?',
  symptom: 'Què notes?',
  relapse: 'Crec que tinc un brot',
}

/** Botó gran seleccionable. El seleccionat es distingeix per fons i per ✓, no només per color. */
function Choice({ on, onClick, children, className = '' }: { on: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-14 rounded-2xl border-2 px-4 py-2 text-left text-lg font-medium transition active:scale-[0.98] ${
        on ? 'border-orange-600 bg-orange-600 text-white' : 'border-gray-300 dark:border-gray-700'
      } ${className}`}
    >
      {on && <span aria-hidden="true">✓ </span>}
      {children}
    </button>
  )
}

const Label = ({ children }: { children: ReactNode }) => <p className="mb-2 mt-5 text-sm font-semibold uppercase tracking-wide text-gray-500">{children}</p>
const Save = ({ onClick, children = 'Desa' }: { onClick: () => void; children?: ReactNode }) => (
  <button onClick={onClick} className="mt-6 min-h-16 w-full rounded-2xl bg-gray-900 text-xl font-bold text-white dark:bg-white dark:text-gray-900">
    {children}
  </button>
)

function LevelScale({ levels, onPick }: { levels: Level[]; onPick: (v: number) => void }) {
  return (
    <div className="grid gap-2">
      {levels.map((l) => (
        <button
          key={l.value}
          onClick={() => onPick(l.value)}
          className="flex min-h-16 items-center gap-4 rounded-2xl border-2 border-gray-300 px-4 text-left text-lg font-medium transition active:scale-[0.98] active:bg-orange-100 dark:border-gray-700 dark:active:bg-orange-950"
        >
          <span className="text-3xl" aria-hidden="true">{l.face}</span>
          {l.label}
        </button>
      ))}
    </div>
  )
}

export function QuickSheet({ state, date, onClose }: { state: SheetState | null; date: string; onClose: () => void }) {
  return (
    <Sheet open={!!state} title={state ? TITLES[state.kind] : ''} onClose={onClose}>
      {state?.kind === 'sleep' && <SleepForm date={date} onDone={onClose} />}
      {state?.kind === 'activity' && <ActivityForm date={date} onDone={onClose} />}
      {(state?.kind === 'stress' || state?.kind === 'fatigue') && <ScaleForm kind={state.kind} initialScope={state.scope} date={date} onDone={onClose} />}
      {(state?.kind === 'symptom' || state?.kind === 'relapse') && <EpisodeForm relapse={state.kind === 'relapse'} date={date} onDone={onClose} />}
    </Sheet>
  )
}

interface FormProps {
  date: string
  onDone: () => void
}

function SleepForm({ date, onDone }: FormProps) {
  const [hours, setHours] = useState(7)
  const [quality, setQuality] = useState('normal')
  return (
    <>
      <Label>Hores dormides</Label>
      <div className="flex items-center justify-between gap-3">
        <button aria-label="Mitja hora menys" onClick={() => setHours((h) => Math.max(0, h - 0.5))} className="size-16 rounded-2xl border-2 border-gray-300 text-3xl dark:border-gray-700">−</button>
        <output className="text-5xl font-bold tabular-nums" aria-live="polite">{hours.toString().replace('.', ',')} h</output>
        <button aria-label="Mitja hora més" onClick={() => setHours((h) => Math.min(14, h + 0.5))} className="size-16 rounded-2xl border-2 border-gray-300 text-3xl dark:border-gray-700">+</button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {SLEEP_PRESETS.map((h) => (
          <Choice key={h} on={hours === h} onClick={() => setHours(h)}>{h} h</Choice>
        ))}
      </div>
      <Label>Com t'has llevat?</Label>
      <div className="grid gap-2">
        {SLEEP_QUALITY.map((q) => (
          <Choice key={q.value} on={quality === q.value} onClick={() => setQuality(q.value)}>
            <span aria-hidden="true">{q.face} </span>{q.label}
          </Choice>
        ))}
      </div>
      <Save onClick={async () => { await addEntry({ date, kind: 'sleep', value: hours, extra: quality }); onDone() }} />
    </>
  )
}

function ActivityForm({ date, onDone }: FormProps) {
  const [type, setType] = useState(ACTIVITY_TYPES[0])
  const [minutes, setMinutes] = useState(30)
  const [intensity, setIntensity] = useState(2)
  return (
    <>
      <Label>Què has fet?</Label>
      <div className="flex flex-wrap gap-2">
        {ACTIVITY_TYPES.map((t) => <Choice key={t} on={type === t} onClick={() => setType(t)}>{t}</Choice>)}
      </div>
      <Label>Quanta estona?</Label>
      <div className="flex flex-wrap gap-2">
        {ACTIVITY_MINUTES.map((m) => <Choice key={m} on={minutes === m} onClick={() => setMinutes(m)}>{m} min</Choice>)}
      </div>
      <Label>Quin esforç?</Label>
      <div className="grid gap-2">
        {ACTIVITY_INTENSITY.map((i) => (
          <Choice key={i.value} on={intensity === i.value} onClick={() => setIntensity(i.value)}>
            {i.label}
            <span className="block text-sm font-normal opacity-80">{i.hint}</span>
          </Choice>
        ))}
      </div>
      <Save onClick={async () => { await addEntry({ date, kind: 'activity', value: intensity, minutes, extra: type }); onDone() }} />
    </>
  )
}

function ScaleForm({ kind, initialScope, date, onDone }: FormProps & { kind: 'stress' | 'fatigue'; initialScope?: 'moment' | 'dia' }) {
  const [scope, setScope] = useState<'moment' | 'dia'>(initialScope ?? 'moment')
  const levels = kind === 'stress' ? STRESS_LEVELS : FATIGUE_LEVELS
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-2">
        <Choice on={scope === 'moment'} onClick={() => setScope('moment')}>Ara mateix</Choice>
        <Choice on={scope === 'dia'} onClick={() => setScope('dia')}>De tot el dia</Choice>
      </div>
      <LevelScale levels={levels} onPick={async (value) => { await addEntry({ date, kind, value, extra: scope }); onDone() }} />
    </>
  )
}

function EpisodeForm({ relapse, date, onDone }: FormProps & { relapse: boolean }) {
  const [picked, setPicked] = useState<string[]>([])
  const [intensity, setIntensity] = useState(3)
  const [ago, setAgo] = useState(0)
  const [note, setNote] = useState('')
  const isToday = date === localDay()
  const canSave = relapse || picked.length > 0
  return (
    <>
      {relapse ? (
        <p className="rounded-2xl bg-orange-50 p-4 text-base dark:bg-orange-950">
          Si els símptomes duren <strong>més de 24 hores</strong>, pot ser un brot real i cal que ho vegi el teu equip clínic. L'app t'ho recordarà.
        </p>
      ) : (
        <>
          <Label>Pots triar-ne més d'un</Label>
          <div className="flex flex-wrap gap-2">
            {SYMPTOMS.map((s) => (
              <Choice key={s} on={picked.includes(s)} onClick={() => setPicked(picked.includes(s) ? picked.filter((x) => x !== s) : [...picked, s])}>{s}</Choice>
            ))}
          </div>
        </>
      )}
      <Label>Com de fort és?</Label>
      <div className="grid grid-cols-3 gap-2">
        {EPISODE_INTENSITY.map((i) => <Choice key={i.value} on={intensity === i.value} onClick={() => setIntensity(i.value)}>{i.label}</Choice>)}
      </div>
      {isToday && (
        <>
          <Label>Quan ha començat?</Label>
          <div className="flex flex-wrap gap-2">
            {STARTED_AGO.map((s) => <Choice key={s.minutes} on={ago === s.minutes} onClick={() => setAgo(s.minutes)}>{s.label}</Choice>)}
          </div>
        </>
      )}
      <Label>Nota (opcional)</Label>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder="Per exemple: ull esquerre, em passa quan em dutxo…"
        className="w-full rounded-2xl border-2 border-gray-300 bg-transparent p-3 text-lg dark:border-gray-700"
      />
      <Save
        onClick={async () => {
          if (!canSave) return
          const types = relapse ? ['brot'] : picked.map((p) => p.toLowerCase())
          for (const [i, type] of types.entries()) await addEpisode({ type, intensity, date, startedMinutesAgo: ago, note: i === 0 ? note : undefined })
          onDone()
        }}
      >
        {canSave ? 'Desa' : 'Tria almenys un símptoma'}
      </Save>
    </>
  )
}
