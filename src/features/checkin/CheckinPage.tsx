import { useState } from 'react'
import { deleteEntry, deleteEpisode, endEpisode } from '../../core/diary/actions'
import { addDays } from '../../core/predictor/features'
import { dayName, hoursSince, localDay, timeOf } from '../../core/diary/day'
import { ACTIVITY_INTENSITY, FATIGUE_LEVELS, STRESS_LEVELS, levelLabel } from '../../core/diary/options'
import { useDiary, useStreak } from '../../core/diary/useDiary'
import type { DaySummary } from '../../core/diary/summary'
import type { DiaryEntry, Episode } from '../../core/db'
import { Flame } from '../../ui/Flame'
import { LongSymptomAlert } from './LongSymptomAlert'
import { QuickSheet, type SheetState } from './QuickSheets'

const ACTIONS: { state: SheetState; icon: string; title: string; hint: string }[] = [
  { state: { kind: 'sleep' }, icon: '🌙', title: 'Son', hint: 'Quan et lleves' },
  { state: { kind: 'activity' }, icon: '🏃', title: 'Esport', hint: 'Activitat feta' },
  { state: { kind: 'stress' }, icon: '😮‍💨', title: 'Estrès', hint: 'Ara o del dia' },
  { state: { kind: 'fatigue' }, icon: '🔋', title: 'Fatiga', hint: 'Com et trobes' },
  { state: { kind: 'symptom' }, icon: '🩺', title: 'Símptoma', hint: 'Formigueig, visió…' },
  { state: { kind: 'relapse' }, icon: '⚡', title: 'Brot', hint: 'Crec que en tinc un' },
]

interface TimelineItem {
  key: string
  at: string
  icon: string
  title: string
  detail?: string
  onDelete: () => void
  ongoing?: { id: number; since: string }
}

const entryItem = (e: DiaryEntry): TimelineItem => {
  const base = { key: `e${e.id}`, at: e.at, onDelete: () => deleteEntry(e.id!) }
  switch (e.kind) {
    case 'sleep':
      return { ...base, icon: '🌙', title: `Has dormit ${String(e.value).replace('.', ',')} h`, detail: e.extra === 'descansat' ? 'Has descansat' : e.extra === 'cansat' ? 'No has descansat' : 'Descans normal' }
    case 'activity':
      return { ...base, icon: '🏃', title: `${e.extra ?? 'Activitat'} · ${e.minutes} min`, detail: `Esforç: ${ACTIVITY_INTENSITY.find((i) => i.value === e.value)?.label.toLowerCase()}` }
    case 'stress':
      return { ...base, icon: '😮‍💨', title: `Estrès: ${levelLabel(STRESS_LEVELS, e.value).toLowerCase()}`, detail: e.extra === 'dia' ? 'De tot el dia' : 'En aquell moment' }
    case 'fatigue':
      return { ...base, icon: '🔋', title: levelLabel(FATIGUE_LEVELS, e.value), detail: e.extra === 'dia' ? 'De tot el dia' : 'En aquell moment' }
  }
}

const episodeItem = (e: Episode): TimelineItem => ({
  key: `p${e.id}`,
  at: e.start,
  icon: e.type === 'brot' ? '⚡' : '🩺',
  title: e.type === 'brot' ? 'Possible brot' : e.type[0].toUpperCase() + e.type.slice(1),
  detail: `Intensitat ${e.intensity <= 2 ? 'lleu' : e.intensity === 3 ? 'moderada' : 'forta'}${e.note ? ` · ${e.note}` : ''}`,
  onDelete: () => deleteEpisode(e.id!),
  ongoing: e.ongoing ? { id: e.id!, since: e.start } : undefined,
})

/** Resum en llenguatge planer del que s'ha anotat. */
function summaryLines(s: DaySummary) {
  const out: string[] = []
  if (s.sleep) out.push(`Has dormit ${String(s.sleep.hours).replace('.', ',')} h.`)
  if (s.activity.sessions) out.push(`Activitat: ${s.activity.minutes} min${s.activity.overexertion ? " (t'has passat)" : ''}.`)
  if (s.stress) out.push(`Estrès: ${levelLabel(STRESS_LEVELS, s.stress.value).toLowerCase()}.`)
  if (s.fatigue) out.push(`Fatiga més alta del dia: ${levelLabel(FATIGUE_LEVELS, s.fatigue.peak).toLowerCase()}.`)
  if (s.symptoms.length) out.push(`Símptomes: ${s.symptoms.join(', ')}.`)
  if (s.relapse) out.push('Has anotat un possible brot.')
  return out
}

const ARROW = { up: '▲', down: '▼', same: '＝' } as const

export function CheckinPage() {
  const today = localDay()
  const [date, setDate] = useState(today)
  const [sheet, setSheet] = useState<SheetState | null>(null)
  const diary = useDiary(date)
  const streak = useStreak()

  const items: TimelineItem[] = diary ? [...diary.entries.map(entryItem), ...diary.episodes.map(episodeItem)].sort((a, b) => a.at.localeCompare(b.at)) : []
  const lines = diary ? summaryLines(diary.summary) : []
  const missingEvening = diary && date === today && !diary.entries.some((e) => e.extra === 'dia')

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">El teu dia</h1>
          <p className="text-gray-600 dark:text-gray-400">Anota-ho quan passi. Un toc o dos.</p>
        </div>
        {streak && (
          <div className="flex items-center" role="img" aria-label={`Ratxa: ${streak.count} dies seguits`}>
            <span className={streak.loggedToday ? 'text-orange-600' : 'text-gray-500'}><Flame lit={streak.loggedToday} size={52} /></span>
            <span className="text-3xl font-bold tabular-nums">{streak.count}</span>
          </div>
        )}
      </header>

      <LongSymptomAlert />

      <div className="flex gap-2" role="group" aria-label="Dia">
        {[0, 1, 2].map((n) => {
          const d = addDays(today, -n)
          return (
            <button key={d} aria-pressed={date === d} onClick={() => setDate(d)} className={`min-h-12 flex-1 rounded-full border-2 px-3 font-semibold ${date === d ? 'border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900' : 'border-gray-300 dark:border-gray-700'}`}>
              {dayName(d, today)}
            </button>
          )
        })}
      </div>
      {date !== today && <p className="rounded-2xl bg-gray-100 p-3 text-sm dark:bg-gray-800">Estàs afegint dades d'un dia passat. Es guardaran marcades com a "recordades", i la ratxa es recalcula.</p>}

      <div className="grid grid-cols-2 gap-3">
        {ACTIONS.map((a) => (
          <button
            key={a.title}
            onClick={() => setSheet(a.state)}
            className={`flex min-h-28 flex-col items-start justify-between rounded-3xl border-2 p-4 text-left transition active:scale-[0.97] ${a.state.kind === 'relapse' ? 'border-orange-600' : 'border-gray-200 dark:border-gray-800'}`}
          >
            <span className="text-3xl" aria-hidden="true">{a.icon}</span>
            <span>
              <span className="block text-xl font-bold">{a.title}</span>
              <span className="block text-sm text-gray-600 dark:text-gray-400">{a.hint}</span>
            </span>
          </button>
        ))}
      </div>

      {missingEvening && (
        <section className="rounded-3xl bg-orange-50 p-5 dark:bg-orange-950">
          <h2 className="text-lg font-bold">Abans d'anar a dormir</h2>
          <p className="mb-3 text-sm">Resumeix com ha anat el dia. Ajuda a veure què et passa.</p>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setSheet({ kind: 'stress', scope: 'dia' })} className="min-h-14 rounded-2xl bg-white font-semibold dark:bg-gray-900">😮‍💨 Estrès del dia</button>
            <button onClick={() => setSheet({ kind: 'fatigue', scope: 'dia' })} className="min-h-14 rounded-2xl bg-white font-semibold dark:bg-gray-900">🔋 Fatiga del dia</button>
          </div>
        </section>
      )}

      <section aria-labelledby="timeline">
        <h2 id="timeline" className="mb-3 text-xl font-bold">{dayName(date, today)}</h2>
        {diary && !items.length && <p className="text-gray-600 dark:text-gray-400">Encara no has anotat res.</p>}
        <ol className="space-y-2">
          {items.map((it) => (
            <li key={it.key} className="flex items-center gap-3 rounded-2xl border border-gray-200 p-3 dark:border-gray-800">
              <span className="text-2xl" aria-hidden="true">{it.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  <time className="mr-2 font-normal text-gray-500">{timeOf(it.at) || ''}</time>
                  {it.title}
                </p>
                {it.detail && <p className="text-sm text-gray-600 dark:text-gray-400">{it.detail}</p>}
                {it.ongoing && (
                  <p className="mt-1 text-sm font-medium">
                    En curs · fa {Math.max(1, Math.round(hoursSince(it.ongoing.since)))} h{' '}
                    <button onClick={() => endEpisode(it.ongoing!.id)} className="ml-1 min-h-12 rounded-lg border-2 border-current px-3 font-semibold">Ja m'ha passat</button>
                  </p>
                )}
              </div>
              <button onClick={it.onDelete} aria-label={`Esborra: ${it.title}`} className="grid size-12 shrink-0 place-items-center rounded-full text-gray-500">🗑</button>
            </li>
          ))}
        </ol>
      </section>

      {lines.length > 0 && (
        <section className="space-y-2 rounded-3xl border border-gray-200 p-5 dark:border-gray-800">
          <h2 className="text-xl font-bold">Resum del dia</h2>
          <p>{lines.join(' ')}</p>
          {diary && diary.comparison.length > 0 && (
            <>
              <h3 className="pt-2 font-semibold">Comparat amb els teus últims 5 dies</h3>
              <ul className="space-y-1">
                {diary.comparison.map((c) => (
                  <li key={c.key}><span aria-hidden="true" className="mr-2 inline-block w-5">{ARROW[c.trend]}</span>{c.text}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <QuickSheet state={sheet} date={date} onClose={() => setSheet(null)} />
    </div>
  )
}
