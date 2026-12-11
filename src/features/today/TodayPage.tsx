import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDownUp, Contrast, Lightbulb, Moon, Sun, Thermometer, Waves, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useMemo, useRef, useState, type Dispatch, type PointerEvent, type SetStateAction } from 'react'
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
import { STATUS, WEEKDAY, bestWindow, dateRange, dayOf, longDate, statusOf, suitability, tip, topFactors, type ShownFactor } from './forecast'
import { Calm, Cold, Heat, Rest, StressIcon, Walk } from './scaleIcons'

type View = 'avui' | 'dema' | 'setmana'
const TABS: { key: View; label: string }[] = [
  { key: 'avui', label: 'Avui' },
  { key: 'dema', label: 'Demà' },
  { key: 'setmana', label: 'Setmana' },
]

/* Geometria del gràfic (valors del prototip). */
const W = 350
const H = 226
const TOP = 46
const BOT = 196
type Range = [number, number]
const FULL: Range = [6, 24]
const FULL_SPAN = FULL[1] - FULL[0]
const MIN_SPAN = 4
const SAMPLES = 60

type Layer = 'night' | 'temp' | 'change' | 'band'
type Layers = Record<Layer, boolean>
const LAYERS: { key: Layer; label: string; icon: LucideIcon }[] = [
  { key: 'night', label: 'Dia/nit', icon: Contrast },
  { key: 'temp', label: 'Temp.', icon: Thermometer },
  { key: 'change', label: 'Canvis', icon: ArrowDownUp },
  { key: 'band', label: 'Marge', icon: Waves },
]

const pct = (v: number, of: number) => `${(v / of) * 100}%`
const smooth = (t: number) => t * t * (3 - 2 * t)
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const spanOf = (len: number) => clamp(len, MIN_SPAN, FULL_SPAN)
const rangeAt = (start: number, len: number): Range => {
  const l = spanOf(len)
  const s = clamp(start, FULL[0], FULL[1] - l)
  return [s, s + l]
}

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

/** Porta el rang visible cap al rang demanat amb una transició curta (o de cop, si cal). */
function useTween(target: Range, instant: boolean): Range {
  const [shown, setShown] = useState(target)
  const cur = useRef(target)
  useEffect(() => {
    const from = cur.current
    if (instant || (from[0] === target[0] && from[1] === target[1])) {
      cur.current = target
      setShown(target)
      return
    }
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 320)
      const e = 1 - (1 - k) ** 3
      const v: Range = [from[0] + (target[0] - from[0]) * e, from[1] + (target[1] - from[1]) * e]
      cur.current = v
      setShown(v)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, instant])
  return shown
}

function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])
  return now
}

interface ChartProps {
  curve: HourEnergy[]
  hours: WeatherHour[]
  factors: ShownFactor[]
  now?: { hour: number; text: string }
  confidence: number
  date: string
  label: string
  layers: Layers
  onPick: (i: number) => void
}

/**
 * Gràfic d'energia per hores. Zoom amb dos dits (o Ctrl + roda), doble toc per ampliar o tornar,
 * i un dit per desplaçar-se quan està ampliat.
 */
function EnergyChart({ curve, hours, factors, now, confidence, date, label, layers, onPick }: ChartProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const { location, reduceMotion } = usePrefs()
  const osReduce = useReducedMotion()
  const [range, setRange] = useState<Range>(FULL)
  const [gesture, setGesture] = useState(false)
  const [H0, H1] = useTween(range, gesture || reduceMotion || !!osReduce)
  const span = H1 - H0
  const zoomed = range[1] - range[0] < FULL_SPAN - 0.01
  const hx = (h: number) => ((h - H0) / span) * W
  const inRange = (h: number) => h >= H0 && h <= H1

  // --- gestos ---
  const box = useRef<HTMLDivElement>(null)
  const pts = useRef(new Map<number, number>())
  const pinch = useRef<{ d0: number; r0: Range; mid: number } | null>(null)
  const pan = useRef<{ x0: number; r0: Range; moved: boolean } | null>(null)
  const hadPinch = useRef(false)
  const lastTap = useRef<{ t: number; x: number } | null>(null)
  const swallowClick = useRef(false)
  const rangeRef = useRef(range)
  useEffect(() => {
    rangeRef.current = range
  }, [range])

  const fracAt = (clientX: number) => {
    const r = box.current!.getBoundingClientRect()
    return clamp((clientX - r.left) / r.width, 0, 1)
  }
  const toggleZoomAt = (clientX: number) => {
    if (zoomed) return setRange(FULL)
    const h = H0 + fracAt(clientX) * span
    setRange(rangeAt(h - 3, 6))
  }

  const down = (e: PointerEvent) => {
    swallowClick.current = false
    pts.current.set(e.pointerId, e.clientX)
    if (pts.current.size === 2) {
      const [a, b] = [...pts.current.values()]
      pinch.current = { d0: Math.max(20, Math.abs(a - b)), r0: range, mid: (fracAt(a) + fracAt(b)) / 2 }
      pan.current = null
      hadPinch.current = true
      setGesture(true)
    } else if (pts.current.size === 1) {
      pan.current = { x0: e.clientX, r0: range, moved: false }
    }
  }
  const move = (e: PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return
    pts.current.set(e.pointerId, e.clientX)
    const p = pinch.current
    if (p && pts.current.size >= 2) {
      const [a, b] = [...pts.current.values()]
      const len0 = p.r0[1] - p.r0[0]
      const len = spanOf((len0 * p.d0) / Math.max(20, Math.abs(a - b)))
      const hMid = p.r0[0] + p.mid * len0
      setRange(rangeAt(hMid - p.mid * len, len))
      return
    }
    const q = pan.current
    if (!q || q.r0[1] - q.r0[0] >= FULL_SPAN - 0.01) return
    const dx = e.clientX - q.x0
    if (!q.moved && Math.abs(dx) < 8) return
    if (!q.moved) {
      q.moved = true
      setGesture(true)
    }
    const len = q.r0[1] - q.r0[0]
    setRange(rangeAt(q.r0[0] - (dx / box.current!.getBoundingClientRect().width) * len, len))
  }
  const end = (e: PointerEvent, isUp: boolean) => {
    if (!pts.current.has(e.pointerId)) return
    pts.current.delete(e.pointerId)
    if (pts.current.size < 2 && pinch.current) {
      pinch.current = null
      setRange((r) => (r[1] - r[0] > FULL_SPAN - 1 ? FULL : r))
    }
    if (pts.current.size > 0) return
    const moved = !!pan.current?.moved
    if (moved) swallowClick.current = true
    const tap = isUp && !moved && !hadPinch.current && !(e.target as Element).closest('button')
    pan.current = null
    hadPinch.current = false
    setGesture(false)
    if (!tap) return
    const last = lastTap.current
    if (last && e.timeStamp - last.t < 320 && Math.abs(e.clientX - last.x) < 30) {
      lastTap.current = null
      toggleZoomAt(e.clientX)
    } else lastTap.current = { t: e.timeStamp, x: e.clientX }
  }

  useEffect(() => {
    const el = box.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return // pessigar al trackpad arriba com a Ctrl + roda
      e.preventDefault()
      const r = rangeRef.current
      const len0 = r[1] - r[0]
      const len = spanOf(len0 * Math.exp(e.deltaY * 0.01))
      const rect = el.getBoundingClientRect()
      const f = clamp((e.clientX - rect.left) / rect.width, 0, 1)
      setRange(len > FULL_SPAN - 0.5 ? FULL : rangeAt(r[0] + f * len0 - f * len, len))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  // --- geometria ---
  const e = curve.map((c) => ({ hour: c.hour, v: c.energy }))
  const ey = (h: number) => BOT - interp(e, h) * (BOT - TOP)
  const hs = Array.from({ length: SAMPLES + 1 }, (_, i) => H0 + (span * i) / SAMPLES)
  const line = toPath(hs.map((h) => [hx(h), ey(h)]))
  const area = `${line} L${W} ${BOT} L0 ${BOT} Z`
  const margin = 12 + (1 - confidence) * 12
  const band = `${toPath(hs.map((h) => [hx(h), ey(h) - margin]))} ${toPath(hs.map((h) => [hx(h), ey(h) + margin] as [number, number]).reverse()).replace('M', 'L')} Z`
  const ints = Array.from({ length: Math.floor(H1) - Math.ceil(H0) + 1 }, (_, i) => Math.ceil(H0) + i)

  // Temperatura i canvis bruscos, normalitzats a l'alçada del gràfic (sobre tot el dia, no només el zoom).
  const temps = weatherPoints(hours, (h) => h.temp)
  const halfHours = Array.from({ length: FULL_SPAN * 2 + 1 }, (_, i) => FULL[0] + i / 2)
  const tAll = halfHours.map((h) => interp(temps, h))
  const tlo = Math.min(...tAll)
  const thi = Math.max(...tAll)
  const ty = (h: number) => BOT - 26 - ((interp(temps, h) - tlo) / Math.max(1, thi - tlo)) * (BOT - 26 - (TOP + 14))
  const tempLine = temps.length ? toPath(hs.map((h) => [hx(h), ty(h)])) : ''
  const hMax = ints.reduce((a, b) => (interp(temps, b) > interp(temps, a) ? b : a), ints[0])
  const hMin = ints.reduce((a, b) => (interp(temps, b) <= interp(temps, a) ? b : a), ints[0])
  const rate = (h: number) => interp(temps, h + 1.5) - interp(temps, h - 1.5)
  const rMax = Math.max(...halfHours.map((h) => Math.abs(rate(h))))
  const norm = Math.max(6, rMax)
  const changeBars = ints
    .filter((h) => Math.abs(rate(h)) >= 2)
    .map((h) => `M${hx(h).toFixed(1)} ${BOT}V${(BOT - (Math.abs(rate(h)) / norm) * 50).toFixed(1)}`)
    .join(' ')
  const hRate = ints.reduce((a, b) => (Math.abs(rate(b)) > Math.abs(rate(a)) ? b : a), ints[0])
  const changeLabel =
    temps.length && Math.abs(rate(hRate)) >= 2
      ? { x: clamp(hx(hRate), 30, 320), y: BOT - 54, t: `${rate(hRate) > 0 ? '+' : '−'}${Math.abs(Math.round(rate(hRate)))}° en 3 h` }
      : { x: W / 2, y: BOT - 12, t: 'Sense canvis bruscos' }

  // Dia i nit
  const sun = sunTimes(date, location.lat, location.lon)
  const nights = (
    [
      [FULL[0], sun.sunrise],
      [sun.sunset, FULL[1]],
    ] as Range[]
  )
    .filter(([a, b]) => b > H0 && a < H1)
    .map(([a, b]) => ({ x: hx(Math.max(H0, a)), w: hx(Math.min(H1, b)) - hx(Math.max(H0, a)) }))
  const edges = [sun.sunrise, sun.sunset].filter(inRange).map(hx)
  const showNow = !!now && inRange(now.hour)
  const nowX = showNow ? hx(now.hour) : -40
  const sky: { x: number; icon: LucideIcon; color: string }[] = []
  if (inRange((sun.sunrise + sun.sunset) / 2)) sky.push({ x: hx((sun.sunrise + sun.sunset) / 2), icon: Sun, color: '#C98A00' })
  if (H1 > sun.sunset + 1) sky.push({ x: hx((Math.max(sun.sunset, H0) + H1) / 2), icon: Moon, color: '#5A6A9C' })
  if (H0 < sun.sunrise - 1) sky.push({ x: hx((H0 + Math.min(sun.sunrise, H1)) / 2), icon: Moon, color: '#5A6A9C' })
  const skyShown = sky.filter((k) => !(showNow && Math.abs(k.x - nowX) < 50))

  // Marques horàries: cada 3 h, i més sovint com més s'amplia.
  const step = span > 12 ? 3 : span > 7 ? 2 : 1
  const ticks: number[] = []
  for (let t = Math.ceil(H0 / step) * step; t <= H1; t += step) if (t > H0 + 0.2 && t < H1 - 0.2) ticks.push(t)

  // Icones dels factors sobre la corba; si dues queden massa juntes, la segona es desplaça.
  const markers = factors
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => inRange(f.hour))
    .sort((a, b) => a.f.hour - b.f.hour)
    .reduce<{ f: ShownFactor; i: number; x: number }[]>((acc, m) => {
      let x = clamp(hx(m.f.hour), 24, 326)
      const prev = acc.at(-1)
      if (prev && x - prev.x < 46) x = Math.min(326, prev.x + 46)
      return [...acc, { ...m, x }]
    }, [])
  const xToHour = (x: number) => H0 + (x / W) * span
  const markerAt = markers.map(({ x }) => ({ x, y: ey(xToHour(x)) - 30 }))
  // Màxima i mínima; si una icona de factor tapa l'etiqueta, l'etiqueta va a sota de la línia.
  const tempLabels = temps.length
    ? [...new Set([hMax, hMin])].map((h) => {
        const x = clamp(hx(h), 24, 325)
        const blocked = markerAt.some((m) => Math.abs(m.x - x) < 34 && Math.abs(m.y - (ty(h) - 14)) < 34)
        return { x, y: blocked ? ty(h) + 24 : ty(h) - 6, t: `${Math.round(interp(temps, h))}°` }
      })
    : []
  const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }

  return (
    <>
      <div
        ref={box}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={(ev) => end(ev, true)}
        onPointerCancel={(ev) => end(ev, false)}
        onPointerLeave={(ev) => end(ev, false)}
        onClickCapture={(ev) => {
          if (!swallowClick.current) return
          swallowClick.current = false
          ev.stopPropagation()
        }}
        className="relative mt-2.5 aspect-[350/226] touch-pan-y select-none overflow-hidden rounded-[28px] bg-surface"
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden="true">
          <defs>
            <filter id={`${uid}soft`} x="-50%" y="0" width="200%" height="100%">
              <feGaussianBlur stdDeviation="2.5" />
            </filter>
            {/* La corba es dibuixa d'esquerra a dreta en obrir el dia. */}
            <clipPath id={`${uid}reveal`}>
              <motion.rect x="0" y="0" height={H} initial={{ width: 0 }} animate={{ width: W }} transition={{ duration: 0.9, ease: 'easeOut' }} />
            </clipPath>
          </defs>
          <AnimatePresence>
            {layers.night && (
              <motion.g key="night" {...fade}>
                {nights.map((n) => (
                  <rect key={n.x} x={n.x} y="0" width={Math.max(0, n.w)} height={BOT} fill="var(--color-night)" />
                ))}
                {edges.map((x) => (
                  <path key={x} d={`M${x.toFixed(1)} 0V${BOT}`} stroke="var(--color-night-edge)" strokeWidth="4" filter={`url(#${uid}soft)`} />
                ))}
              </motion.g>
            )}
          </AnimatePresence>
          {ticks.map((t) => (
            <path key={t} d={`M${hx(t).toFixed(1)} ${TOP - 6}V${BOT}`} stroke="var(--color-tick)" strokeWidth="1.5" strokeDasharray="3 5" />
          ))}
          <path d={`M0 ${BOT}H${W}`} stroke="var(--color-line)" strokeWidth="2" />
          <AnimatePresence>{layers.band && <motion.path key="band" d={band} fill="#BFE3CB" initial={{ opacity: 0 }} animate={{ opacity: 0.6 }} exit={{ opacity: 0 }} />}</AnimatePresence>
          <g clipPath={`url(#${uid}reveal)`}>
            <path d={area} fill="var(--color-primary-soft)" opacity={layers.band ? 0.6 : 1} style={{ transition: 'opacity .3s' }} />
            <path d={line} fill="none" stroke="var(--color-primary)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <AnimatePresence>
            {layers.change && changeBars && (
              <motion.path key="change" d={changeBars} stroke="var(--color-change)" strokeWidth="5" strokeLinecap="round" initial={{ opacity: 0 }} animate={{ opacity: 0.75 }} exit={{ opacity: 0 }} />
            )}
            {layers.temp && tempLine && (
              <motion.path
                key="temp"
                d={tempLine}
                fill="none"
                stroke="var(--color-weather)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.85 }}
                exit={{ opacity: 0 }}
              />
            )}
          </AnimatePresence>
          {showNow && (
            <>
              <path d={`M${nowX.toFixed(1)} 36V${BOT}`} stroke="var(--color-ink)" strokeWidth="2.5" />
              <motion.circle cx={nowX} cy={ey(now.hour)} r="8" fill="#fff" stroke="var(--color-ink)" strokeWidth="4" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.9, type: 'spring', stiffness: 400, damping: 18 }} />
            </>
          )}
        </svg>
        <div role="img" aria-label={label} className="absolute inset-0" />

        <AnimatePresence>
          {layers.night &&
            skyShown.map((k) => {
              const Icon = k.icon
              return (
                <motion.span key={`${k.icon === Sun ? 's' : 'm'}${k.x > W / 2 ? 'r' : 'l'}`} {...fade} className="pointer-events-none absolute top-3 -ml-[11px]" style={{ left: pct(k.x, W), color: k.color }}>
                  <Icon size={22} strokeWidth={2} className="opacity-60" aria-hidden="true" />
                </motion.span>
              )
            })}
          {layers.temp &&
            tempLabels.map((t, i) => (
              <motion.span key={`t${i}`} {...fade} className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-md bg-white/85 px-[3px] text-[13px] font-bold text-weather" style={{ left: pct(t.x, W), top: pct(t.y, H) }}>
                {t.t}
              </motion.span>
            ))}
          {layers.change && temps.length > 0 && (
            <motion.span key="cl" {...fade} className="pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md bg-white/85 px-[3px] text-[13px] font-bold text-change-ink" style={{ left: pct(changeLabel.x, W), top: pct(changeLabel.y, H) }}>
              {changeLabel.t}
            </motion.span>
          )}
        </AnimatePresence>

        {showNow && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9 }}
            className="pointer-events-none absolute top-2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-3 py-1 text-sm font-bold text-white shadow-[0_2px_6px_rgb(20_48_31/0.25)]"
            style={{ left: pct(clamp(nowX, 52, W - 52), W) }}
          >
            Ara · {now.text}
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
              className="absolute -ml-5 -mt-5 grid size-10 place-items-center rounded-full border-[3px] border-white shadow-[0_2px_6px_rgb(20_48_31/0.15)]"
              style={{ background: c.bg, color: c.fg, left: pct(x, W), top: pct(ey(xToHour(x)) - 30, H) }}
            >
              <Icon size={20} strokeWidth={2.2} aria-hidden="true" />
            </motion.button>
          )
        })}

        {ticks.map((t) => (
          <span key={t} className="pointer-events-none absolute bottom-2 -translate-x-1/2 text-sm font-bold text-ink" style={{ left: pct(clamp(hx(t), 12, W - 12), W) }}>
            {t % 24}
          </span>
        ))}
      </div>

      <div className="mt-1 flex h-7 items-center justify-center">
        <AnimatePresence mode="wait" initial={false}>
          {zoomed ? (
            <motion.button
              key="reset"
              {...fade}
              onClick={() => setRange(FULL)}
              className="relative h-8 rounded-2xl border-2 border-line bg-surface px-3.5 text-[13px] font-bold text-ink after:absolute after:-inset-2 after:content-['']"
            >
              Veure el dia sencer
            </motion.button>
          ) : (
            <motion.span key="hint" {...fade} className="text-[13px] text-muted">
              Pessiga per ampliar
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </>
  )
}

function LayerPills({ layers, setLayers }: { layers: Layers; setLayers: Dispatch<SetStateAction<Layers>> }) {
  return (
    <div aria-label="Capes del gràfic" role="group" className="mt-2.5 grid grid-cols-4 gap-1.5">
      {LAYERS.map((l) => {
        const on = layers[l.key]
        const Icon = l.icon
        return (
          <motion.button
            key={l.key}
            aria-pressed={on}
            whileTap={{ scale: 0.95 }}
            onClick={() => setLayers((s) => ({ ...s, [l.key]: !on }))}
            className={`flex h-10 w-full items-center justify-center gap-[5px] rounded-full border-2 px-1 text-[13px] font-bold transition-colors ${on ? 'border-ink bg-ink text-white' : 'border-line bg-surface text-muted'}`}
          >
            <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
            {l.label}
          </motion.button>
        )
      })}
    </div>
  )
}

const SCALE_ICONS = [
  [Cold, Heat],
  [StressIcon, Calm],
  [Walk, Rest],
]

function Suits({ p }: { p: Prediction }) {
  return (
    <section aria-label="Et convé" className="flex min-h-[132px] flex-col gap-2 rounded-[22px] bg-surface px-3.5 py-2.5">
      <h2 className="m-0 font-sans text-[13px] font-bold text-muted">Et convé</h2>
      {suitability(p).map((s, i) => {
        const [L, R] = SCALE_ICONS[i]
        return (
          <div key={s.left} role="img" aria-label={`Et convé: ${s.say}`} className="grid h-6 grid-cols-[82px_minmax(0,1fr)_82px] items-center gap-2.5">
            <span className={`flex items-center gap-[5px] text-sm font-semibold ${s.pos < 0.5 ? 'text-ink' : 'text-muted'}`}>
              <L />
              {s.left}
            </span>
            <span className="relative block h-2 rounded bg-track">
              <motion.span
                className="absolute top-1/2 -ml-[11px] -mt-[11px] size-[22px] rounded-full border-[3px] border-white bg-primary shadow-[0_1px_4px_rgb(20_48_31/0.3)]"
                initial={{ left: '50%' }}
                animate={{ left: `${Math.round(s.pos * 100)}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 16, delay: 0.2 + i * 0.08 }}
              />
            </span>
            <span className={`flex items-center justify-end gap-[5px] text-sm font-semibold ${s.pos > 0.5 ? 'text-ink' : 'text-muted'}`}>
              {s.right}
              <R />
            </span>
          </div>
        )
      })}
    </section>
  )
}

/** "Et convé" (o el detall del factor tocat, al mateix lloc), els tres factors i la recomanació. */
function Panel({ p, factors, focus, setFocus, tipText }: { p: Prediction; factors: ShownFactor[]; focus: number; setFocus: (i: number) => void; tipText: string }) {
  const f = focus >= 0 ? factors[focus] : undefined
  return (
    <>
      <div className="mt-2.5">
        <AnimatePresence mode="wait" initial={false}>
          {f ? (
            <motion.div
              key={f.key}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              className="flex min-h-[132px] flex-col gap-1.5 rounded-[22px] px-4 py-3"
              style={{ background: STATUS[f.status].card }}
            >
              <p className="m-0 text-[15px] leading-[1.35] text-ink">
                <b style={{ color: STATUS[f.status].fg }}>Per què?</b> {f.why}
              </p>
              <p className="m-0 text-[15px] leading-[1.35] text-ink">
                <b style={{ color: STATUS[f.status].fg }}>Què pots fer:</b> {f.todo}
              </p>
            </motion.div>
          ) : (
            <motion.div key="suits" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.18 }}>
              <Suits p={p} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-3 flex items-start justify-around">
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
              className="flex w-[104px] flex-col items-center gap-[5px]"
              style={{ color: c.fg }}
            >
              <motion.span className="grid size-[60px] place-items-center rounded-full" animate={{ borderWidth: on ? 4 : 2 }} style={{ background: c.bg, borderColor: c.ring, borderStyle: 'solid' }}>
                <Icon size={28} strokeWidth={2} aria-hidden="true" />
              </motion.span>
              <span className="text-center text-sm font-bold">
                {x.label}
                <span className="sr-only">: {c.say}</span>
              </span>
            </motion.button>
          )
        })}
      </div>

      <div className="mt-2.5 flex items-center gap-2.5 border-t-2 border-track pt-2.5">
        <Lightbulb size={22} strokeWidth={2.2} className="shrink-0 text-primary" aria-hidden="true" />
        <p className="m-0 text-[15px] font-semibold leading-[1.35] text-ink">{tipText}</p>
      </div>
    </>
  )
}

function TitleRow({ title, best }: { title: string; best?: string }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-2.5 pt-2.5">
      <h1 className="m-0 text-2xl leading-[1.15]">{title}</h1>
      {best && (
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-sm font-bold text-white">
          <Sun size={16} strokeWidth={2.4} aria-hidden="true" />
          Millor: {best}
        </span>
      )}
    </div>
  )
}

const NO_HOURS: WeatherHour[] = []

/** Dades d'un dia: meteo, corba d'energia, millor franja i els tres factors principals. */
function useDay(date: string, prediction: Prediction) {
  const hours = useLiveQuery(() => db.weather.where('hour').startsWith(date).toArray(), [date]) ?? NO_HOURS
  const curve = useMemo(() => energyCurve(prediction.risk, hours, 6, 24), [prediction.risk, hours])
  const win = bestWindow(curve)
  return { hours, curve, win, factors: topFactors(prediction, hours, win.label) }
}

interface DayProps {
  date: string
  prediction: Prediction
  isToday: boolean
  layers: Layers
  setLayers: Dispatch<SetStateAction<Layers>>
}

/** Un dia per hores: data, capes, gràfic, "Et convé", factors i recomanació. */
function DayView({ date, prediction, isToday, layers, setLayers }: DayProps) {
  const { hours, curve, win, factors } = useDay(date, prediction)
  const [focus, setFocus] = useState(-1)
  const now = useNow()
  const title = longDate(date)
  return (
    <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
      <TitleRow title={title} best={win.label} />
      <LayerPills layers={layers} setLayers={setLayers} />
      <EnergyChart
        curve={curve}
        hours={hours}
        factors={factors}
        now={isToday ? { hour: now.getHours() + now.getMinutes() / 60, text: `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}` } : undefined}
        confidence={prediction.confidence}
        date={date}
        layers={layers}
        label={`Energia prevista per hores, ${title}. Millor moment ${win.label}`}
        onPick={setFocus}
      />
      <Panel p={prediction} factors={factors} focus={focus} setFocus={setFocus} tipText={tip(prediction.risk, win)} />
    </motion.div>
  )
}

function WeekView({ week, today, onOpen }: { week: { date: string; prediction: Prediction }[]; today: Prediction; onOpen: (i: number) => void }) {
  const { win, factors } = useDay(week[0].date, today)
  const [focus, setFocus] = useState(-1)
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <TitleRow title={dateRange(week[0].date, week.at(-1)!.date)} />
      <div className="mt-2.5 grid grid-cols-7 items-end gap-1 rounded-[28px] bg-surface px-2.5 py-4">
        {week.map((d, i) => {
          const top = [...d.prediction.factors].sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))[0]
          const shown = top ? topFactors({ ...d.prediction, factors: [top] }, [], '')[0] : undefined
          const st = STATUS[top ? statusOf(top.impact) : 'ok']
          const Icon = shown ? factorByKey[shown.key].icon : Sun
          const energy = 1 - d.prediction.risk
          const color = i === 0 ? 'var(--color-primary)' : energy < 0.4 ? '#A8CDB5' : '#7CC39A'
          return (
            <motion.button key={d.date} aria-label={`${longDate(d.date)}. Energia ${Math.round(energy * 100)} %. Obre el dia`} onClick={() => onOpen(i)} whileTap={{ scale: 0.95 }} className="flex flex-col items-center gap-2 rounded-2xl py-1">
              <span className="grid size-[30px] place-items-center rounded-full" style={{ background: st.bg, color: st.fg }}>
                <Icon size={18} strokeWidth={2.2} aria-hidden="true" />
              </span>
              <span className="flex h-[130px] w-9 items-end overflow-hidden rounded-[18px] bg-[#EDF4EE]">
                <motion.span
                  className="block w-9 rounded-[18px]"
                  style={{ background: color }}
                  initial={{ height: 0 }}
                  animate={{ height: Math.round(energy * 130) }}
                  transition={{ type: 'spring', stiffness: 110, damping: 16, delay: i * 0.05 }}
                />
              </span>
              <span className={`text-sm text-ink ${i === 0 ? 'font-extrabold' : 'font-semibold'}`}>{WEEKDAY[dayOf(d.date).getDay()]}</span>
            </motion.button>
          )
        })}
      </div>
      <p className="mx-0 mt-2 text-center text-sm text-muted">Toca un dia per veure'l per hores</p>
      <Panel p={today} factors={factors} focus={focus} setFocus={setFocus} tipText={tip(today.risk, win)} />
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
  const [layers, setLayers] = useState<Layers>({ night: true, temp: false, change: false, band: false })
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
  const shared = { layers, setLayers }
  const content =
    view === 'setmana' && day < 0 ? (
      <WeekView key="week" week={p.week} today={p.today} onOpen={setDay} />
    ) : view === 'setmana' ? (
      <DayView key={p.week[day].date} date={p.week[day].date} prediction={p.week[day].prediction} isToday={p.week[day].date === today} {...shared} />
    ) : view === 'dema' ? (
      <DayView key="dema" date={p.week[1].date} prediction={p.tomorrow} isToday={false} {...shared} />
    ) : (
      <DayView key="avui" date={today} prediction={p.today} isToday {...shared} />
    )

  return (
    <>
      {header}
      <LongSymptomAlert />
      {content}
    </>
  )
}
