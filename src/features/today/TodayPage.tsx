import { useLiveQuery } from 'dexie-react-hooks'
import { Lightbulb, Minus, Plus, Sun, Thermometer, Droplets, Waves, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { HeaderCenter } from '../../app/HeaderSlot'
import { factorByKey } from '../../core/catalog'
import { db, type WeatherHour } from '../../core/db'
import { localDay } from '../../core/diary/day'
import { energyCurve, type HourEnergy } from '../../core/planner/planner'
import { usePrefs } from '../../core/prefs/prefs'
import type { Prediction } from '../../core/predictor/types'
import { sunTimes } from '../../core/sun'
import { LongSymptomAlert } from '../checkin/LongSymptomAlert'
import { usePrediction } from '../prediction/usePrediction'
import {
  STATUS,
  WEEKDAY,
  WEEKDAY_LONG,
  bestWindow,
  dayOf,
  headline,
  statusOf,
  suitability,
  tip,
  topFactors,
  type ShownFactor,
} from './forecast'
import { Calm, Cold, Heat, Rest, StressIcon, Walk } from './scaleIcons'

type View = 'avui' | 'dema' | 'setmana'
const TABS: { key: View; label: string }[] = [
  { key: 'avui', label: 'Avui' },
  { key: 'dema', label: 'Demà' },
  { key: 'setmana', label: 'Setmana' },
]

/* Geometria del gràfic (valors del prototip). */
const W = 350
const H = 240
const TOP = 50
const BOT = 206
const RANGES = [
  [6, 24],
  [7, 22],
  [9, 15],
] as const
const TICKS = [
  [6, 12, 18, 24],
  [8, 12, 16, 20],
  [10, 12, 14],
]
const SAMPLES = 48

type Layer = 'night' | 'temp' | 'hum' | 'band'
const LAYERS: { key: Layer; label: string; icon: LucideIcon }[] = [
  { key: 'night', label: 'Dia/nit', icon: Sun },
  { key: 'temp', label: 'Temp.', icon: Thermometer },
  { key: 'hum', label: 'Humitat', icon: Droplets },
  { key: 'band', label: 'Marge', icon: Waves },
]

const pct = (v: number, of: number) => `${(v / of) * 100}%`
const smooth = (t: number) => t * t * (3 - 2 * t)

/** Valor suau entre punts horaris (mateixa interpolació que el prototip). */
function interp(points: { hour: number; v: number }[], h: number) {
  if (!points.length) return 0
  if (h <= points[0].hour) return points[0].v
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    if (h <= b.hour) {
      const s = smooth((h - a.hour) / (b.hour - a.hour))
      return a.v * (1 - s) + b.v * s
    }
  }
  return points.at(-1)!.v
}

const toPath = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')

function weatherPoints(hours: WeatherHour[], pick: (h: WeatherHour) => number) {
  return hours.map((h) => ({ hour: Number(h.hour.slice(11, 13)), v: pick(h) })).sort((a, b) => a.hour - b.hour)
}

interface ChartProps {
  curve: HourEnergy[]
  hours: WeatherHour[]
  factors: ShownFactor[]
  nowHour?: number
  confidence: number
  date: string
  label: string
  onPick: (i: number) => void
}

function EnergyChart({ curve, hours, factors, nowHour, confidence, date, label, onPick }: ChartProps) {
  const [zoom, setZoom] = useState(1)
  const [layers, setLayers] = useState<Record<Layer, boolean>>({ night: true, temp: false, hum: false, band: false })
  const { location } = usePrefs()
  const [H0, H1] = RANGES[zoom]
  const hx = (h: number) => ((h - H0) / (H1 - H0)) * W
  const inRange = (h: number) => h >= H0 && h <= H1

  const g = useMemo(() => {
    const e = curve.map((c) => ({ hour: c.hour, v: c.energy }))
    const ey = (h: number) => BOT - interp(e, h) * (BOT - TOP)
    const hs = Array.from({ length: SAMPLES + 1 }, (_, i) => H0 + ((H1 - H0) * i) / SAMPLES)
    const pts = hs.map((h) => [hx(h), ey(h)] as [number, number])
    const line = toPath(pts)
    const margin = 10 + (1 - confidence) * 22
    const up = hs.map((h) => [hx(h), ey(h) - margin] as [number, number])
    const dn = hs.map((h) => [hx(h), ey(h) + margin] as [number, number]).reverse()

    const temps = weatherPoints(hours, (h) => h.temp)
    const hums = weatherPoints(hours, (h) => h.humidity)
    const whole = hs.filter((_, i) => i % 2 === 0)
    const tVals = whole.map((h) => interp(temps, h))
    const tMin = Math.min(...tVals)
    const tMax = Math.max(...tVals)
    const ty = (h: number) => BOT - 24 - ((interp(temps, h) - tMin) / (tMax - tMin || 1)) * (BOT - TOP - 30)
    const hMax = whole[tVals.indexOf(tMax)]
    const hMin = whole[tVals.indexOf(tMin)]
    const intHours = Array.from({ length: Math.floor(H1 - H0) + 1 }, (_, i) => Math.ceil(H0) + i)

    const sun = sunTimes(date, location.lat, location.lon)
    const off = (h: number) => Math.max(0, Math.min(1, (h - H0) / (H1 - H0)))
    return {
      ey,
      line,
      area: `${line} L${W} ${BOT} L0 ${BOT} Z`,
      band: `${toPath(up)} ${toPath(dn).replace('M', 'L')} Z`,
      temp: temps.length ? toPath(hs.map((h) => [hx(h), ty(h)])) : '',
      tempLabels: temps.length
        ? [
            { h: hMax, t: tMax },
            { h: hMin, t: tMin },
          ].map((q) => ({ x: Math.min(300, Math.max(20, hx(q.h))), y: ty(q.h) - 6, t: `${Math.round(q.t)}°` }))
        : [],
      hum: hums.length ? intHours.map((h) => `M${hx(h).toFixed(1)} ${BOT}V${(BOT - (interp(hums, h) / 100) * 44).toFixed(1)}`).join(' ') : '',
      night: [off(sun.sunrise - 0.7), off(sun.sunrise + 0.7), off(sun.sunset - 0.7), off(sun.sunset + 0.7)],
    }
  }, [curve, hours, confidence, H0, H1, date, location.lat, location.lon])

  const showNow = nowHour !== undefined && inRange(nowHour)
  const nowX = showNow ? hx(nowHour) : -20
  // Posició de cada icona sobre la corba; si dues queden massa juntes, la segona es desplaça.
  const markers = factors
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => inRange(f.hour))
    .sort((a, b) => a.f.hour - b.f.hour)
    .reduce<{ f: ShownFactor; i: number; x: number }[]>((acc, m) => {
      let x = Math.min(300, Math.max(24, hx(m.f.hour)))
      const prev = acc.at(-1)
      if (prev && x - prev.x < 46) x = Math.min(326, prev.x + 46)
      return [...acc, { ...m, x }]
    }, [])
  const xToHour = (x: number) => H0 + (x / W) * (H1 - H0)
  const spring = { type: 'spring', stiffness: 140, damping: 22 } as const

  return (
    <>
      <div className="relative mt-3.5 aspect-[350/240] overflow-hidden rounded-[28px] bg-surface">
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden="true">
          <defs>
            <linearGradient id="nightGrad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W} y2="0">
              <stop offset={g.night[0]} stopColor="var(--color-night)" stopOpacity="1" />
              <stop offset={g.night[1]} stopColor="var(--color-night)" stopOpacity="0" />
              <stop offset={g.night[2]} stopColor="var(--color-night)" stopOpacity="0" />
              <stop offset={g.night[3]} stopColor="var(--color-night)" stopOpacity="1" />
            </linearGradient>
            {/* La corba es dibuixa d'esquerra a dreta en obrir el dia. */}
            <clipPath id="reveal">
              <motion.rect x="0" y="0" height={H} initial={{ width: 0 }} animate={{ width: W }} transition={{ duration: 0.9, ease: 'easeOut' }} />
            </clipPath>
          </defs>
          <AnimatePresence>
            {layers.night && <motion.rect key="night" x="0" y="0" width={W} height={BOT} fill="url(#nightGrad)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />}
            {layers.hum && g.hum && (
              <motion.path key="hum" d={g.hum} stroke="var(--color-humidity)" strokeWidth="6" strokeLinecap="round" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            )}
          </AnimatePresence>
          <path d={`M0 ${BOT}H${W}`} stroke="#E6EEE7" strokeWidth="2" />
          <AnimatePresence>
            {layers.band && <motion.path key="band" d={g.band} fill="#BFE3CB" initial={{ opacity: 0 }} animate={{ opacity: 0.55, d: g.band }} exit={{ opacity: 0 }} transition={spring} />}
          </AnimatePresence>
          <motion.path initial={false} animate={{ d: g.area }} transition={spring} clipPath="url(#reveal)" fill="var(--color-primary-soft)" opacity={layers.band ? 0.6 : 1} />
          <motion.path
            initial={false}
            animate={{ d: g.line }}
            transition={spring}
            clipPath="url(#reveal)"
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <AnimatePresence>
            {layers.temp && g.temp && (
              <motion.path key="temp" d={g.temp} fill="none" stroke="var(--color-weather)" strokeWidth="2.5" strokeDasharray="2 6" strokeLinecap="round" initial={{ opacity: 0 }} animate={{ opacity: 1, d: g.temp }} exit={{ opacity: 0 }} transition={spring} />
            )}
          </AnimatePresence>
          {showNow && <motion.path animate={{ d: `M${nowX.toFixed(1)} ${TOP - 8}V${BOT}` }} transition={spring} stroke="var(--color-ink)" strokeWidth="2" strokeDasharray="3 5" />}
        </svg>
        <div role="img" aria-label={label} className="absolute inset-0" />

        {layers.temp &&
          g.tempLabels.map((t, i) => (
            <span key={i} className="absolute -translate-x-1/2 -translate-y-full text-[13px] font-bold text-weather" style={{ left: pct(t.x, W), top: pct(t.y, H) }}>
              {t.t}
            </span>
          ))}

        {showNow && (
          <motion.div layout className="absolute top-3 -translate-x-1/2 rounded-full bg-ink px-2.5 py-0.5 text-[13px] font-bold text-white" style={{ left: pct(nowX, W) }}>
            Ara
          </motion.div>
        )}

        {markers.map(({ f, i, x }, k) => {
          const c = STATUS[f.status]
          const Icon = factorByKey[f.key].icon
          return (
            <motion.button
              key={f.key}
              aria-label={`${f.label}: ${c.say}`}
              onClick={() => onPick(i)}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 20, delay: 0.6 + k * 0.1 }}
              whileTap={{ scale: 0.9 }}
              className="absolute -ml-5 -mt-5 grid size-10 place-items-center rounded-full border-[3px] border-white shadow-[0_2px_6px_rgb(20_48_31/0.15)] transition-[left,top] duration-500"
              style={{ background: c.bg, color: c.fg, left: pct(x, W), top: pct(g.ey(xToHour(x)) - 30, H) }}
            >
              <Icon size={20} strokeWidth={2.2} aria-hidden="true" />
            </motion.button>
          )
        })}

        {TICKS[zoom].map((h) => (
          <span key={h} className="absolute bottom-[9px] -translate-x-1/2 text-[13px] font-semibold text-muted" style={{ left: pct(Math.min(330, Math.max(16, hx(h))), W) }}>
            {h % 24} h
          </span>
        ))}

        <div className="absolute bottom-[34px] right-2 flex flex-col gap-1.5">
          <button aria-label="Apropa" disabled={zoom >= 2} onClick={() => setZoom((z) => Math.min(2, z + 1))} className="grid size-11 place-items-center rounded-full bg-bg text-ink transition disabled:opacity-40">
            <Plus size={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
          <button aria-label="Allunya" disabled={zoom <= 0} onClick={() => setZoom((z) => Math.max(0, z - 1))} className="grid size-11 place-items-center rounded-full bg-bg text-ink transition disabled:opacity-40">
            <Minus size={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div aria-label="Capes del gràfic" role="group" className="mt-2.5 grid grid-cols-4 gap-1.5">
        {LAYERS.map((l) => {
          const on = layers[l.key]
          const Icon = l.icon
          return (
            <button
              key={l.key}
              aria-pressed={on}
              onClick={() => setLayers((s) => ({ ...s, [l.key]: !on }))}
              className={`flex h-10 w-full items-center justify-center gap-1.5 rounded-full border-2 px-1 text-[13px] font-bold transition-colors ${on ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-muted'}`}
            >
              <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
              {l.label}
            </button>
          )
        })}
      </div>
    </>
  )
}

const SCALE_ICONS = [
  [Cold, Heat],
  [StressIcon, Calm],
  [Walk, Rest],
]

function Suits({ p }: { p: Prediction }) {
  return (
    <section aria-label="Et convé" className="mt-[18px] flex flex-col gap-3 rounded-3xl bg-surface px-4 py-3.5">
      <h2 className="m-0 font-sans text-[15px] font-bold text-muted">Et convé</h2>
      {suitability(p).map((s, i) => {
        const [L, R] = SCALE_ICONS[i]
        return (
          <div key={s.left} role="img" aria-label={`Et convé: ${s.say}`} className="grid grid-cols-[84px_minmax(0,1fr)_84px] items-center gap-2.5">
            <span className={`flex items-center gap-1.5 text-sm font-semibold ${s.pos < 0.5 ? 'text-ink' : 'text-muted'}`}>
              <L />
              {s.left}
            </span>
            <span className="relative block h-2.5 rounded-full bg-track">
              <motion.span
                className="absolute top-1/2 -ml-3 -mt-3 size-6 rounded-full border-[3px] border-white bg-primary shadow-[0_1px_4px_rgb(20_48_31/0.3)]"
                initial={{ left: '50%' }}
                animate={{ left: `${Math.round(s.pos * 100)}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 16, delay: 0.2 + i * 0.08 }}
              />
            </span>
            <span className={`flex items-center justify-end gap-1.5 text-sm font-semibold ${s.pos > 0.5 ? 'text-ink' : 'text-muted'}`}>
              {s.right}
              <R />
            </span>
          </div>
        )
      })}
    </section>
  )
}

function Factors({ factors, focus, setFocus, tipText }: { factors: ShownFactor[]; focus: number; setFocus: (i: number) => void; tipText: string }) {
  const f = focus >= 0 ? factors[focus] : undefined
  return (
    <>
      <div className="mt-[18px] flex items-start justify-around">
        {factors.map((x, i) => {
          const c = STATUS[x.status]
          const on = i === focus
          const Icon = factorByKey[x.key].icon
          return (
            <motion.button
              key={x.key}
              aria-expanded={on}
              onClick={() => setFocus(on ? -1 : i)}
              whileTap={{ scale: 0.94 }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.07 }}
              className="flex w-[104px] flex-col items-center gap-1.5"
              style={{ color: c.fg }}
            >
              <motion.span
                className="grid size-[68px] place-items-center rounded-full"
                animate={{ borderWidth: on ? 4 : 2 }}
                style={{ background: c.bg, borderColor: c.ring, borderStyle: 'solid' }}
              >
                <Icon size={30} strokeWidth={2} aria-hidden="true" />
              </motion.span>
              <span className="text-center text-sm font-bold">
                {x.label}
                <span className="sr-only">: {c.say}</span>
              </span>
            </motion.button>
          )
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {f ? (
          <motion.div
            key={f.key}
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            <div className="mt-3 flex flex-col gap-2 rounded-[22px] px-4 py-3.5" style={{ background: STATUS[f.status].card }}>
              <p className="m-0 text-[15px] leading-snug text-ink">
                <b style={{ color: STATUS[f.status].fg }}>Per què?</b> {f.why}
              </p>
              <p className="m-0 text-[15px] leading-snug text-ink">
                <b style={{ color: STATUS[f.status].fg }}>Què pots fer:</b> {f.todo}
              </p>
            </div>
          </motion.div>
        ) : (
          <motion.div key="tip" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-3.5 flex items-center gap-2.5 border-t-2 border-track pt-3">
            <Lightbulb size={22} strokeWidth={2.2} className="shrink-0 text-primary" aria-hidden="true" />
            <p className="m-0 text-base font-semibold leading-snug text-ink">{tipText}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

function useWeatherDay(date: string) {
  return useLiveQuery(() => db.weather.where('hour').startsWith(date).toArray(), [date]) ?? []
}

/** Un dia per hores: titular, gràfic, "Et convé", factors i recomanació. */
function DayView({ date, prediction, dayName, isToday }: { date: string; prediction: Prediction; dayName?: string; isToday: boolean }) {
  const hours = useWeatherDay(date)
  const [focus, setFocus] = useState(-1)
  const curve = useMemo(() => energyCurve(prediction.risk, hours, 6, 24), [prediction.risk, hours])
  const win = bestWindow(curve)
  const factors = topFactors(prediction, hours, win.label)
  const title = headline(prediction.risk, curve)
  const now = new Date()

  return (
    <motion.div key={date} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
      <div className="flex flex-col gap-2 pt-3.5">
        {dayName && <span className="text-[15px] font-bold text-muted">{dayName}</span>}
        <h1 className="m-0 text-[28px] leading-tight">{title}</h1>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-primary px-3 py-1.5 text-[15px] font-bold text-white">
          <Sun size={16} strokeWidth={2.4} aria-hidden="true" />
          Millor moment: {win.label}
        </span>
      </div>
      <EnergyChart
        curve={curve}
        hours={hours}
        factors={factors}
        nowHour={isToday ? now.getHours() + now.getMinutes() / 60 : undefined}
        confidence={prediction.confidence}
        date={date}
        label={`Energia prevista per hores. ${title}. Millor moment ${win.label}`}
        onPick={setFocus}
      />
      <Suits p={prediction} />
      <Factors factors={factors} focus={focus} setFocus={setFocus} tipText={tip(prediction.risk, win)} />
    </motion.div>
  )
}

function WeekView({ week, onOpen }: { week: { date: string; prediction: Prediction }[]; onOpen: (i: number) => void }) {
  const weak = week.filter((d) => d.prediction.risk >= 0.5).length
  const title = weak === 0 ? 'Setmana tranquil·la' : weak === 1 ? 'Setmana amb un dia fluix' : `Setmana amb ${weak} dies fluixos`
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <h1 className="m-0 pt-3.5 text-[28px] leading-tight">{title}</h1>
      <div className="mt-3.5 grid grid-cols-7 items-end gap-1 rounded-[28px] bg-surface px-2.5 py-4">
        {week.map((d, i) => {
          const top = [...d.prediction.factors].sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))[0]
          const shown = top ? topFactors({ ...d.prediction, factors: [top] }, [], '')[0] : undefined
          const st = STATUS[top ? statusOf(top.impact) : 'ok']
          const Icon = shown ? factorByKey[shown.key].icon : Sun
          const energy = 1 - d.prediction.risk
          const date = dayOf(d.date)
          const color = i === 0 ? 'var(--color-primary)' : energy < 0.4 ? '#A8CDB5' : '#7CC39A'
          return (
            <motion.button
              key={d.date}
              aria-label={`${WEEKDAY_LONG[date.getDay()]} ${date.getDate()}. Energia ${Math.round(energy * 100)} %. Obre el dia`}
              onClick={() => onOpen(i)}
              whileTap={{ scale: 0.95 }}
              className="flex flex-col items-center gap-2 rounded-2xl py-1"
            >
              <span className="grid size-[30px] place-items-center rounded-full" style={{ background: st.bg, color: st.fg }}>
                <Icon size={18} strokeWidth={2.2} aria-hidden="true" />
              </span>
              <span className="flex h-[170px] w-9 items-end overflow-hidden rounded-[18px] bg-[#EDF4EE]">
                <motion.span
                  className="block w-9 rounded-[18px]"
                  style={{ background: color }}
                  initial={{ height: 0 }}
                  animate={{ height: Math.round(energy * 170) }}
                  transition={{ type: 'spring', stiffness: 110, damping: 16, delay: i * 0.05 }}
                />
              </span>
              <span className={`text-sm text-ink ${i === 0 ? 'font-extrabold' : 'font-semibold'}`}>{WEEKDAY[date.getDay()]}</span>
            </motion.button>
          )
        })}
      </div>
      <p className="mx-0 mt-2.5 text-center text-sm text-muted">Toca un dia per veure'l per hores</p>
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
  const [day, setDay] = useState(-1)
  const pick = (v: View) => {
    setView(v)
    setDay(-1)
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
          <p className="text-muted">Anota com estàs al diari uns quants dies i aquí veuràs com et trobaràs. També pots carregar el pacient de prova a Configuració.</p>
          <Link className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 font-bold text-white" to="/diari">
            Obre el diari
          </Link>
        </div>
      </>
    )

  const today = localDay()
  const content =
    view === 'setmana' && day < 0 ? (
      <WeekView week={p.week} onOpen={setDay} />
    ) : view === 'setmana' ? (
      <DayView
        date={p.week[day].date}
        prediction={p.week[day].prediction}
        isToday={p.week[day].date === today}
        dayName={`${WEEKDAY_LONG[dayOf(p.week[day].date).getDay()]} ${dayOf(p.week[day].date).getDate()}`}
      />
    ) : view === 'dema' ? (
      <DayView date={p.week[1].date} prediction={p.tomorrow} isToday={false} />
    ) : (
      <DayView date={today} prediction={p.today} isToday />
    )

  return (
    <>
      {header}
      <div className="space-y-0">
        <LongSymptomAlert />
        {content}
      </div>
    </>
  )
}
