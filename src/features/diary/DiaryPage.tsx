import { BadgeCheck, ChevronLeft, ChevronRight, CircleCheck, Wallet } from 'lucide-react'
import { AnimatePresence, motion, type PanInfo } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { HeaderCenter } from '../../app/HeaderSlot'
import { useQuick } from '../../app/QuickContext'
import { eur } from '../../core/costs/categories'
import { localDay } from '../../core/diary/day'
import { useStreak } from '../../core/diary/useDiary'
import { Flame } from '../../ui/Flame'
import { LongSymptomAlert } from '../checkin/LongSymptomAlert'
import { DayView } from './DayView'
import { addMonths, monthKey, useForecastCheck, useMonth, type DayTone, type MonthDay } from './data'

const WEEKDAYS = ['Dl', 'Dt', 'Dc', 'Dj', 'Dv', 'Ds', 'Dg']
const SLIDE = {
  enter: (d: number) => ({ x: d * 60, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (d: number) => ({ x: d * -60, opacity: 0 }),
}
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

/** Com més energia va tenir el dia, més s'omple el cercle: el color no va mai sol. */
const FILL: Record<Exclude<DayTone, 'none'>, { h: string; bg: string; label: string }> = {
  good: { h: '100%', bg: 'bg-good-soft', label: 'bon dia' },
  warn: { h: '62%', bg: 'bg-warn-soft', label: 'dia regular' },
  bad: { h: '36%', bg: 'bg-danger-soft', label: 'dia difícil' },
}

const monthTitle = (month: string) => {
  const s = new Date(`${month}-01T12:00`).toLocaleDateString('ca', { month: 'long' })
  return `${s.charAt(0).toUpperCase()}${s.slice(1)} ${month.slice(0, 4)}`
}

function DayCell({ d, today, onOpen }: { d: MonthDay; today: string; onOpen: () => void }) {
  const isToday = d.date === today
  const future = d.date > today
  const n = Number(d.date.slice(8))
  const fill = d.tone !== 'none' ? FILL[d.tone] : undefined
  const label = `${n}${isToday ? ', avui' : ''}${fill ? `, ${fill.label}` : ''}${d.episode ? ', amb episodi' : ''}`
  return (
    <motion.button
      whileTap={{ scale: 0.88 }}
      onClick={onOpen}
      aria-label={label}
      aria-current={isToday ? 'date' : undefined}
      className={`relative grid aspect-square w-full place-items-center overflow-hidden rounded-full ${fill ? 'bg-bg' : ''} ${isToday ? 'ring-[3px] ring-ink ring-offset-2 ring-offset-surface' : ''}`}
    >
      {fill && (
        <motion.span
          aria-hidden="true"
          className={`absolute inset-x-0 bottom-0 ${fill.bg}`}
          initial={{ height: 0 }}
          animate={{ height: fill.h }}
          transition={{ duration: 0.5, ease: 'easeOut', delay: (n % 7) * 0.02 }}
        />
      )}
      <span className={`num relative text-[16px] ${future ? 'text-muted/70' : fill ? 'text-ink' : 'text-muted'}`}>{n}</span>
      {d.episode && <span aria-hidden="true" className="absolute bottom-[5px] size-[6px] rounded-full bg-ink" />}
    </motion.button>
  )
}

function Calendar({ month, onMonth, onOpen }: { month: string; onMonth: (m: string) => void; onOpen: (d: string) => void }) {
  const data = useMonth(month)
  const today = localDay()
  const [dir, setDir] = useState(0)
  const maxMonth = addMonths(monthKey(today), 1)
  const go = (n: number) => {
    const next = addMonths(month, n)
    if (next > maxMonth) return
    setDir(n)
    onMonth(next)
  }
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -50 || info.velocity.x < -400) go(1)
    else if (info.offset.x > 50 || info.velocity.x > 400) go(-1)
  }
  const lead = data ? (new Date(`${month}-01T12:00`).getDay() + 6) % 7 : 0

  return (
    <section className="overflow-hidden rounded-[24px] bg-surface p-3 shadow-soft" aria-labelledby="month-title">
      <div className="mb-2 flex items-center justify-between">
        <button onClick={() => go(-1)} aria-label="Mes anterior" className="grid size-12 place-items-center rounded-full bg-bg text-ink">
          <ChevronLeft size={24} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <h2 id="month-title" className="whitespace-nowrap text-xl" aria-live="polite">
          {monthTitle(month)}
        </h2>
        <button onClick={() => go(1)} disabled={addMonths(month, 1) > maxMonth} aria-label="Mes següent" className="grid size-12 place-items-center rounded-full bg-bg text-ink disabled:opacity-30">
          <ChevronRight size={24} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[13px] font-bold text-muted" aria-hidden="true">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
        <motion.div
          key={month}
          custom={dir}
          variants={SLIDE}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ type: 'spring', stiffness: 420, damping: 38 }}
          drag="x"
          dragSnapToOrigin
          dragElastic={0.25}
          dragConstraints={{ left: 0, right: 0 }}
          onDragEnd={onDragEnd}
          className="grid min-h-[270px] touch-pan-y grid-cols-7 gap-1"
        >
          {Array.from({ length: lead }, (_, i) => (
            <span key={`b${i}`} />
          ))}
          {data?.days.map((d) => (
            <DayCell key={d.date} d={d} today={today} onOpen={() => onOpen(d.date)} />
          ))}
        </motion.div>
      </AnimatePresence>
    </section>
  )
}

function Stat({ icon, value, label, to }: { icon: ReactNode; value: ReactNode; label: string; to?: string }) {
  const body = (
    <>
      <span className="flex h-7 items-center justify-between">
        {icon}
        {to && <ChevronRight size={18} strokeWidth={2.6} className="text-muted" aria-hidden="true" />}
      </span>
      <span className="num mt-2 block truncate text-[26px] leading-none text-ink">{value}</span>
      <span className="mt-1 block text-[13px] font-semibold leading-tight text-muted">{label}</span>
    </>
  )
  const cls = 'block min-w-0 rounded-[24px] bg-surface p-3 text-left shadow-soft'
  return to ? (
    <Link to={to} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

export function DiaryPage() {
  const today = localDay()
  const [params, setParams] = useSearchParams()
  const dia = params.get('dia')
  const openDay = dia && DAY_RE.test(dia) ? dia : null
  const [month, setMonth] = useState(() => monthKey(openDay ?? today))
  const streak = useStreak()
  const check = useForecastCheck()
  const data = useMonth(month)
  const quick = useQuick()

  const open = (d: string) => {
    setMonth(monthKey(d))
    setParams({ dia: d }, { replace: !!openDay })
  }
  const close = () => setParams({})

  if (openDay) {
    const p = check?.days.get(openDay)
    return (
      <div className="pt-3.5">
        <LongSymptomAlert />
        <div className="mt-3.5">
          <DayView date={openDay} prediction={p} onBack={close} onDay={open} />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 pt-3.5">
      <HeaderCenter>
        <h1 className="text-[22px]">Diari</h1>
      </HeaderCenter>
      <LongSymptomAlert />

      <AnimatePresence>
        {streak && !streak.loggedToday && (
          <motion.button
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => quick.open({ kind: 'hub' })}
            className="flex min-h-16 w-full items-center gap-3 rounded-[24px] bg-primary px-4 text-left text-lg font-bold text-surface"
          >
            <CircleCheck size={28} strokeWidth={2.4} aria-hidden="true" />
            <span className="flex-1">Com estàs avui?</span>
            <ChevronRight size={24} strokeWidth={2.6} aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>

      <Calendar month={month} onMonth={setMonth} onOpen={open} />

      <div className="grid grid-cols-3 gap-2">
        <Stat icon={<Flame lit={!!streak?.loggedToday} size={24} />} value={streak?.count ?? '–'} label="dies seguits" />
        <Stat
          icon={<BadgeCheck size={24} strokeWidth={2.2} className="text-primary" aria-hidden="true" />}
          value={check?.accuracy !== undefined ? `${check.accuracy} %` : '–'}
          label="encert"
        />
        <Stat icon={<Wallet size={24} strokeWidth={2.2} className="text-primary" aria-hidden="true" />} value={data ? eur(data.spent) : '–'} label="despeses" to="/costos" />
      </div>
    </div>
  )
}
