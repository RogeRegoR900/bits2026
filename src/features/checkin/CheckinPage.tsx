import { BatteryLow, CloudLightning, Minus, Moon, PersonStanding, Trash2, TrendingDown, TrendingUp, TriangleAlert, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { HeaderCenter } from '../../app/HeaderSlot'
import { useQuick } from '../../app/QuickContext'
import { symptomByKey, type SymptomKey } from '../../core/catalog'
import type { DiaryEntry, Episode } from '../../core/db'
import { deleteEntry, deleteEpisode, endEpisode } from '../../core/diary/actions'
import { dayName, hoursSince, localDay, timeOf } from '../../core/diary/day'
import { ACTIVITY_INTENSITY, FATIGUE_LEVELS, STRESS_LEVELS, episodeLabel, levelLabel } from '../../core/diary/options'
import type { Comparison, DaySummary } from '../../core/diary/summary'
import { useDiary, useStreak } from '../../core/diary/useDiary'
import { addDays } from '../../core/predictor/features'
import { Flame } from '../../ui/Flame'
import { LongSymptomAlert } from './LongSymptomAlert'
import { HUB } from './QuickSheets'

interface TimelineItem {
  key: string
  at: string
  icon: LucideIcon
  tone: 'ok' | 'warn' | 'risk' | 'neutral'
  title: string
  detail?: string
  onDelete: () => void
  ongoing?: { id: number; since: string }
}

const TONE = {
  ok: 'bg-good-soft text-good',
  warn: 'bg-warn-soft text-warn',
  risk: 'bg-danger-soft text-danger',
  neutral: 'bg-primary-soft text-primary',
} as const

/** To segons el nivell (0-10): baix t'ajuda, mitjà vigila, alt atenció. */
const toneOf = (v: number) => (v >= 7 ? 'risk' : v >= 5 ? 'warn' : 'ok')

const entryItem = (e: DiaryEntry): TimelineItem => {
  const base = { key: `e${e.id}`, at: e.at, onDelete: () => deleteEntry(e.id!) }
  const when = e.extra === 'dia' ? 'De tot el dia' : 'En aquell moment'
  switch (e.kind) {
    case 'sleep':
      return {
        ...base,
        icon: Moon,
        tone: e.extra === 'cansat' || e.value < 6 ? 'warn' : 'ok',
        title: `Has dormit ${String(e.value).replace('.', ',')} h`,
        detail: e.extra === 'descansat' ? 'Has descansat' : e.extra === 'cansat' ? 'No has descansat' : 'Descans normal',
      }
    case 'activity':
      return {
        ...base,
        icon: PersonStanding,
        tone: e.value === 4 ? 'warn' : 'ok',
        title: `${e.extra ?? 'Activitat'} · ${e.minutes} min`,
        detail: `Esforç ${ACTIVITY_INTENSITY.find((i) => i.value === e.value)?.label.toLowerCase()}`,
      }
    case 'stress':
      return { ...base, icon: CloudLightning, tone: toneOf(e.value), title: levelLabel(STRESS_LEVELS, e.value), detail: when }
    case 'fatigue':
      return { ...base, icon: BatteryLow, tone: toneOf(e.value), title: levelLabel(FATIGUE_LEVELS, e.value), detail: when }
  }
}

const episodeItem = (e: Episode): TimelineItem => ({
  key: `p${e.id}`,
  at: e.start,
  icon: e.type === 'brot' ? TriangleAlert : (symptomByKey[e.type as SymptomKey]?.icon ?? TriangleAlert),
  tone: e.type === 'brot' || e.intensity >= 4 ? 'risk' : 'warn',
  title: episodeLabel(e.type),
  detail: `Intensitat ${e.intensity <= 2 ? 'lleu' : e.intensity === 3 ? 'moderada' : 'forta'}${e.note ? ` · ${e.note}` : ''}`,
  onDelete: () => deleteEpisode(e.id!),
  ongoing: e.ongoing ? { id: e.id!, since: e.start } : undefined,
})

/** Resum en frases curtes del que s'ha anotat. */
function summaryLines(s: DaySummary) {
  const out: string[] = []
  if (s.sleep) out.push(`Has dormit ${String(s.sleep.hours).replace('.', ',')} h.`)
  if (s.activity.sessions) out.push(`${s.activity.minutes} min d’activitat${s.activity.overexertion ? ', i t’has passat' : ''}.`)
  if (s.stress) out.push(`${levelLabel(STRESS_LEVELS, s.stress.value)}.`)
  if (s.fatigue) out.push(`Fatiga més alta: ${levelLabel(FATIGUE_LEVELS, s.fatigue.peak).toLowerCase()}.`)
  if (s.symptoms.length) out.push(`Símptomes: ${s.symptoms.map((x) => episodeLabel(x).toLowerCase()).join(', ')}.`)
  if (s.relapse) out.push('Has anotat un possible brot.')
  return out
}

const TREND: Record<Comparison['trend'], LucideIcon> = { up: TrendingUp, down: TrendingDown, same: Minus }

function StreakBadge() {
  const s = useStreak()
  if (!s) return null
  return (
    <div role="img" aria-label={`Ratxa: ${s.count} ${s.count === 1 ? 'dia seguit' : 'dies seguits'}${s.loggedToday ? '' : '. Avui encara no has anotat res'}`} className="flex items-center gap-2 rounded-3xl bg-surface px-4 py-2 shadow-soft">
      <Flame lit={s.loggedToday} size={26} />
      <motion.span key={s.count} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-display text-2xl font-semibold tabular-nums">
        {s.count}
      </motion.span>
      <span className="text-sm font-bold text-muted">{s.count === 1 ? 'dia' : 'dies'}</span>
    </div>
  )
}

export function CheckinPage() {
  const today = localDay()
  const [date, setDate] = useState(today)
  const quick = useQuick()
  const diary = useDiary(date)
  const streak = useStreak()

  const items: TimelineItem[] = diary ? [...diary.entries.map(entryItem), ...diary.episodes.map(episodeItem)].sort((a, b) => a.at.localeCompare(b.at)) : []
  const lines = diary ? summaryLines(diary.summary) : []
  const missingEvening = diary && date === today && !diary.entries.some((e) => e.extra === 'dia')

  return (
    <div className="space-y-5 pt-3.5">
      <HeaderCenter>
        <StreakBadge />
      </HeaderCenter>

      <div className="space-y-1">
        <h1 className="text-[28px] leading-tight">El teu dia</h1>
        <p className="text-[15px] text-muted">
          {streak && !streak.loggedToday && streak.count > 0 ? 'Anota alguna cosa avui perquè el foc no s’apagui.' : 'Anota-ho quan passi. Un toc o dos.'}
        </p>
      </div>

      <LongSymptomAlert />

      <div role="tablist" aria-label="Dia" className="flex gap-0.5 rounded-3xl bg-track p-1">
        {[0, 1, 2].map((n) => {
          const d = addDays(today, -n)
          const on = date === d
          return (
            <button key={d} role="tab" aria-selected={on} onClick={() => setDate(d)} className={`relative min-h-11 flex-1 rounded-[20px] text-[15px] font-bold ${on ? 'text-ink' : 'text-muted'}`}>
              {on && <motion.span layoutId="day-pill" className="absolute inset-0 rounded-[20px] bg-surface shadow-soft" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
              <span className="relative">{dayName(d, today)}</span>
            </button>
          )
        })}
      </div>
      <AnimatePresence>
        {date !== today && (
          <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden rounded-[22px] bg-warn-card px-4 py-3 text-[15px] text-ink">
            Estàs afegint dades d’un dia passat. Queden marcades com a recordades i la ratxa es torna a calcular.
          </motion.p>
        )}
      </AnimatePresence>

      <div role="group" aria-label="Afegeix a aquest dia" className="grid grid-cols-4 gap-2">
        {HUB.map((a, i) => {
          const Icon = a.icon
          return (
            <motion.button
              key={a.title}
              onClick={() => quick.open(a.state, date)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              whileTap={{ scale: 0.94 }}
              className="flex flex-col items-center gap-1.5 text-sm font-bold text-ink"
            >
              <span className="grid size-[60px] place-items-center rounded-full bg-surface text-primary shadow-soft">
                <Icon size={26} strokeWidth={2.2} aria-hidden="true" />
              </span>
              {a.title}
            </motion.button>
          )
        })}
      </div>

      {missingEvening && (
        <section className="rounded-3xl bg-primary-soft p-4">
          <h2 className="text-lg">Abans d’anar a dormir</h2>
          <p className="mb-3 text-[15px] text-muted">Com ha anat el dia? Ajuda a entendre què t’afecta.</p>
          <div className="grid grid-cols-2 gap-2">
            <motion.button whileTap={{ scale: 0.96 }} onClick={() => quick.open({ kind: 'stress', scope: 'dia' })} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-surface font-bold text-ink">
              <CloudLightning size={20} strokeWidth={2.2} className="text-primary" aria-hidden="true" />
              Estrès del dia
            </motion.button>
            <motion.button whileTap={{ scale: 0.96 }} onClick={() => quick.open({ kind: 'fatigue', scope: 'dia' })} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-surface font-bold text-ink">
              <BatteryLow size={20} strokeWidth={2.2} className="text-primary" aria-hidden="true" />
              Fatiga del dia
            </motion.button>
          </div>
        </section>
      )}

      <section aria-labelledby="timeline">
        <h2 id="timeline" className="mb-3 text-xl">
          {dayName(date, today)}
        </h2>
        {diary && !items.length && <p className="rounded-3xl bg-surface p-4 text-[15px] text-muted">Encara no has anotat res. Prem el + o una de les icones de dalt.</p>}
        <ol className="space-y-2">
          <AnimatePresence initial={false}>
            {items.map((it) => {
              const Icon = it.icon
              return (
                <motion.li
                  key={it.key}
                  layout
                  initial={{ opacity: 0, y: -8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 40 }}
                  className="flex items-center gap-3 rounded-3xl bg-surface p-3 shadow-soft"
                >
                  <span className={`grid size-12 shrink-0 place-items-center rounded-full ${TONE[it.tone]}`}>
                    <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-ink">
                      <time className="mr-2 font-semibold text-muted">{timeOf(it.at)}</time>
                      {it.title}
                    </p>
                    {it.detail && <p className="text-sm text-muted">{it.detail}</p>}
                    {it.ongoing && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm font-bold text-ink">
                        En curs · fa {Math.max(1, Math.round(hoursSince(it.ongoing.since)))} h
                        <button onClick={() => endEpisode(it.ongoing!.id)} className="min-h-11 rounded-full bg-primary-soft px-3 text-primary">
                          Ja m'ha passat
                        </button>
                      </div>
                    )}
                  </div>
                  <button onClick={it.onDelete} aria-label={`Esborra: ${it.title}`} className="grid size-12 shrink-0 place-items-center rounded-full text-muted">
                    <Trash2 size={20} strokeWidth={2} aria-hidden="true" />
                  </button>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ol>
      </section>

      {lines.length > 0 && (
        <motion.section layout className="space-y-2 rounded-3xl bg-surface p-4 shadow-soft">
          <h2 className="text-xl">Resum del dia</h2>
          <p className="text-[15px] text-ink">{lines.join(' ')}</p>
          {diary && diary.comparison.length > 0 && (
            <>
              <h3 className="pt-2 font-sans text-[15px] font-bold text-muted">Comparat amb els teus últims 5 dies</h3>
              <ul className="space-y-1.5">
                {diary.comparison.map((c) => {
                  const Icon = TREND[c.trend]
                  return (
                    <li key={c.key} className="flex items-center gap-2 text-[15px] text-ink">
                      <Icon size={18} strokeWidth={2.4} className="shrink-0 text-primary" aria-hidden="true" />
                      {c.text}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </motion.section>
      )}
    </div>
  )
}
