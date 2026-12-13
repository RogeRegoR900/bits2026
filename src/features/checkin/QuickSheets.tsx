import { Check, Thermometer, Trash2, TriangleAlert, X } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'motion/react'
import { useRef, useState, type ReactNode } from 'react'
import { SYMPTOMS, symptomByKey, type SymptomKey } from '../../core/catalog'
import { db, type Episode } from '../../core/db'
import { SheetHero } from '../../ui/SheetHero'
import { addEpisode, toggleFever, deleteEpisodes, endEpisodes, recentEpisodes, SAME_EPISODE_MINUTES, updateEpisodeGroup } from '../../core/diary/actions'
import { hoursSince } from '../../core/diary/day'
import { localDay } from '../../core/diary/day'
import { EPISODE_INTENSITY, episodeLabel, STARTED_AGO } from '../../core/diary/options'
import { Sheet } from '../../ui/Sheet'
import { ReadAloudButton } from '../../ui/ReadAloud'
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

/** El full que obre cada botó del +, només per mirar-lo: el tutorial l'ensenya en petit. */
export function QuickPreview({ kind }: { kind: 'hub' | 'symptom' | 'expense' }) {
  const none = () => {}
  return (
    <>
      <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-track" />
      <div className="mb-4 flex items-center justify-between gap-4">
        <p className="min-w-0 flex-1 truncate text-headline font-bold">{TITLES[kind]}</p>
        <ReadAloudButton flat />
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-bg text-ink">
          <X size={22} strokeWidth={2.4} aria-hidden="true" />
        </span>
      </div>
      {kind === 'hub' && <CheckinForm date={localDay()} onDone={none} />}
      {kind === 'symptom' && <EpisodeForm relapse={false} date={localDay()} onDone={none} onOpen={none} />}
      {kind === 'expense' && <ExpenseForm onDone={none} />}
    </>
  )
}

interface FormProps {
  date: string
  onDone: () => void
}

/**
 * «Tinc febre»: un toc l'anota per a aquell dia (un altre la treu). No és un símptoma de l'EM: el model
 * la compta com a regla fixa (puja la temperatura del cos, com la calor) avui i demà.
 */
function FeverButton({ date }: { date: string }) {
  const on = useLiveQuery(async () => (await db.entries.where('date').equals(date).toArray()).some((e) => e.kind === 'fever'), [date]) ?? false
  return (
    <motion.button
      whileTap={TAP}
      aria-pressed={on}
      onClick={() => toggleFever(date)}
      className={`mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full border-2 font-bold ${on ? 'border-danger bg-danger-soft text-danger' : 'border-line bg-surface text-ink'}`}
    >
      <Thermometer size={22} strokeWidth={2.3} aria-hidden="true" />
      {on ? 'Febre anotada: toca per treure-la' : 'Tinc febre o una infecció'}
    </motion.button>
  )
}

const episodeIconOf = (type: string) => (type === 'brot' ? TriangleAlert : (symptomByKey[type as SymptomKey]?.icon ?? TriangleAlert))
const clockOf = (stamp: string) => stamp.slice(11, 16)
const lastedText = (hrs: number) => (hrs >= 36 ? `${Math.round(hrs / 24)} dies` : `${Math.max(1, Math.round(hrs))} h`)

/** Esborrar demana dos tocs: no es pot desfer. */
function DeleteButton({ label, onDelete }: { label: string; onDelete: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <button onClick={() => (sure ? onDelete() : setSure(true))} className={`mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full font-bold ${sure ? 'bg-danger text-surface' : 'bg-danger-soft text-danger'}`}>
      <Trash2 size={22} strokeWidth={2.3} aria-hidden="true" />
      {sure ? 'Toca per esborrar-ho' : label}
    </button>
  )
}

/**
 * Fitxa d'un episodi del gràfic: es veu i s'edita al mateix lloc. Si va tenir diversos símptomes
 * (registrats alhora), és un sol episodi: es poden treure o afegir símptomes sense crear-ne un altre.
 */
export function EpisodeEdit({ group, onClose }: { group?: Episode[]; onClose: () => void }) {
  const single = group?.length === 1 ? group[0] : undefined
  return (
    <Sheet open={!!group?.length} title={single ? episodeLabel(single.type) : 'Episodi'} onClose={onClose}>
      {group && group.length > 0 && <EpisodeForm key={group.map((e) => e.id).join()} relapse={group.every((e) => e.type === 'brot')} date={group[0].start.slice(0, 10)} group={group} onDone={onClose} onOpen={() => {}} />}
    </Sheet>
  )
}

function EpisodeHero({ group }: { group: Episode[] }) {
  const lead = [...group].sort((a, b) => b.intensity - a.intensity)[0]
  const ongoing = group.some((e) => e.ongoing)
  const hrs = lead.end ? (Date.parse(lead.end) - Date.parse(lead.start)) / 3_600_000 : hoursSince(lead.start)
  return (
    <SheetHero
      icon={episodeIconOf(lead.type)}
      round={false}
      bg="var(--color-danger-soft)"
      fg="var(--color-danger)"
      card="var(--color-danger-card)"
      title={ongoing ? `En curs, fa ${lastedText(hrs)}` : lead.end ? `Va durar ${lastedText(hrs)}` : 'Episodi'}
      sub={group.length > 1 ? `${group.length} símptomes alhora` : undefined}
      value={clockOf(lead.start)}
    >
      {ongoing && (
        <button onClick={() => endEpisodes(group.map((e) => e.id!))} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-surface font-bold text-ink shadow-soft">
          <Check size={22} strokeWidth={2.6} aria-hidden="true" />
          Ja ha passat
        </button>
      )}
    </SheetHero>
  )
}

function EpisodeForm({ relapse, date, onDone, onOpen, group }: FormProps & { relapse: boolean; onOpen: (s: SheetState) => void; group?: Episode[] }) {
  const editing = !!group
  const [picked, setPicked] = useState<string[]>(() => group?.map((e) => e.type).filter((t) => t !== 'brot') ?? [])
  const [intensity, setIntensity] = useState(() => (group ? Math.max(...group.map((e) => e.intensity)) : 3))
  const [ago, setAgo] = useState(0)
  const [note, setNote] = useState(() => group?.find((e) => e.note)?.note ?? '')
  const isToday = date === localDay() && !editing
  const canSave = relapse || picked.length > 0
  const recent = useLiveQuery(() => (editing ? [] : recentEpisodes(date, ago)), [date, ago, editing]) ?? []
  const types = relapse ? ['brot'] : [...picked, ...(group?.some((e) => e.type === 'brot') ? ['brot'] : [])]
  const repeated = types.filter((t) => recent.some((e) => e.type === t))
  return (
    <>
      {group && <EpisodeHero group={group} />}
      {relapse ? (
        <p className="flex gap-3 rounded-card bg-danger-card p-4 text-caption leading-snug text-ink">
          <TriangleAlert size={22} strokeWidth={2.2} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
          <span>
            Si els símptomes duren <b>més de 24 hores</b>, pot ser un brot i cal que ho miri el teu equip clínic. L’app t’ho recordarà.
          </span>
        </p>
      ) : (
        <>
          <Label>{editing ? 'Què vas notar? Toca per treure’n o afegir-ne' : 'Pots triar-ne més d’un'}</Label>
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
          if (group) {
            await updateEpisodeGroup(group, { types, intensity, note })
            return onDone()
          }
          for (const [i, type] of types.entries()) await addEpisode({ type, intensity, date, startedMinutesAgo: ago, note: i === 0 ? note : undefined })
          onDone()
        }}
      >
        {!canSave ? 'Tria almenys un símptoma' : editing ? 'Desa els canvis' : repeated.length === types.length ? 'Actualitza' : 'Desa'}
      </Save>
      {group && (
        <DeleteButton
          label="Esborra l’episodi"
          onDelete={async () => {
            await deleteEpisodes(group.map((e) => e.id!))
            onDone()
          }}
        />
      )}
      {!relapse && !editing && (
        <>
          <FeverButton date={date} />
          <button onClick={() => onOpen({ kind: 'relapse' })} className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full font-bold text-danger">
            <TriangleAlert size={22} strokeWidth={2.4} aria-hidden="true" />
            Crec que és un brot
          </button>
        </>
      )}
    </>
  )
}
