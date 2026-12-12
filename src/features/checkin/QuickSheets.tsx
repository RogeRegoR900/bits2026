import { Check, Frown, Meh, Minus, Plus, Smile, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'motion/react'
import { useRef, useState, type ReactNode } from 'react'
import { SYMPTOMS } from '../../core/catalog'
import { addEntry, addEpisode, recentEpisodes, SAME_EPISODE_MINUTES } from '../../core/diary/actions'
import { localDay } from '../../core/diary/day'
import {
  ACTIVITY_INTENSITY,
  ACTIVITY_MINUTES,
  ACTIVITY_TYPES,
  EPISODE_INTENSITY,
  episodeLabel,
  halfHour,
  FATIGUE_LEVELS,
  DEFAULT_SLEEP_HOURS,
  SLEEP_PRESETS,
  SLEEP_QUALITY,
  STARTED_AGO,
  STRESS_LEVELS,
  levelIndex,
  type Level,
} from '../../core/diary/options'
import { LevelBars } from '../../ui/LevelBars'
import { Sheet } from '../../ui/Sheet'
import { type SheetKind, type SheetState } from './hub'
import { CheckinForm } from './CheckinForm'
import { AidEdit, AidForm, ExpenseForm } from '../costs/CostSheets'

const TITLES: Record<SheetKind, string> = {
  hub: 'Com estàs?',
  sleep: 'Com has dormit?',
  activity: 'Activitat feta',
  stress: 'Com tens l’estrès?',
  fatigue: 'Quanta fatiga tens?',
  symptom: 'Què notes?',
  relapse: 'Crec que tinc un brot',
  expense: 'Nova despesa',
  aid: 'Ajut o beca',
  aidEdit: 'Ajut',
}

/** Pastilla seleccionable, amb el «triat» comú de l'app: contorn fort i fons suau. No canvia de mida en triar-la. */
function Choice({ on, onClick, children, className = '' }: { on: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <motion.button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      whileTap={{ scale: 0.96 }}
      className={`inline-flex min-h-12 items-center gap-2 rounded-full border-2 px-4 py-2 text-left text-body font-bold transition-colors ${
        on ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-ink'
      } ${className}`}
    >
      {children}
    </motion.button>
  )
}

const Label = ({ children }: { children: ReactNode }) => <p className="mb-2 mt-5 text-caption font-bold text-muted">{children}</p>
/** Mentre desa ignora els tocs repetits, per no crear registres duplicats. */
function Save({ onClick, children = 'Desa', disabled }: { onClick: () => void | Promise<void>; children?: ReactNode; disabled?: boolean }) {
  const busy = useRef(false)
  const save = async () => {
    if (busy.current) return
    busy.current = true
    try {
      await onClick()
    } finally {
      busy.current = false
    }
  }
  return (
    // Sempre a la vista, encara que el full sigui més llarg que la pantalla.
    <div className="sticky bottom-0 z-10 -mx-5 mt-3 bg-surface px-5 py-3">
      <motion.button whileTap={{ scale: 0.97 }} disabled={disabled} onClick={save} className="min-h-14 w-full rounded-full bg-primary text-title font-bold text-surface disabled:bg-track disabled:text-muted">
        {children}
      </motion.button>
    </div>
  )
}

/** Cinc nivells: un toc i queda desat. */
function LevelScale({ levels, onPick }: { levels: Level[]; onPick: (v: number) => void }) {
  return (
    <div className="grid gap-2">
      {levels.map((l, i) => (
        <motion.button
          key={l.value}
          onClick={() => onPick(l.value)}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.04 }}
          whileTap={{ scale: 0.97 }}
          className="flex min-h-14 items-center gap-4 rounded-card bg-bg px-4 text-left text-title font-bold text-ink"
        >
          <LevelBars level={levelIndex(l.value)} />
          {l.label}
        </motion.button>
      ))}
    </div>
  )
}

export function QuickSheet({ state, date, onClose, onOpen }: { state: SheetState | null; date: string; onClose: () => void; onOpen: (s: SheetState) => void }) {
  // Un cop desat, el títol ja no pregunta. Es guarda per a quin full, i el següent torna a començar.
  const [savedFor, setSavedFor] = useState<SheetState | null>(null)
  return (
    <Sheet open={!!state} title={!state ? '' : savedFor === state ? 'Desat' : state.asked ? 'Com estàs ara?' : TITLES[state.kind]} onClose={onClose}>
      {state?.kind === 'hub' && <CheckinForm date={date} asked={state.asked} onSkip={state.asked ? onClose : undefined} onDone={onClose} onSaved={() => setSavedFor(state)} />}
      {state?.kind === 'sleep' && <SleepForm date={date} onDone={onClose} />}
      {state?.kind === 'activity' && <ActivityForm date={date} onDone={onClose} />}
      {(state?.kind === 'stress' || state?.kind === 'fatigue') && <ScaleForm kind={state.kind} initialScope={state.scope} date={date} onDone={onClose} />}
      {(state?.kind === 'symptom' || state?.kind === 'relapse') && <EpisodeForm relapse={state.kind === 'relapse'} date={date} onDone={onClose} onOpen={onOpen} />}
      {state?.kind === 'expense' && <ExpenseForm onDone={onClose} />}
      {state?.kind === 'aid' && <AidForm initialKind={state.aidKind} onDone={onClose} />}
      {state?.kind === 'aidEdit' && state.id !== undefined && <AidEdit id={state.id} onDone={onClose} />}
    </Sheet>
  )
}

interface FormProps {
  date: string
  onDone: () => void
}

const QUALITY_ICON: Record<string, LucideIcon> = { descansat: Smile, normal: Meh, cansat: Frown }

function SleepForm({ date, onDone }: FormProps) {
  const [hours, setHours] = useState(DEFAULT_SLEEP_HOURS)
  const [quality, setQuality] = useState<string>('normal')
  return (
    <>
      <Label>Hores dormides</Label>
      <div className="flex items-center justify-between gap-3 rounded-card bg-bg p-2">
        <button aria-label="Mitja hora menys" onClick={() => setHours((h) => Math.max(0, halfHour(h - 0.5)))} className="grid size-14 place-items-center rounded-full bg-surface text-ink shadow-soft">
          <Minus size={22} strokeWidth={2.6} aria-hidden="true" />
        </button>
        <motion.output key={hours} initial={{ scale: 0.85, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className="num text-display tabular-nums" aria-live="polite">
          {hours.toString().replace('.', ',')} h
        </motion.output>
        <button aria-label="Mitja hora més" onClick={() => setHours((h) => Math.min(14, halfHour(h + 0.5)))} className="grid size-14 place-items-center rounded-full bg-surface text-ink shadow-soft">
          <Plus size={22} strokeWidth={2.6} aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-5 gap-2">
        {SLEEP_PRESETS.map((h) => (
          <Choice key={h} on={hours === h} onClick={() => setHours(h)} className="justify-center px-0">
            {h} h
          </Choice>
        ))}
      </div>
      <Label>Com t'has llevat?</Label>
      <div className="grid grid-cols-3 gap-2">
        {SLEEP_QUALITY.map((q) => {
          const Icon = QUALITY_ICON[q.value]
          const on = quality === q.value
          return (
            <motion.button
              key={q.value}
              aria-pressed={on}
              whileTap={{ scale: 0.96 }}
              onClick={() => setQuality(q.value)}
              className={`flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-card border-2 px-2 text-center text-caption font-bold transition-colors ${on ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-muted'}`}
            >
              <Icon size={28} strokeWidth={2} className={on ? 'text-primary' : ''} aria-hidden="true" />
              {q.label}
            </motion.button>
          )
        })}
      </div>
      <Save
        onClick={async () => {
          await addEntry({ date, kind: 'sleep', value: hours, extra: quality })
          onDone()
        }}
      />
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
        {ACTIVITY_TYPES.map((t) => (
          <Choice key={t} on={type === t} onClick={() => setType(t)}>
            {t}
          </Choice>
        ))}
      </div>
      <Label>Quanta estona?</Label>
      <div className="grid grid-cols-3 gap-2">
        {ACTIVITY_MINUTES.map((m) => (
          <Choice key={m} on={minutes === m} onClick={() => setMinutes(m)} className="justify-center">
            {m} min
          </Choice>
        ))}
      </div>
      <Label>Quin esforç?</Label>
      <div className="grid gap-2">
        {ACTIVITY_INTENSITY.map((i) => {
          const on = intensity === i.value
          return (
            <motion.button
              key={i.value}
              aria-pressed={on}
              whileTap={{ scale: 0.98 }}
              onClick={() => setIntensity(i.value)}
              className={`flex min-h-14 items-center gap-3 rounded-card border-2 px-4 py-2 text-left transition-colors ${on ? 'border-primary bg-primary-soft' : 'border-line bg-surface'}`}
            >
              <LevelBars level={i.value + 1} />
              <span>
                <span className="block font-bold text-ink">{i.label}</span>
                <span className="block text-caption text-muted">{i.hint}</span>
              </span>
              {on && <Check size={22} strokeWidth={3} className="ml-auto text-primary" aria-hidden="true" />}
            </motion.button>
          )
        })}
      </div>
      <Save
        onClick={async () => {
          await addEntry({ date, kind: 'activity', value: intensity, minutes, extra: type })
          onDone()
        }}
      />
    </>
  )
}

function ScaleForm({ kind, initialScope, date, onDone }: FormProps & { kind: 'stress' | 'fatigue'; initialScope?: 'moment' | 'dia' }) {
  const [scope, setScope] = useState<'moment' | 'dia'>(initialScope ?? 'moment')
  const levels = kind === 'stress' ? STRESS_LEVELS : FATIGUE_LEVELS
  return (
    <>
      <div role="tablist" aria-label="Quan" className="mb-4 flex gap-0.5 rounded-card bg-track p-1">
        {(['moment', 'dia'] as const).map((s) => (
          <button key={s} role="tab" aria-selected={scope === s} onClick={() => setScope(s)} className={`relative min-h-12 flex-1 rounded-card text-caption font-bold ${scope === s ? 'text-ink' : 'text-muted'}`}>
            {scope === s && <motion.span layoutId="scope-pill" className="absolute inset-0 rounded-card bg-surface shadow-soft" />}
            <span className="relative">{s === 'moment' ? 'Ara mateix' : 'De tot el dia'}</span>
          </button>
        ))}
      </div>
      <LevelScale
        levels={levels}
        onPick={async (value) => {
          await addEntry({ date, kind, value, extra: scope })
          onDone()
        }}
      />
    </>
  )
}

function EpisodeForm({ relapse, date, onDone, onOpen }: FormProps & { relapse: boolean; onOpen: (s: SheetState) => void }) {
  const [picked, setPicked] = useState<string[]>([])
  const [intensity, setIntensity] = useState(3)
  const [ago, setAgo] = useState(0)
  const [note, setNote] = useState('')
  const isToday = date === localDay()
  const canSave = relapse || picked.length > 0
  const recent = useLiveQuery(() => recentEpisodes(date, ago), [date, ago]) ?? []
  const types = relapse ? ['brot'] : picked
  const repeated = types.filter((t) => recent.some((e) => e.type === t))
  return (
    <>
      {relapse ? (
        <p className="flex gap-3 rounded-card bg-danger-card p-4 text-caption leading-snug text-ink">
          <TriangleAlert size={22} strokeWidth={2.2} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
          <span>
            Si els símptomes duren <b>més de 24 hores</b>, pot ser un brot i cal que ho miri el teu equip clínic. L'app t'ho recordarà.
          </span>
        </p>
      ) : (
        <>
          <Label>Pots triar-ne més d'un</Label>
          <div className="grid grid-cols-2 gap-2">
            {SYMPTOMS.map((s) => {
              const on = picked.includes(s.key)
              const Icon = s.icon
              return (
                <motion.button
                  key={s.key}
                  aria-pressed={on}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setPicked(on ? picked.filter((x) => x !== s.key) : [...picked, s.key])}
                  className={`flex min-h-14 items-center gap-2.5 rounded-card border-2 px-3 text-left text-caption font-bold transition-colors ${on ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-ink'}`}
                >
                  <Icon size={22} strokeWidth={2.2} className={on ? 'text-primary' : 'text-muted'} aria-hidden="true" />
                  {s.label}
                </motion.button>
              )
            })}
          </div>
        </>
      )}
      <Label>Com de fort és?</Label>
      <div className="grid grid-cols-3 gap-2">
        {EPISODE_INTENSITY.map((i) => (
          <Choice key={i.value} on={intensity === i.value} onClick={() => setIntensity(i.value)} className="justify-center">
            {i.label}
          </Choice>
        ))}
      </div>
      {isToday && (
        <>
          <Label>Quan ha començat?</Label>
          <div className="flex flex-wrap gap-2">
            {STARTED_AGO.map((s) => (
              <Choice key={s.minutes} on={ago === s.minutes} onClick={() => setAgo(s.minutes)}>
                {s.label}
              </Choice>
            ))}
          </div>
        </>
      )}
      <Label>Nota (opcional)</Label>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder="Per exemple: ull esquerre, em passa quan em dutxo"
        className="w-full rounded-card border-2 border-line bg-surface p-3 text-body text-ink placeholder:text-muted"
      />
      {repeated.length > 0 && (
        <p role="status" className="mt-4 rounded-card bg-primary-soft p-3 text-caption font-bold text-ink">
          Ja registrat fa {SAME_EPISODE_MINUTES} minuts o menys: {repeated.map(episodeLabel).join(', ')}. S’actualitzarà, no se’n crearà un altre.
        </p>
      )}
      <Save
        disabled={!canSave}
        onClick={async () => {
          if (!canSave) return
          for (const [i, type] of types.entries()) await addEpisode({ type, intensity, date, startedMinutesAgo: ago, note: i === 0 ? note : undefined })
          onDone()
        }}
      >
        {!canSave ? 'Tria almenys un símptoma' : repeated.length === types.length ? 'Actualitza' : 'Desa'}
      </Save>
      {!relapse && (
        <button onClick={() => onOpen({ kind: 'relapse' })} className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full font-bold text-danger">
          <TriangleAlert size={22} strokeWidth={2.4} aria-hidden="true" />
          Crec que és un brot
        </button>
      )}
    </>
  )
}
