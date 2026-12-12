import { useLiveQuery } from 'dexie-react-hooks'
import {
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Coins,
  Footprints,
  Frown,
  HandCoins,
  Meh,
  Moon,
  PersonStanding,
  Smile,
  Thermometer,
  Trash2,
  TriangleAlert,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { Tired, Stressed } from '../../core/icons'
import { AnimatePresence, motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { HeaderCenter } from '../../app/HeaderSlot'
import { useQuick } from '../../app/QuickContext'
import { symptomByKey, type SymptomKey } from '../../core/catalog'
import { categoryByKey, eur } from '../../core/costs/categories'
import { expand } from '../../core/costs/hiddenCost'
import { db, type DiaryEntry, type Episode } from '../../core/db'
import { deleteEntry, deleteEpisode, endEpisode } from '../../core/diary/actions'
import { hoursSince, localDay, timeOf } from '../../core/diary/day'
import { episodeLabel } from '../../core/diary/options'
import { episodesOnDay, summarize } from '../../core/diary/summary'
import { addDays, bandOf, energyCurve, wellbeing } from '../../core/predictor'
import { HUB } from '../checkin/hub'
import { usePrediction } from '../prediction/usePrediction'
import { dayTone, pendingAid, type DayTone } from './data'

type Tone = 'good' | 'warn' | 'bad' | 'neutral'
const BUBBLE: Record<Tone, string> = {
  good: 'bg-good-soft text-good',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-danger-soft text-danger',
  neutral: 'bg-bg text-muted',
}
const FACE: Record<Exclude<DayTone, 'none'>, { icon: LucideIcon; label: string; cls: string }> = {
  good: { icon: Smile, label: 'Bon dia', cls: 'bg-good-soft text-good' },
  warn: { icon: Meh, label: 'Dia regular', cls: 'bg-warn-soft text-warn' },
  bad: { icon: Frown, label: 'Dia difícil', cls: 'bg-danger-soft text-danger' },
}
const level = (v: number): Tone => (v >= 7 ? 'bad' : v >= 5 ? 'warn' : 'good')
/** «Dimarts, 9 de des.»: cap a la capçalera també amb la lletra gran. */
const shortDate = (date: string) => {
  const s = new Date(`${date}T12:00`).toLocaleDateString('ca', { weekday: 'long', day: 'numeric', month: 'short' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}
const fmt = (n: number, d = 1) => n.toLocaleString('ca', { maximumFractionDigits: d })

interface Item {
  key: string
  /** Hora (HH:mm) o buit si no se sap (despeses, registres d'un altre dia). */
  time: string
  icon: LucideIcon
  tone: Tone
  title: string
  value?: ReactNode
  aid?: boolean
  onDelete?: () => void
  ongoing?: { id: number; hours: number }
}

function entryItem(e: DiaryEntry): Item {
  const base = { key: `e${e.id}`, time: e.retro ? '' : timeOf(e.at), onDelete: () => deleteEntry(e.id!) }
  switch (e.kind) {
    case 'sleep':
      return { ...base, icon: Moon, tone: e.value < 6 ? 'warn' : 'good', title: 'Son', value: `${fmt(e.value)} h` }
    case 'activity':
      return { ...base, icon: PersonStanding, tone: e.value === 4 ? 'warn' : 'good', title: e.extra ?? 'Activitat', value: `${e.minutes} min` }
    case 'stress':
      return { ...base, icon: Stressed, tone: level(e.value), title: 'Estrès', value: `${e.value}/10` }
    case 'fatigue':
      return { ...base, icon: Tired, tone: level(e.value), title: 'Fatiga', value: `${e.value}/10` }
  }
}

function duration(e: Episode) {
  if (!e.end) return undefined
  const h = (Date.parse(e.end) - Date.parse(e.start)) / 3_600_000
  return h >= 36 ? `${Math.round(h / 24)} dies` : `${Math.max(1, Math.round(h))} h`
}

const episodeItem = (e: Episode, date: string): Item => ({
  key: `p${e.id}`,
  time: e.start.slice(0, 10) === date ? timeOf(e.start) : '',
  icon: e.type === 'brot' ? TriangleAlert : (symptomByKey[e.type as SymptomKey]?.icon ?? TriangleAlert),
  tone: e.type === 'brot' || e.intensity >= 3 ? 'bad' : 'warn',
  title: episodeLabel(e.type),
  value: duration(e),
  onDelete: () => deleteEpisode(e.id!),
  ongoing: e.ongoing ? { id: e.id!, hours: Math.max(1, Math.round(hoursSince(e.start))) } : undefined,
})

/** Dades del dia: anotacions, episodis, despeses (també les recurrents), plans, meteo i rellotge. */
function useDay(date: string) {
  return useLiveQuery(async () => {
    const [entries, episodes, expenses, aids, plans, weather, wear, checkin] = await Promise.all([
      db.entries.where('date').equals(date).toArray(),
      db.episodes.toArray(),
      db.expenses.toArray(),
      db.aids.toArray(),
      db.plans.where('date').equals(date).toArray(),
      db.weather.where('hour').between(date, `${date}T99`).toArray(),
      db.wearable.get(date),
      db.checkins.get(date),
    ])
    const eps = episodesOnDay(date, episodes)
    const costs = expand(expenses, date).filter((o) => o.date === date)
    const notes = new Map(expenses.map((e) => [e.id, e.note]))
    return {
      entries,
      eps,
      costs: costs.map((o) => ({ ...o, note: notes.get(o.expenseId), aid: pendingAid(date, o.category, aids) })),
      plans,
      weather,
      wear,
      checkin,
      summary: summarize(date, entries, episodes),
    }
  }, [date])
}

function Tile({ icon: Icon, tone, value, unit, label }: { icon: LucideIcon; tone: Tone; value?: string; unit?: string; label: string }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-card bg-surface p-3 shadow-soft" role="group" aria-label={`${label}: ${value ?? 'sense dades'} ${unit ?? ''}`}>
      <span className={`grid size-9 place-items-center rounded-full ${BUBBLE[value === undefined ? 'neutral' : tone]}`}>
        <Icon size={22} strokeWidth={2.3} aria-hidden="true" />
      </span>
      <span className={`num text-headline leading-none ${value === undefined ? 'text-muted' : 'text-ink'}`} aria-hidden="true">
        {value ?? '–'}
        {value !== undefined && unit && <span className="ml-0.5 text-caption text-muted">{unit}</span>}
      </span>
    </div>
  )
}

function Pill({ icon: Icon, cls, children }: { icon: LucideIcon; cls: string; children: ReactNode }) {
  return (
    <span className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-caption font-bold ${cls}`}>
      <Icon size={22} strokeWidth={2.4} aria-hidden="true" />
      {children}
    </span>
  )
}

/** Previsió d'un dia que encara no ha arribat (fins a 7 dies vista). */
function ForecastPill({ date }: { date: string }) {
  const p = usePrediction()
  const weather = useLiveQuery(() => db.weather.where('hour').between(date, `${date}T99`).toArray(), [date])
  const pred = p?.week.find((w) => w.date === date)?.prediction
  if (!pred || !weather) return null
  const score = wellbeing(energyCurve(pred.risk, weather, 6, 24))
  const band = bandOf(score)
  const face = FACE[band]
  return (
    <Pill icon={face.icon} cls={face.cls}>
      Previst <span className="num">{score}</span>
    </Pill>
  )
}

export function DayView({ date, prediction, onBack, onDay }: { date: string; prediction?: { risk: number; hit: boolean }; onBack: () => void; onDay: (d: string) => void }) {
  const today = localDay()
  const quick = useQuick()
  const day = useDay(date)
  const [open, setOpen] = useState<string | null>(null)
  const past = date < today
  const future = date > today

  if (!day) return <div className="min-h-[60dvh]" />
  const { summary, checkin, wear, weather } = day
  const tone = past || date === today ? dayTone(checkin, day.eps) : 'none'

  const items: Item[] = [
    ...day.plans.map((p): Item => ({ key: `l${p.id}`, time: p.hour !== undefined ? `${String(p.hour).padStart(2, '0')}:00` : '', icon: CalendarClock, tone: 'neutral', title: p.title })),
    ...day.entries.map(entryItem),
    ...day.eps.map((e) => episodeItem(e, date)),
  ].sort((a, b) => (a.time || '99').localeCompare(b.time || '99'))
  const costItems: Item[] = day.costs.map((c, i) => ({
    key: `c${c.expenseId}-${i}`,
    time: '',
    icon: categoryByKey[c.category]?.icon ?? Coins,
    tone: 'neutral',
    title: c.note || categoryByKey[c.category]?.label || 'Despesa',
    value: eur(c.amount),
    aid: c.aid,
  }))
  const all = [...items, ...costItems]
  const spent = day.costs.reduce((s, c) => s + c.amount, 0)
  const pending = day.costs.filter((c) => c.aid).reduce((s, c) => s + c.amount, 0)

  const sleep = summary.sleep?.hours ?? checkin?.sleepHours
  const fatigue = summary.fatigue?.peak ?? checkin?.fatigue
  const stress = summary.stress?.value ?? checkin?.stress
  const temps = weather.map((h) => h.temp)
  const tiles = [
    { icon: Moon, tone: sleep !== undefined && sleep < 6 ? 'warn' : 'good', value: sleep !== undefined ? fmt(sleep) : undefined, unit: 'h', label: 'Son' },
    { icon: Tired, tone: fatigue !== undefined ? level(fatigue) : 'neutral', value: fatigue !== undefined ? fmt(fatigue, 0) : undefined, unit: '/10', label: 'Fatiga' },
    { icon: Stressed, tone: stress !== undefined ? level(stress) : 'neutral', value: stress !== undefined ? fmt(stress, 0) : undefined, unit: '/10', label: 'Estrès' },
    summary.activity.sessions || !wear
      ? { icon: PersonStanding, tone: summary.activity.overexertion ? 'warn' : 'good', value: summary.activity.sessions ? String(summary.activity.minutes) : undefined, unit: 'min', label: 'Activitat' }
      : { icon: Footprints, tone: 'good', value: wear.steps >= 1000 ? `${fmt(wear.steps / 1000)}k` : String(wear.steps), unit: '', label: 'Passos' },
    {
      icon: Thermometer,
      tone: temps.length && Math.max(...temps) >= 27 ? 'bad' : 'neutral',
      value: temps.length ? `${Math.round(Math.max(...temps))}°/${Math.round(Math.min(...temps))}°` : undefined,
      unit: '',
      label: 'Temperatura màxima i mínima',
    },
    { icon: Wallet, tone: 'neutral', value: spent ? eur(spent) : undefined, unit: '', label: 'Despeses' },
  ] as const satisfies readonly { icon: LucideIcon; tone: Tone; value?: string; unit: string; label: string }[]
  const shownTiles = future ? tiles.filter((t) => t.label.startsWith('Temperatura') && t.value) : tiles

  return (
    <motion.div
      key={date}
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 34 }}
      drag="x"
      dragSnapToOrigin
      dragElastic={0.2}
      dragConstraints={{ left: 0, right: 0 }}
      dragDirectionLock
      onDragEnd={(_, info) => {
        if (info.offset.x < -70) onDay(addDays(date, 1))
        else if (info.offset.x > 70) onDay(addDays(date, -1))
      }}
      className="touch-pan-y space-y-4"
    >
      <HeaderCenter>
        <h1 className="truncate text-center text-title leading-tight">{shortDate(date)}</h1>
      </HeaderCenter>

      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap gap-1.5">
          {tone !== 'none' && (
            <Pill icon={FACE[tone].icon} cls={FACE[tone].cls}>
              {FACE[tone].label}
            </Pill>
          )}
          {past && prediction && (
            <Pill icon={prediction.risk >= 0.5 ? Frown : Smile} cls="bg-track text-muted">
              Previst
            </Pill>
          )}
          {!past && <ForecastPill date={date} />}
        </div>
        <nav aria-label="Dies" className="flex shrink-0 items-center rounded-full bg-surface shadow-soft">
          <button onClick={() => onDay(addDays(date, -1))} aria-label="Dia anterior" className="grid size-12 place-items-center rounded-full text-ink">
            <ChevronLeft size={22} strokeWidth={2.4} aria-hidden="true" />
          </button>
          <button onClick={onBack} aria-label="Torna al calendari" className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
            <CalendarDays size={22} strokeWidth={2.2} aria-hidden="true" />
          </button>
          <button onClick={() => onDay(addDays(date, 1))} aria-label="Dia següent" className="grid size-12 place-items-center rounded-full text-ink">
            <ChevronRight size={22} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </nav>
      </div>

      {shownTiles.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {shownTiles.map((t) => (
            <Tile key={t.label} {...t} />
          ))}
        </div>
      )}

      {all.length > 0 && (
        <ol className="relative space-y-1 rounded-card bg-surface py-3 pl-3 pr-2 shadow-soft">
          <span aria-hidden="true" className="absolute bottom-6 left-[calc(5.5rem-1.5px)] top-6 w-[3px] rounded-full bg-line" />
          <AnimatePresence initial={false}>
            {all.map((it) => {
              const Icon = it.icon
              const isOpen = open === it.key
              return (
                <motion.li key={it.key} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }}>
                  <button
                    onClick={() => it.onDelete && setOpen(isOpen ? null : it.key)}
                    aria-expanded={it.onDelete ? isOpen : undefined}
                    className="flex min-h-12 w-full items-center gap-2 text-left"
                    disabled={!it.onDelete}
                  >
                    <time className="num w-12 shrink-0 text-right text-caption text-muted">{it.time}</time>
                    <span className={`relative z-10 grid size-12 shrink-0 place-items-center rounded-full ring-4 ring-surface ${BUBBLE[it.tone]}`}>
                      <Icon size={22} strokeWidth={2.3} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1 pl-1">
                      <span className="block truncate font-bold text-ink">{it.title}</span>
                      {it.aid && (
                        <span className="inline-flex items-center gap-1 text-micro font-bold text-warn">
                          <HandCoins size={16} strokeWidth={2.4} aria-hidden="true" />
                          Ajut
                        </span>
                      )}
                    </span>
                    {it.value && <span className="num shrink-0 pr-1 text-body text-ink">{it.value}</span>}
                    {it.onDelete && <Trash2 size={22} strokeWidth={2.2} className={`mr-1 shrink-0 ${isOpen ? 'text-danger' : 'text-muted'}`} aria-hidden="true" />}
                  </button>
                  {it.ongoing && (
                    <div className="mb-1 ml-[6.25rem] flex flex-wrap items-center gap-2 text-caption font-bold text-muted">
                      <span className="num">{it.ongoing.hours} h</span>
                      <button onClick={() => endEpisode(it.ongoing!.id)} className="min-h-12 rounded-full bg-primary-soft px-4 text-primary">
                        Ja m’ha passat
                      </button>
                    </div>
                  )}
                  <AnimatePresence>
                    {isOpen && it.onDelete && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                        <button onClick={it.onDelete} className="mb-1 ml-[6.25rem] flex min-h-12 items-center gap-2 rounded-full bg-danger-soft px-4 font-bold text-danger">
                          <Trash2 size={22} strokeWidth={2.3} aria-hidden="true" />
                          Esborra
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ol>
      )}

      {/* El total ja surt a la fitxa de dalt: el peu només cal si una part espera un ajut. */}
      {pending > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-card bg-surface p-4 shadow-soft">
            <p className="num text-headline text-ink">{eur(spent)}</p>
            <p className="text-caption font-semibold text-muted">{future ? 'previst' : 'ha costat'}</p>
          </div>
          <div className="rounded-card bg-surface p-4 shadow-soft">
            <p className="num text-headline text-warn">{eur(pending)}</p>
            <p className="text-caption font-semibold text-muted">pendent d’ajut</p>
          </div>
        </div>
      )}

      {!future && (
        <div role="group" aria-label="Afegeix a aquest dia" className="grid grid-cols-4 gap-2 pt-1">
          {HUB.map((a) => {
            const Icon = a.icon
            return (
              <motion.button key={a.title} whileTap={{ scale: 0.92 }} onClick={() => quick.open(a.state, date)} className="flex flex-col items-center gap-1 text-micro font-bold text-muted">
                <span className="grid size-14 place-items-center rounded-full border-2 border-dashed border-line text-primary">
                  <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
                </span>
                {a.title}
              </motion.button>
            )
          })}
        </div>
      )}
    </motion.div>
  )
}
