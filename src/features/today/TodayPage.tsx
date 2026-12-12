import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Lightbulb } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router'
import { HeaderCenter } from '../../app/HeaderSlot'
import { factorByKey } from '../../core/catalog'
import { db, type WeatherHour } from '../../core/db'
import { localDay } from '../../core/diary/day'
import { usePrefs } from '../../core/prefs/prefs'
import { addDays, bandOf, contributions, energyCurve, marginAt, wellbeing, type Band, type HourEnergy, type Prediction } from '../../core/predictor'
import { Sheet } from '../../ui/Sheet'
import { LongSymptomAlert } from '../checkin/LongSymptomAlert'
import { usePrediction } from '../prediction/usePrediction'
import { EnergyChart, type Point } from './EnergyChart'
import { STATUS, WEEKDAY, bestWindow, dayOf, explainFactor, longDate, suitability, topFactors, type ShownFactor } from './forecast'
import { LAYERS, useLayers } from './layers'
import { Calm, Cold, Heat, Rest, StressIcon, Walk } from './scaleIcons'

type View = 'avui' | 'dema' | 'setmana'
const TABS: { key: View; label: string }[] = [
  { key: 'avui', label: 'Avui' },
  { key: 'dema', label: 'Demà' },
  { key: 'setmana', label: 'Setmana' },
]

const BAND_COLOR: Record<Band, string> = { good: 'var(--color-good)', warn: 'var(--color-warn-ring)', bad: 'var(--color-danger)' }
const BAND_INK: Record<Band, string> = { good: 'var(--color-good)', warn: 'var(--color-warn)', bad: 'var(--color-danger)' }

function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])
  return now
}

/** Número de benestar sobre 100 dins d'un semicercle que s'omple fins al valor. */
function Gauge({ score }: { score: number }) {
  const band = bandOf(score)
  const r = 64
  const len = Math.PI * r
  return (
    <div className="relative mx-auto h-[92px] w-[172px]" role="img" aria-label={`Benestar ${score} de 100`}>
      <svg viewBox="0 0 172 92" className="absolute inset-0 size-full" aria-hidden="true">
        <path d={`M${86 - r} 84 A${r} ${r} 0 0 1 ${86 + r} 84`} fill="none" stroke="var(--color-track)" strokeWidth="12" strokeLinecap="round" />
        <motion.path
          d={`M${86 - r} 84 A${r} ${r} 0 0 1 ${86 + r} 84`}
          fill="none"
          stroke={BAND_COLOR[band]}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={len}
          initial={{ strokeDashoffset: len }}
          animate={{ strokeDashoffset: len * (1 - score / 100) }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />
      </svg>
      <motion.span key={score} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="num absolute inset-x-0 bottom-0 text-center text-[52px] leading-none" style={{ color: BAND_INK[band] }}>
        {score}
      </motion.span>
    </div>
  )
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
    <section aria-label="Et convé" className="grid gap-2.5 rounded-[24px] bg-surface px-3 py-3">
      {suitability(p).map((s, i) => {
        const [L, R] = SCALE_ICONS[i]
        const toRight = s.pos > 0.5
        const end = (on: boolean) => `grid size-10 shrink-0 place-items-center rounded-full ${on ? 'bg-ink text-surface' : 'bg-bg text-muted'}`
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

/** Full de capes: totes les capes del gràfic en un sol lloc. */
function LayersSheet({ open, onClose, layers, toggle }: { open: boolean; onClose: () => void; layers: ReturnType<typeof useLayers>[0]; toggle: ReturnType<typeof useLayers>[1] }) {
  return (
    <Sheet open={open} title="Capes" onClose={onClose}>
      <div className="grid grid-cols-2 gap-2">
        {LAYERS.map((l) => {
          const on = layers[l.key]
          const Icon = l.icon
          return (
            <motion.button
              key={l.key}
              aria-pressed={on}
              whileTap={{ scale: 0.96 }}
              onClick={() => toggle(l.key)}
              className={`flex min-h-16 items-center gap-3 rounded-3xl border-2 px-4 text-left font-bold transition-colors ${on ? 'border-ink bg-ink text-surface' : 'border-line bg-surface text-muted'}`}
            >
              <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
              <span className="flex-1">{l.label}</span>
              {on && <Check size={18} strokeWidth={3} aria-hidden="true" />}
            </motion.button>
          )
        })}
      </div>
    </Sheet>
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
          <div className="flex items-center gap-4 rounded-3xl p-4" style={{ background: c.card }}>
            <span className="grid size-14 shrink-0 place-items-center rounded-full" style={{ background: c.bg, color: c.fg }}>
              <Icon size={28} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="flex-1 text-[15px] font-bold" style={{ color: c.fg }}>
              {c.say}
            </span>
            {points !== undefined && Math.abs(points) >= 0.5 && (
              <span className="num text-4xl" style={{ color: c.fg }}>
                {points > 0 ? '+' : '−'}
                {Math.abs(Math.round(points))}
              </span>
            )}
          </div>
          <p className="text-[17px] leading-snug text-ink">
            <b>Per què? </b>
            {f.why}
          </p>
          <p className="flex gap-2 rounded-3xl bg-bg p-4 text-[17px] leading-snug text-ink">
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
    .filter((c) => Math.abs(c.points) >= 0.5)
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
    .slice(0, 8)
  const max = Math.max(4, ...rows.map((r) => Math.abs(r.points)))
  return (
    <section aria-labelledby="affects" className="mt-6">
      <div className="flex items-center gap-3">
        <span className="h-0.5 flex-1 bg-line" />
        <h2 id="affects" className="text-[15px] text-muted">
          Què m’afecta ara
        </h2>
        <span className="h-0.5 flex-1 bg-line" />
      </div>
      <ul className="mt-3 grid gap-2">
        {rows.map((r, i) => {
          const f = explainFactor(p.factors.find((x) => x.key === r.key)!, hours, best)
          const Icon = factorByKey[f.key].icon
          const helps = r.points > 0
          const w = `${(Math.abs(r.points) / max) * 100}%`
          const n = `${helps ? '+' : '−'}${Math.abs(Math.round(r.points))}`
          return (
            <li key={r.key}>
              <button onClick={() => onPick(f, r.points)} className="grid min-h-12 w-full grid-cols-[1fr_44px_1fr] items-center gap-2" aria-label={`${f.label}: ${n} punts`}>
                <span className="flex justify-end">
                  {helps && (
                    <motion.span initial={{ width: 0 }} animate={{ width: w }} transition={{ delay: i * 0.04 }} className="num flex h-8 min-w-11 items-center justify-start rounded-full bg-good-soft px-2.5 text-[15px] text-good">
                      {n}
                    </motion.span>
                  )}
                </span>
                <span className="grid size-11 place-items-center rounded-full bg-surface text-ink shadow-soft">
                  <Icon size={20} strokeWidth={2.2} aria-hidden="true" />
                </span>
                <span className="flex">
                  {!helps && (
                    <motion.span initial={{ width: 0 }} animate={{ width: w }} transition={{ delay: i * 0.04 }} className="num flex h-8 min-w-11 items-center justify-end rounded-full bg-danger-soft px-2.5 text-[15px] text-danger">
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

function DayView({ date, prediction, isToday, showDate, onScore }: { date: string; prediction: Prediction; isToday: boolean; showDate: boolean; onScore: (n: number) => void }) {
  const { hours, curve, win, factors } = useDay(date, prediction)
  const [layers, toggle] = useLayers()
  const [layersOpen, setLayersOpen] = useState(false)
  const [picked, setPicked] = useState<{ f: ShownFactor; points?: number } | null>(null)
  const now = useNow()
  const h = now.getHours() + now.getMinutes() / 60
  const nowHour = isToday && h >= 6 ? h : undefined
  const { measured, checks } = usePast(date, curve, nowHour)
  const score = wellbeing(curve, nowHour)
  useEffect(() => onScore(score), [score, onScore])
  const pts = contributions(prediction)
  return (
    <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
      {showDate && <h1 className="mb-2 text-center text-xl">{longDate(date)}</h1>}
      <EnergyChart
        curve={curve}
        hours={hours}
        factors={factors}
        now={nowHour !== undefined ? { hour: nowHour, text: `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}` } : undefined}
        confidence={prediction.confidence}
        date={date}
        layers={layers}
        best={win}
        measured={measured}
        checks={checks}
        label={`Energia per hores, ${longDate(date)}. Millor moment ${win.label}`}
        onPick={(i) => setPicked({ f: factors[i], points: pts.find((x) => factorKeyOf(x.key) === factors[i].key)?.points })}
        onLayers={() => setLayersOpen(true)}
      />
      <Suits p={prediction} />
      <Affects p={prediction} hours={hours} best={win.label} onPick={(f, points) => setPicked({ f, points })} />
      <LayersSheet open={layersOpen} onClose={() => setLayersOpen(false)} layers={layers} toggle={toggle} />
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
function WeekView({ week, onOpen, onScore }: { week: { date: string; prediction: Prediction }[]; onOpen: (date: string) => void; onScore: (n: number) => void }) {
  const nav = useNavigate()
  const today = localDay()
  const monday = addDays(today, -((dayOf(today).getDay() + 6) % 7))
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const weather = useLiveQuery(() => db.weather.where('hour').between(monday, addDays(monday, 8)).toArray(), [monday]) ?? NO_HOURS
  const checkins = useLiveQuery(() => db.checkins.where('date').between(monday, today, true, true).toArray(), [monday, today]) ?? []
  const rows = days.map((date, i) => {
    const pred = week.find((w) => w.date === date)?.prediction
    const past = date < today
    const hours = weather.filter((h) => h.hour.startsWith(date))
    const score = pred ? wellbeing(energyCurve(pred.risk, hours, 6, 24)) : undefined
    const real = checkins.find((c) => c.date === date)
    const pastScore = real ? Math.round(100 - real.fatigue * 8) : undefined
    const m = pred ? Math.round(marginAt(pred.confidence, Math.max(0, i - days.indexOf(today)) * 24) * 100) : 0
    const top = pred ? [...pred.factors].sort((a, b) => b.impact - a.impact)[0] : undefined
    const f = top && top.impact > 0.1 ? explainFactor(top, hours, '') : undefined
    return { date, past, score: past ? pastScore : score, m, f }
  })
  const future = rows.filter((r) => !r.past && r.score !== undefined).map((r) => r.score!)
  const avg = future.length ? Math.round(future.reduce((a, b) => a + b, 0) / future.length) : 0
  useEffect(() => onScore(avg), [avg, onScore])
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="grid grid-cols-7 items-end gap-1 rounded-[28px] bg-surface px-2 pb-3 pt-4">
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
                    <Icon size={17} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                )}
              </span>
              <span className="relative flex h-[150px] w-8 items-end justify-center">
                <span className="absolute inset-0 rounded-[16px] bg-bg" />
                {r.score !== undefined && (
                  <motion.span
                    className="relative block w-8 rounded-[16px]"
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
              <span className={`text-sm ${isToday ? 'font-extrabold text-ink' : r.past ? 'font-semibold text-muted' : 'font-semibold text-ink'}`}>{WEEKDAY[dayOf(r.date).getDay()]}</span>
              <span className={`num text-[13px] ${r.past ? 'text-muted' : 'text-ink'}`}>{r.score ?? '–'}</span>
            </motion.button>
          )
        })}
      </div>
    </motion.div>
  )
}

function PeriodTabs({ view, onPick }: { view: View; onPick: (v: View) => void }) {
  return (
    <div role="tablist" aria-label="Període" className="flex gap-0.5 rounded-3xl bg-track p-1">
      {TABS.map((t) => {
        const on = t.key === view
        return (
          <button key={t.key} role="tab" aria-selected={on} onClick={() => onPick(t.key)} className={`relative min-h-10 rounded-[20px] px-3 text-[15px] font-bold ${on ? 'text-ink' : 'text-muted'}`}>
            {on && <motion.span layoutId="period-pill" className="absolute inset-0 rounded-[20px] bg-surface shadow-[0_1px_3px_rgb(20_48_31/0.12)]" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
            <span className="relative">{t.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function TodayPage() {
  const p = usePrediction()
  const [view, setView] = useState<View>('avui')
  const [day, setDay] = useState<string | null>(null)
  const [score, setScore] = useState<number | null>(null)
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
          <h1 className="text-[28px] leading-tight">Encara no et coneixem</h1>
          <p className="text-muted">Anota com estàs uns quants dies i aquí veuràs com et trobaràs.</p>
          <Link className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 font-bold text-white" to="/diari">
            Obre el diari
          </Link>
        </div>
      </>
    )

  const today = localDay()
  const opened = day ? p.week.find((w) => w.date === day) : undefined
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
      <AnimatePresence>{score !== null && <Gauge score={score} />}</AnimatePresence>
      <div className="mt-3 grid gap-3">{content}</div>
    </>
  )
}
