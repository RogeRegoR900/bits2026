import { TriangleAlert } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'motion/react'
import { useRef, useState, type ReactNode } from 'react'
import { SYMPTOMS } from '../../core/catalog'
import { addEpisode, recentEpisodes, SAME_EPISODE_MINUTES } from '../../core/diary/actions'
import { localDay } from '../../core/diary/day'
import { EPISODE_INTENSITY, episodeLabel, STARTED_AGO } from '../../core/diary/options'
import { Sheet } from '../../ui/Sheet'
import { type SheetKind, type SheetState } from './hub'
import { CheckinForm } from './CheckinForm'
import { AidEdit, AidForm, ExpenseForm } from '../costs/CostSheets'
import { TAP } from '../../ui/motion'

const TITLES: Record<SheetKind, string> = {
  hub: 'Com estàs?',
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
      whileTap={TAP}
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
    <div className="sticky bottom-[calc(-1.25rem-env(safe-area-inset-bottom))] z-10 -mx-5 mt-3 bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3">
      <motion.button whileTap={TAP} disabled={disabled} onClick={save} className="min-h-14 w-full rounded-full bg-primary text-title font-bold text-surface disabled:bg-track disabled:text-muted">
        {children}
      </motion.button>
    </div>
  )
}

export function QuickSheet({ state, date, onClose, onOpen }: { state: SheetState | null; date: string; onClose: () => void; onOpen: (s: SheetState) => void }) {
  // Un cop desat, el títol ja no pregunta. Es guarda per a quin full, i el següent torna a començar.
  const [savedFor, setSavedFor] = useState<SheetState | null>(null)
  return (
    <Sheet open={!!state} title={!state ? '' : savedFor === state ? 'Desat' : state.kind === 'hub' && date !== localDay() ? 'Com va anar?' : state.asked ? 'Com estàs ara?' : TITLES[state.kind]} onClose={onClose}>
      {state?.kind === 'hub' && <CheckinForm date={date} asked={state.asked} onSkip={state.asked ? onClose : undefined} onDone={onClose} onSaved={() => setSavedFor(state)} />}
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
            Si els símptomes duren <b>més de 24 hores</b>, pot ser un brot i cal que ho miri el teu equip clínic. L’app t’ho recordarà.
          </span>
        </p>
      ) : (
        <>
          <Label>Pots triar-ne més d’un</Label>
          <div className="grid grid-cols-2 gap-2">
            {SYMPTOMS.map((s) => {
              const on = picked.includes(s.key)
              const Icon = s.icon
              return (
                <motion.button
                  key={s.key}
                  aria-pressed={on}
                  whileTap={TAP}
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
