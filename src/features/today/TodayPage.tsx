import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarCheck, ChevronLeft, ChevronRight, Coins, Lightbulb, Moon, Trophy, X, Zap } from 'lucide-react'
import { Tired } from '../../core/icons'
import { SECTION_TITLE, StatTile } from '../../ui/kit'
import { eur } from '../../core/costs/categories'
import { expand } from '../../core/costs/hiddenCost'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useMemo, useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router'
import { HeaderCenter } from '../../app/HeaderSlot'
import { factorByKey } from '../../core/catalog'
import { db, type WeatherHour } from '../../core/db'
import { localDay } from '../../core/diary/day'
import { usePrefs } from '../../core/prefs/prefs'
import { addDays, bandOf, contributions, energyCurve, marginAt, wellbeing, type HourEnergy, type Prediction } from '../../core/predictor'
import { BAND_COLOR, Gauge } from '../../ui/Gauge'
import { Sheet } from '../../ui/Sheet'
import { LongSymptomAlert } from '../checkin/LongSymptomAlert'
import { usePrediction } from '../prediction/usePrediction'
import { EnergyChart, type Point } from './EnergyChart'
import { STATUS, WEEKDAY, WEEKDAY_LONG, bestWindow, dayOf, explainFactor, longDate, suitability, topFactors, type ShownFactor } from './forecast'
import { useLayers } from './layers'
import { Calm, Cold, Heat, Rest, StressIcon, Walk } from './scaleIcons'

type View = 'avui' | 'dema' | 'setmana'
const TABS: { key: View; label: string }[] = [
  { key: 'avui', label: 'Avui' },
  { key: 'dema', label: 'Demà' },
  { key: 'setmana', label: 'Setmana' },
]

function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])
  return now
}

const SCALE_ICONS = [
  [Cold, Heat],
  [StressIcon, Calm],
  [Walk, Rest],
]
const SCALE_SAY = ['fred o calor', 'estrès o calma', 'activitat o repòs']

/** «Et convé»: només icones als extrems; la punta cap on convé anar és fosca. */
function Suits({ p }: { p: Prediction }) {
  return (
    <section aria-label="Et convé" className="grid gap-2.5 rounded-card bg-surface px-3 py-3">
      {suitability(p).map((s, i) => {
        const [L, R] = SCALE_ICONS[i]
        const toRight = s.pos > 0.5
        const end = (on: boolean) => `grid size-12 shrink-0 place-items-center rounded-full ${on ? 'bg-ink text-surface' : 'bg-bg text-muted'}`
        return (
          <div key={s.left} role="img" aria-label={`Et convé (${SCALE_SAY[i]}): ${s.say}`} className="flex items-center gap-3">
            <span className={end(!toRight)}>
              <L />
            </span>
            <span className="relative block h-2 flex-1 rounded bg-track">
              <motion.span
                className="absolute top-1/2 -ml-[12px] -mt-[12px] size-6 rounded-full border-[3px] border-surface bg-primary shadow-[0_1px_4px_rgb(20_48_31/0.3)]"
                initial={{ left: '50%' }}
                animate={{ left: `${Math.round(s.pos * 100)}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 16, delay: 0.2 + i * 0.08 }}
              />
            </span>
            <span className={end(toRight)}>
              <R />
            </span>
          </div>
        )
      })}
    </section>
  )
}

/** Detall d'un factor: número, «Per què?» i «Què pots fer». */
function FactorSheet({ f, points, onClose }: { f?: ShownFactor; points?: number; onClose: () => void }) {
  const c = f ? STATUS[f.status] : undefined
  const Icon = f ? factorByKey[f.key].icon : undefined
  return (
    <Sheet open={!!f} title={f?.label ?? ''} onClose={onClose}>
      {f && c && Icon && (
        <div className="grid gap-3">
          <div className="flex items-center gap-4 rounded-card p-4" style={{ background: c.card }}>
            <span className="grid size-14 shrink-0 place-items-center rounded-full" style={{ background: c.bg, color: c.fg }}>
              <Icon size={28} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="flex-1 text-caption font-bold" style={{ color: c.fg }}>
              {c.say}
            </span>
            {points !== undefined && Math.abs(points) >= 0.5 && (
              <span className="num text-display" style={{ color: c.fg }}>
                {points > 0 ? '+' : '−'}
                {Math.abs(Math.round(points))}
              </span>
            )}
          </div>
          <p className="text-body leading-snug text-ink">
            <b>Per què? </b>
            {f.why}
          </p>
          <p className="flex gap-2 rounded-card bg-bg p-4 text-body leading-snug text-ink">
            <Lightbulb size={22} strokeWidth={2.2} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            {f.todo}
          </p>
        </div>
      )}
    </Sheet>
  )
}

/** «Què m'afecta ara»: cada factor, el que t'ajuda a l'esquerra (verd) i el que et pesa a la dreta (vermell). */
function Affects({ p, hours, best, onPick }: { p: Prediction; hours: WeatherHour[]; best: string; onPick: (f: ShownFactor, points: number) => void }) {
  const rows = contributions(p)
    .filter((c) => Math.abs(c.points) >= 1)
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
    .slice(0, 6)
  const max = Math.max(4, ...rows.map((r) => Math.abs(r.points)))
  return (
    <section aria-labelledby="affects" className="mt-6">
      <h2 id="affects" className={SECTION_TITLE}>
        Què m’afecta ara
      </h2>
      <ul className="grid gap-2">
        {rows.map((r, i) => {
          const f = explainFactor(p.factors.find((x) => x.key === r.key)!, hours, best)
          const Icon = factorByKey[f.key].icon
          const helps = r.points > 0
          const w = `${(Math.abs(r.points) / max) * 100}%`
          const n = `${helps ? '+' : '−'}${Math.abs(Math.round(r.points))}`
          return (
            <li key={r.key}>
              <button onClick={() => onPick(f, r.points)} className="grid min-h-12 w-full grid-cols-[1fr_44px_1fr] items-center gap-2" aria-label={`${f.label}: ${n} punts`}>
                <span className="flex items-center justify-end gap-2">
                  {!helps && <span className="truncate text-caption font-semibold text-muted">{f.label}</span>}
                  {helps && (
                    <motion.span initial={{ width: 0 }} animate={{ width: w }} transition={{ delay: i * 0.04 }} className="num flex h-8 min-w-11 items-center justify-start rounded-full bg-good-soft px-2.5 text-caption text-good">
                      {n}
                    </motion.span>
                  )}
                </span>
                <span className="grid size-12 place-items-center rounded-full bg-surface text-ink shadow-soft">
                  <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
                </span>
                <span className="flex items-center gap-2">
                  {helps && <span className="truncate text-caption font-semibold text-muted">{f.label}</span>}
                  {!helps && (
                    <motion.span initial={{ width: 0 }} animate={{ width: w }} transition={{ delay: i * 0.04 }} className="num flex h-8 min-w-11 items-center justify-end rounded-full bg-danger-soft px-2.5 text-caption text-danger">
                      {n}
                    </motion.span>
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Soroll determinista (mateix dia i hora → mateix valor). */
const noise = (seed: string) => {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return ((h >>> 0) % 1000) / 1000 - 0.5
}

const NO_HOURS: WeatherHour[] = []

function useDay(date: string, prediction: Prediction) {
  const hours = useLiveQuery(() => db.weather.where('hour').startsWith(date).toArray(), [date]) ?? NO_HOURS
  const curve = useMemo(() => energyCurve(prediction.risk, hours, 6, 24), [prediction.risk, hours])
  const win = bestWindow(curve)
  return { hours, curve, win, factors: topFactors(prediction, hours, win.label) }
}

/** Fins ara: un punt cada mitja hora del rellotge (simulat a la demo) i els «Com estic» de la persona. */
function usePast(date: string, curve: HourEnergy[], nowHour?: number) {
  const { wearable } = usePrefs()
  const entries = useLiveQuery(() => db.entries.where('date').equals(date).toArray(), [date]) ?? []
  const measured: Point[] = []
  if (wearable && nowHour !== undefined) {
    for (let h = 7; h <= nowHour; h += 0.5) {
      const e = curve.find((c) => c.hour === Math.floor(h))?.energy ?? 0.6
      measured.push({ hour: h, energy: Math.max(0.05, Math.min(0.98, e + noise(date + h) * 0.12)) })
    }
  }
  const checks: Point[] = entries
    .filter((e) => e.kind === 'fatigue' && !e.retro)
    .map((e) => ({ hour: Number(e.at.slice(11, 13)) + Number(e.at.slice(14, 16)) / 60, energy: 1 - e.value / 10 }))
  return { measured, checks }
}

function DayView({ date, prediction, isToday, showDate, onScore }: { date: string; prediction: Prediction; isToday: boolean; showDate: boolean; onScore: Score }) {
  const { hours, curve, win, factors } = useDay(date, prediction)
  const [layers, toggle] = useLayers()
  const [picked, setPicked] = useState<{ f: ShownFactor; points?: number } | null>(null)
  const now = useNow()
  const h = now.getHours() + now.getMinutes() / 60
  const nowHour = isToday && h >= 6 ? h : undefined
  const { measured, checks } = usePast(date, curve, nowHour)
  const [scrub, setScrub] = useState<number | null>(null)
  const score = wellbeing(curve, scrub ?? nowHour)
  const caption = scrub !== null ? `a les ${Math.floor(scrub)}:${String(Math.round((scrub % 1) * 60)).padStart(2, '0')}` : nowHour !== undefined ? 'ara' : 'de mitjana'
  useEffect(() => onScore(score, caption, scrub !== null ? () => setScrub(null) : undefined), [score, caption, scrub, onScore])
  const pts = contributions(prediction)
  return (
    <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
      {showDate && <h1 className="mb-2 text-center text-title">{longDate(date)}</h1>}
      <EnergyChart
        curve={curve}
        hours={hours}
        factors={factors}
        now={nowHour !== undefined ? { hour: nowHour, text: `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}` } : undefined}
        confidence={prediction.confidence}
        date={date}
        layers={layers}
        measured={measured}
        checks={checks}
        label={`Energia per hores, ${longDate(date)}. Millor moment ${win.label}`}
        onPick={(i) => setPicked({ f: factors[i], points: pts.find((x) => factorKeyOf(x.key) === factors[i].key)?.points })}
        onToggle={toggle}
        scrub={scrub}
        onScrub={setScrub}
      />
      <Suits p={prediction} />
      <Affects p={prediction} hours={hours} best={win.label} onPick={(f, points) => setPicked({ f, points })} />
      <FactorSheet f={picked?.f} points={picked?.points} onClose={() => setPicked(null)} />
    </motion.div>
  )
}

/** Mapa variable del model → factor del catàleg (per trobar els punts d'un factor tocat al gràfic). */
const factorKeyOf = (k: string) =>
  ({ tempMax: 'heat', coldMin: 'cold', firstCold: 'firstCold', tempDelta24h: 'tempChange', daylight: 'daylight', humidity: 'humidity', pressureDrop24h: 'pressure', sleepHours: 'sleep', stress: 'stress', activity: 'activity', fatigue3d: 'accumulatedFatigue', daysSinceRelapse: 'recentRelapse', restingHrDelta: 'heartRate' })[k]

/**
 * Setmana de dilluns a diumenge: barres amb bigoti i color d'estat. Els dies passats es veuen
 * apagats i ratllats i obren la fitxa del Diari; els que vénen obren el dia per hores.
 */
const MONTH_SHORT = ['gen.', 'febr.', 'març', 'abr.', 'maig', 'juny', 'jul.', 'ag.', 'set.', 'oct.', 'nov.', 'des.']

function WeekView({ week, onOpen, onScore }: { week: { date: string; prediction: Prediction }[]; onOpen: (date: string) => void; onScore: Score }) {
  const nav = useNavigate()
  const today = localDay()
  const thisMonday = addDays(today, -((dayOf(today).getDay() + 6) % 7))
  // Es llisca cap al futur fins on arriba la previsió, i es pot tornar fins a aquesta setmana (el passat és al Diari).
  const lastForecast = week[week.length - 1]?.date ?? today
  const maxOffset = Math.floor((Date.parse(lastForecast) - Date.parse(thisMonday)) / (7 * 86_400_000))
  const [offset, setOffset] = useState(0)
  const [dir, setDir] = useState(0)
  const go = (d: number) => {
    const next = Math.max(0, Math.min(maxOffset, offset + d))
    if (next === offset) return
    setDir(d)
    setOffset(next)
  }
  const monday = addDays(thisMonday, offset * 7)
  const sunday = addDays(monday, 6)
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const weather = useLiveQuery(() => db.weather.where('hour').between(monday, addDays(monday, 8)).toArray(), [monday]) ?? NO_HOURS
  const checkins = useLiveQuery(() => db.checkins.where('date').between(monday, sunday, true, true).toArray(), [monday, sunday]) ?? []
  const rows = days.map((date) => {
    const pred = week.find((w) => w.date === date)?.prediction
    const past = date < today
    const hours = weather.filter((h) => h.hour.startsWith(date))
    const score = pred ? wellbeing(energyCurve(pred.risk, hours, 6, 24)) : undefined
    const real = checkins.find((c) => c.date === date)
    const pastScore = real ? Math.round(100 - real.fatigue * 8) : undefined
    const ahead = Math.max(0, (Date.parse(date) - Date.parse(today)) / 86_400_000)
    const m = pred ? Math.round(marginAt(pred.confidence, ahead * 24) * 100) : 0
    const top = pred ? [...pred.factors].sort((a, b) => b.impact - a.impact)[0] : undefined
    const f = top && top.impact > 0.1 ? explainFactor(top, hours, '') : undefined
    return { date, past, score: past ? pastScore : score, m, f }
  })
  const future = rows.filter((r) => !r.past && r.score !== undefined).map((r) => r.score!)
  const shown = future.length ? future : rows.filter((r) => r.score !== undefined).map((r) => r.score!)
  const avg = shown.length ? Math.round(shown.reduce((a, b) => a + b, 0) / shown.length) : 0
  const caption = offset === 0 ? 'aquesta setmana' : offset === 1 ? 'la setmana que ve' : offset === -1 ? 'la setmana passada' : `setmana del ${Number(monday.slice(8))}`
  useEffect(() => onScore(avg, caption), [avg, caption, onScore])
  const range = `${Number(monday.slice(8))} ${MONTH_SHORT[Number(monday.slice(5, 7)) - 1]} – ${Number(sunday.slice(8))} ${MONTH_SHORT[Number(sunday.slice(5, 7)) - 1]}`
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="mb-2 flex h-12 items-center gap-2">
        <button onClick={() => go(-1)} disabled={offset <= 0} aria-label="Setmana anterior" className="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft disabled:opacity-30">
          <ChevronLeft size={22} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <p className="num flex-1 truncate text-center text-body font-bold" aria-live="polite">
          {range}
        </p>
        <button onClick={() => go(1)} disabled={offset >= maxOffset} aria-label="Setmana següent" className="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft disabled:opacity-30">
          <ChevronRight size={22} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
      <div className="overflow-hidden rounded-card">
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
      <motion.div
        key={monday}
        custom={dir}
        initial={{ x: dir > 0 ? '100%' : '-100%', opacity: 0.4 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: dir > 0 ? '-100%' : '100%', opacity: 0.4 }}
        transition={{ type: 'spring', stiffness: 380, damping: 38 }}
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.25}
        onDragEnd={(_, info) => {
          if (info.offset.x < -60 || info.velocity.x < -400) go(1)
          else if (info.offset.x > 60 || info.velocity.x > 400) go(-1)
        }}
        className="grid touch-pan-y grid-cols-7 items-end gap-1 bg-surface px-2 pb-3 pt-4"
      >
        {rows.map((r, i) => {
          const s = r.score ?? 0
          const band = bandOf(s)
          const Icon = r.f ? factorByKey[r.f.key].icon : undefined
          const isToday = r.date === today
          return (
            <motion.button
              key={r.date}
              onClick={() => (r.past ? nav(`/diari?dia=${r.date}`) : onOpen(r.date))}
              whileTap={{ scale: 0.95 }}
              aria-label={`${longDate(r.date)}. ${r.past ? 'Passat' : 'Previst'}: ${r.score ?? 'sense dades'}. Obre`}
              className="flex flex-col items-center gap-1.5"
            >
              <span className="grid h-8 place-items-center">
                {Icon && !r.past && (
                  <span className="grid size-8 place-items-center rounded-full" style={{ background: STATUS[r.f!.status].bg, color: STATUS[r.f!.status].fg }}>
                    <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                )}
              </span>
              <span className="relative flex h-[150px] w-8 items-end justify-center">
                <span className="absolute inset-0 rounded-inner bg-bg" />
                {r.score !== undefined && (
                  <motion.span
                    className="relative block w-8 rounded-inner"
                    style={
                      r.past
                        ? { background: 'repeating-linear-gradient(135deg, var(--color-tick) 0 4px, transparent 4px 8px)', opacity: 0.9 }
                        : { background: BAND_COLOR[band] }
                    }
                    initial={{ height: 0 }}
                    animate={{ height: `${s}%` }}
                    transition={{ type: 'spring', stiffness: 110, damping: 16, delay: i * 0.05 }}
                  />
                )}
                {!r.past && r.score !== undefined && (
                  <span className="absolute w-[3px] rounded bg-ink" style={{ bottom: `${Math.max(0, s - r.m)}%`, height: `${Math.min(100, 2 * r.m)}%` }} />
                )}
              </span>
              <span className={`text-caption ${isToday ? 'font-extrabold text-ink' : r.past ? 'font-semibold text-muted' : 'font-semibold text-ink'}`}>{WEEKDAY[dayOf(r.date).getDay()]}</span>
              <span className={`num text-micro ${r.past ? 'text-muted' : 'text-ink'}`}>{r.score ?? '–'}</span>
            </motion.button>
          )
        })}
      </motion.div>
      </AnimatePresence>
      </div>
      {offset === 0 && <WeekRecap title="Aquesta setmana" monday={monday} today={today} rows={rows} />}
    </motion.div>
  )
}

/** Resum de la setmana: el que ha passat i el que has fet bé, comparat amb la setmana anterior. */
function WeekRecap({ title, monday, today, rows }: { title: string; monday: string; today: string; rows: { date: string; past: boolean; score?: number }[] }) {
  const prevMonday = addDays(monday, -7)
  const data = useLiveQuery(async () => {
    const [checkins, episodes, expenses] = await Promise.all([
      db.checkins.where('date').between(prevMonday, today, true, true).toArray(),
      db.episodes.where('start').between(prevMonday, today + 'T99', true, true).toArray(),
      db.expenses.toArray(),
    ])
    return { checkins, episodes, expenses }
  }, [prevMonday, today])
  if (!data) return null
  const thisW = data.checkins.filter((c) => c.date >= monday)
  const prevW = data.checkins.filter((c) => c.date < monday)
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
  const sleep = avg(thisW.map((c) => c.sleepHours))
  const sleepPrev = avg(prevW.map((c) => c.sleepHours))
  const eps = data.episodes.filter((e) => e.type !== 'brot' && e.start >= monday).length
  const epsPrev = data.episodes.filter((e) => e.type !== 'brot' && e.start < monday).length
  const spent = expand(data.expenses, today)
    .filter((o) => o.date >= monday)
    .reduce((a, o) => a + o.amount, 0)
  const best = rows.filter((r) => r.past && r.score !== undefined).sort((a, b) => b.score! - a.score!)[0]
  const fmt = (n: number) => n.toFixed(1).replace('.', ',')
  const delta = (d: number, unit: string, goodUp: boolean) =>
    Math.abs(d) < 0.05 ? null : (
      <span className={`num text-micro ${(d > 0) === goodUp ? 'text-good' : 'text-danger'}`}>
        {d > 0 ? '+' : '−'}
        {unit === 'h' || !Number.isInteger(d) ? fmt(Math.abs(d)) : Math.abs(d)}
        {unit}
      </span>
    )
  const fatigue = avg(thisW.map((c) => c.fatigue))
  const fatiguePrev = avg(prevW.map((c) => c.fatigue))
  return (
    <section aria-labelledby="recap" className="mt-6">
      <h2 id="recap" className={SECTION_TITLE}>
        {title}
      </h2>
      <div className="grid grid-cols-2 gap-2">
        <StatTile icon={CalendarCheck} value={`${thisW.length}/${rows.filter((r) => r.date <= today).length}`} label="dies registrats" />
        <StatTile icon={Trophy} value={best ? WEEKDAY_LONG[dayOf(best.date).getDay()] : '–'} label="el teu millor dia" />
        <StatTile icon={Moon} value={`${fmt(sleep)} h`} label="son de mitjana" corner={prevW.length ? delta(sleep - sleepPrev, 'h', true) : null} />
        <StatTile icon={Tired} value={`${fmt(fatigue)}`} label="fatiga de mitjana" corner={prevW.length ? delta(fatigue - fatiguePrev, '', false) : null} />
        <StatTile icon={Zap} value={`${eps}`} label={eps === 1 ? 'episodi' : 'episodis'} corner={delta(eps - epsPrev, '', false)} />
        <StatTile icon={Coins} value={eur(spent)} label="gastats" to="/costos" />
      </div>
    </section>
  )
}

function PeriodTabs({ view, onPick }: { view: View; onPick: (v: View) => void }) {
  return (
    <div role="tablist" aria-label="Període" className="flex gap-0.5 rounded-card bg-track p-1">
      {TABS.map((t) => {
        const on = t.key === view
        return (
          <button key={t.key} role="tab" aria-selected={on} onClick={() => onPick(t.key)} className={`relative min-h-10 rounded-card px-3 text-caption font-bold ${on ? 'text-ink' : 'text-muted'}`}>
            {on && <motion.span layoutId="period-pill" className="absolute inset-0 rounded-card bg-surface shadow-[0_1px_3px_rgb(20_48_31/0.12)]" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
            <span className="relative">{t.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/** El número de dalt: valor, què representa i, si s'ha triat una hora, com tornar a ara. */
type Score = (n: number, caption: string, reset?: () => void) => void

export function TodayPage() {
  const p = usePrediction()
  const [view, setView] = useState<View>('avui')
  const [day, setDay] = useState<string | null>(null)
  const [shown, setShown] = useState<{ n: number; caption: string; reset?: () => void } | null>(null)
  const setScore = useCallback<Score>((n, caption, reset) => setShown({ n, caption, reset }), [])
  const score = shown?.n ?? null
  const pick = (v: View) => {
    setView(v)
    setDay(null)
  }

  const header = (
    <HeaderCenter>
      <PeriodTabs view={view} onPick={pick} />
    </HeaderCenter>
  )
  if (!p) return header

  if (p.history === 0)
    return (
      <>
        {header}
        <div className="space-y-4 pt-3.5">
          <h1 className="text-headline leading-tight">Encara no et coneixem</h1>
          <p className="text-muted">Anota com estàs uns quants dies i aquí veuràs com et trobaràs.</p>
          <Link className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 font-bold text-white" to="/diari">
            Obre el diari
          </Link>
        </div>
      </>
    )

  const today = localDay()
  const opened = day ? p.week.find((w) => w.date === day) : undefined
  const weekShown = view === 'setmana' && !opened
  const content =
    view === 'setmana' && !opened ? (
      <WeekView key="week" week={p.week} onOpen={setDay} onScore={setScore} />
    ) : opened ? (
      <DayView key={opened.date} date={opened.date} prediction={opened.prediction} isToday={opened.date === today} showDate={opened.date !== today && opened.date !== p.week[1].date} onScore={setScore} />
    ) : view === 'dema' ? (
      <DayView key="dema" date={p.week[1].date} prediction={p.tomorrow} isToday={false} showDate={false} onScore={setScore} />
    ) : (
      <DayView key="avui" date={today} prediction={p.today} isToday showDate={false} onScore={setScore} />
    )

  return (
    <>
      {header}
      <LongSymptomAlert />
      {!weekShown && <AnimatePresence>{score !== null && <Gauge score={score} />}</AnimatePresence>}
      {!weekShown && <div className="flex h-9 items-center justify-center">
        {shown?.reset ? (
          <button onClick={shown.reset} className="flex h-9 items-center gap-1.5 rounded-full bg-primary-soft px-3.5 text-caption font-bold text-primary">
            <span className="num">{shown.caption}</span>
            <X size={16} strokeWidth={2.6} aria-label="Torna a ara" />
          </button>
        ) : (
          <span className="text-caption font-semibold text-muted">{shown?.caption}</span>
        )}
      </div>}
      <div className={`${weekShown ? '' : 'mt-3'} min-w-0`}>{content}</div>
    </>
  )
}
