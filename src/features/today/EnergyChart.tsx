import { CircleCheck, type LucideIcon } from 'lucide-react'
import { animate, AnimatePresence, motion, useIsPresent, useMotionValue, useReducedMotion } from 'motion/react'
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { factorByKey } from '../../core/catalog'
import type { WeatherHour } from '../../core/db'
import { usePrefs, useTargetScale } from '../../core/prefs/prefs'
import { useWidth } from '../../ui/useWidth'
import { Sheet } from '../../ui/Sheet'
import { bandEdges, bandOf, energyAt, marginAt, type HourEnergy } from '../../core/predictor'
import { STATUS, type ShownFactor } from './forecast'
import { chartPlacement, layoutRecords } from './chartPlacement'
import { LAYERS, type LayerKey, type Layers } from './layers'
import { useFitGroup } from '../../ui/kit'
import { POP, TAP_ROUND } from '../../ui/motion'

/* Geometria del gràfic. */
const W = 350
const H = 212
const TOP = 34
const BOT = 186
type Range = [number, number]
const FULL: Range = [6, 24]
const FULL_SPAN = FULL[1] - FULL[0]
const MIN_SPAN = 4
const SAMPLES = 72
/** Color de cada «Com estic» segons com estaves (com el número de dalt). */
const REPORT_TONE = { good: 'bg-good-soft text-good', warn: 'bg-warn-soft text-warn', bad: 'bg-danger-soft text-danger' } as const
const REPORT_INK = { good: 'text-good', warn: 'text-warn', bad: 'text-danger' } as const
/** Registres teus (episodis i «Com estic»): quadrats, com una nota. Els factors són rodons: així no es confonen. */
const BALL = "absolute -ml-[22px] -mt-[22px] grid size-11 place-items-center rounded-[14px] border-[3px] border-surface shadow-ball after:absolute after:-inset-px after:content-['']"

const pct = (v: number, of: number) => `${(v / of) * 100}%`
const smooth = (t: number) => t * t * (3 - 2 * t)
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const spanOf = (len: number) => clamp(len, MIN_SPAN, FULL_SPAN)
const rangeAt = (start: number, len: number): Range => {
  const l = spanOf(len)
  const s = clamp(start, FULL[0], FULL[1] - l)
  return [s, s + l]
}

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

const WIPE = { duration: 0.5, ease: 'easeOut' } as const

function RevealLayer({ id, instant, children }: { id: string; instant: boolean; children: ReactNode }) {
  const present = useIsPresent()
  const width = useMotionValue(0)
  useLayoutEffect(() => {
    if (!present || instant) return
    width.set(0)
    const wipe = animate(width, W, WIPE)
    return () => wipe.stop()
  }, [present, instant, width])

  return (
    <motion.g initial={false} animate={{ opacity: 1, transition: { duration: 0 } }} exit={{ opacity: 0, transition: instant ? { duration: 0 } : undefined }}>
      <defs>
        <clipPath id={id}><motion.rect height={H} width={instant ? W : width} /></clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>{children}</g>
    </motion.g>
  )
}

export interface Point {
  hour: number
  energy: number
}

/** Episodi registrat aquell dia (símptoma o brot), a la seva hora. */
export interface Mark {
  id: number
  hour: number
  icon: LucideIcon
  label: string
}

type ChartRecord = Mark & { energy?: number }

const recordKey = (r: ChartRecord) => `${r.energy === undefined ? 'e' : 'r'}${r.id}`

interface ChartProps {
  curve: HourEnergy[]
  hours: WeatherHour[]
  factors: ShownFactor[]
  /** Hora actual (només avui). */
  now?: { hour: number; text: string }
  confidence: number
  /** Marge per dalt i per baix a cada hora (0-1). Per defecte, el genèric segons la confiança. */
  margin?: (h: number) => { up: number; down: number }
  label: string
  layers: Layers
  /** Dades mesurades pel rellotge fins ara. */
  measured: Point[]
  /** Els «Com estic» de la persona, a la seva hora. */
  reports?: (Point & { id: number })[]
  /** En tocar un «Com estic» s'obre la seva fitxa (amb «Esborra»). */
  onReport?: (id: number) => void
  /** Episodis registrats aquell dia. */
  episodes?: Mark[]
  /** En tocar un episodi s'obre la seva fitxa. */
  onEpisode?: (id: number) => void
  onPick: (i: number) => void
  onToggle?: (k: LayerKey) => void
  /** Capes que es poden tocar (per defecte, totes). L'enllaç per a amics n'amaga algunes. */
  chips?: LayerKey[]
  /** Hora triada amb el dit (null = cap). El número de dalt passa a ser el d'aquella hora. */
  scrub?: number | null
  onScrub?: (hour: number | null) => void
}

/**
 * Gràfic d'energia per hores (decisions del 12/12): corba neutra; fins ara, punts del rellotge;
 * des d'ara, previsió discontínua amb el marge. Un dit sobre el
 * gràfic tria una hora (i es pot arrossegar); dos dits amplien i desplacen (o Ctrl + roda); un cop ampliat, arrossegar amb un dit desplaça (l'hora es tria amb un toc), i un
 * doble toc amplia o torna al dia sencer.
 */
export function EnergyChart({ curve, hours, factors, now, confidence, margin, label, layers, measured, reports = [], onReport, episodes = [], onEpisode, onPick, onToggle, chips, scrub: scrubProp, onScrub }: ChartProps) {
  const [scrubOwn, setScrubOwn] = useState<number | null>(null)
  const scrub = scrubProp !== undefined ? scrubProp : scrubOwn
  const setScrub = (h: number | null) => {
    setScrubOwn(h)
    onScrub?.(h)
  }
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const { reduceMotion } = usePrefs()
  const targetScale = useTargetScale()
  const osReduce = useReducedMotion()
  const instant = reduceMotion || !!osReduce
  const [range, setRange] = useState<Range>(FULL)
  const [listed, setListed] = useState<ChartRecord[] | null>(null)
  const [gesture, setGesture] = useState(false)
  const [H0, H1] = useTween(range, gesture || instant)
  const span = H1 - H0
  const zoomed = range[1] - range[0] < FULL_SPAN - 0.01
  const hx = (h: number) => ((h - H0) / span) * W
  const inRange = (h: number) => h >= H0 && h <= H1

  // --- gestos ---
  const [box, width] = useWidth<HTMLDivElement>(0)
  const pts = useRef(new Map<number, number>())
  const pinch = useRef<{ d0: number; r0: Range; mid: number } | null>(null)
  const pan = useRef<{ x0: number; r0: Range; moved: boolean; onButton: boolean } | null>(null)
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
  const scrubAt = (clientX: number) => {
    const h = H0 + fracAt(clientX) * span
    setScrub(clamp(Math.round(h * 4) / 4, FULL[0], FULL[1]))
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
      const onButton = !!(e.target as Element).closest('button')
      pan.current = { x0: e.clientX, r0: range, moved: false, onButton }
      // Ampliat, arrossegar desplaça: l'hora només es tria amb un toc (en aixecar el dit).
      if (!onButton && !zoomed) scrubAt(e.clientX)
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
      const midNow = (fracAt(a) + fracAt(b)) / 2
      setRange(rangeAt(hMid - midNow * len, len))
      return
    }
    const q = pan.current
    if (!q) return
    const len = q.r0[1] - q.r0[0]
    const canPan = len < FULL_SPAN - 0.01
    if (q.onButton && !canPan) return
    if (!q.moved && Math.abs(e.clientX - q.x0) < (canPan ? 8 : 4)) return
    if (!q.moved) {
      q.moved = true
      setGesture(true)
      if (canPan) box.current!.setPointerCapture(e.pointerId)
    }
    if (canPan) setRange(rangeAt(q.r0[0] - ((e.clientX - q.x0) / box.current!.clientWidth) * len, len))
    else scrubAt(e.clientX)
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
    if (zoomed) scrubAt(e.clientX)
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
      const r = rangeRef.current
      const len0 = r[1] - r[0]
      if (!e.ctrlKey) {
        // Ampliat, el desplaçament horitzontal del trackpad (o Maj + roda) mou el gràfic.
        if (len0 > FULL_SPAN - 0.01 || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
        e.preventDefault()
        setRange(rangeAt(r[0] + (e.deltaX / el.clientWidth) * len0, len0))
        return
      }
      e.preventDefault() // pessigar al trackpad arriba com a Ctrl + roda
      const len = spanOf(len0 * Math.exp(e.deltaY * 0.01))
      const rect = el.getBoundingClientRect()
      const f = clamp((e.clientX - rect.left) / rect.width, 0, 1)
      setRange(len > FULL_SPAN - 0.5 ? FULL : rangeAt(r[0] + f * len0 - f * len, len))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [box])

  // --- geometria ---
  const ey = (h: number) => BOT - energyAt(curve, h) * (BOT - TOP)
  const yOf = (energy: number) => BOT - energy * (BOT - TOP)
  const from = now ? clamp(now.hour, H0, H1) : H0
  const fs = Array.from({ length: SAMPLES + 1 }, (_, i) => from + ((H1 - from) * i) / SAMPLES)
  const all = Array.from({ length: SAMPLES + 1 }, (_, i) => H0 + (span * i) / SAMPLES)
  const area = `${toPath(all.map((h) => [hx(h), ey(h)]))} L${W} ${BOT} L0 ${BOT} Z`
  const forecast = H1 > from + 0.05 ? toPath(fs.map((h) => [hx(h), ey(h)])) : ''
  // Fins ara: una línia de punts que uneix el que ha mesurat el rellotge (com has estat).
  const seen = measured.filter((m) => m.hour >= H0 - 0.5 && m.hour <= H1 + 0.5).sort((a, b) => a.hour - b.hour)
  const pastLine = seen.length > 1 ? toPath(seen.map((m) => [hx(m.hour), yOf(m.energy)])) : ''
  const ahead = (h: number) => (now ? h - now.hour : h - 6)
  // Franja: estreta ara i més ampla com més lluny.
  const edge = (h: number, side: 1 | -1) => {
    const m = margin?.(h) ?? { up: marginAt(confidence, ahead(h)), down: marginAt(confidence, ahead(h)) }
    const { lo, hi } = bandEdges(energyAt(curve, h), m.up, m.down)
    return side > 0 ? hi : lo
  }
  const band = forecast
    ? `${toPath(fs.map((h) => [hx(h), yOf(edge(h, 1))]))} ${toPath(fs.map((h) => [hx(h), yOf(edge(h, -1))] as [number, number]).reverse()).replace('M', 'L')} Z`
    : ''

  // Temperatura (normalitzada a l'alçada del gràfic sobre tot el dia) i canvis bruscos.
  const temps = hours.map((h) => ({ hour: Number(h.hour.slice(11, 13)), v: h.temp })).sort((a, b) => a.hour - b.hour)
  const halfHours = Array.from({ length: FULL_SPAN * 2 + 1 }, (_, i) => FULL[0] + i / 2)
  const tAll = halfHours.map((h) => interp(temps, h))
  const tlo = Math.min(...tAll)
  const thi = Math.max(...tAll)
  let tempTop = TOP + 12
  const ty = (h: number) => BOT - 18 - ((interp(temps, h) - tlo) / Math.max(1, thi - tlo)) * (BOT - 18 - tempTop)
  const sampleTemp = () => all.map((h): [number, number] => [hx(h), ty(h)])
  let tempPoints = sampleTemp()
  const ints = Array.from({ length: Math.floor(H1) - Math.ceil(H0) + 1 }, (_, i) => Math.ceil(H0) + i)
  const hMax = ints.reduce((a, b) => (interp(temps, b) > interp(temps, a) ? b : a), ints[0])
  const hMin = ints.reduce((a, b) => (interp(temps, b) <= interp(temps, a) ? b : a), ints[0])

  const chipsRef = useFitGroup<HTMLDivElement>()
  const shownLayers = LAYERS.filter((l) => !chips || chips.includes(l.key))
  // Resum per a lectors de pantalla: el que la corba diu a qui la veu (tot el dia, encara que estigui ampliat).
  const score = (h: number) => Math.round(energyAt(curve, h) * 100)
  const next = Array.from({ length: FULL_SPAN + 1 }, (_, i) => FULL[0] + i).filter((h) => !now || h > now.hour)
  const best = next.reduce((a, b) => (score(b) > score(a) ? b : a), next[0])
  const worst = next.reduce((a, b) => (score(b) < score(a) ? b : a), next[0])
  const summary = [
    label,
    now && curve.length ? `Ara, ${score(now.hour)} sobre 100` : '',
    next.length && curve.length
      ? `${now ? 'Previsió per a la resta del dia' : 'Previsió'}: el més alt, ${score(best)} a les ${best} h; el més baix, ${score(worst)} a les ${worst} h`
      : '',
    temps.length && shownLayers.some((l) => l.key === 'temp') ? `Temperatura: mínima ${Math.round(tlo)} graus, màxima ${Math.round(thi)}` : '',
  ]
    .filter(Boolean)
    .join('. ')

  const showNow = !!now && inRange(now.hour)
  const nowX = showNow ? hx(now!.hour) : -40
  const showScrub = scrub !== null && inRange(scrub)
  const scrubX = showScrub ? hx(scrub!) : -40
  const hhmm = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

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
      let x = clamp(hx(m.f.hour), 22, W - 22)
      const prev = acc.at(-1)
      if (prev && x - prev.x < 44) x = Math.min(W - 22, prev.x + 44)
      return [...acc, { ...m, x }]
    }, [])
  const xToHour = (x: number) => H0 + (x / W) * span
  const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }

  // Episodis que coincideixen al gràfic (les boles es trepitjarien): van al mateix grup. En ampliar se separen.
  let groups = [...episodes]
    .filter((e) => inRange(e.hour))
    .sort((a, b) => a.hour - b.hour)
    .reduce<{ x: number; items: ChartRecord[] }[]>((acc, e) => {
      const x = clamp(hx(e.hour), 22, W - 22)
      const prev = acc.at(-1)
      if (prev && x - prev.x < 44) prev.items.push(e)
      else acc.push({ x, items: [e] })
      return acc
    }, [])
  const extrema = [...new Set([hMax, hMin])]
  const visibleReports = reports.filter((r) => inRange(r.hour))
  const factorY = (x: number) => {
    const cy = ey(xToHour(x))
    return cy - 30 < TOP + 6 ? Math.min(BOT - 22, cy + 32) : cy - 30
  }
  const styles = new Map<string, { left: string; top: string; translate: string; margin: number }>()
  const strictRecords = layers.temp && temps.length > 0
  if (strictRecords && width > 0) {
    const unit = W / width
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) * unit
    const spacing = rem * 0.25 * targetScale
    const micro = 0.8125 * rem
    const obstacles = () => {
      const occupied = extrema.map((h) => {
        const x = clamp(hx(h), 20, W - 20)
        const half = (String(Math.round(interp(temps, h))).length + 1) * micro / 2 + 3 * unit
        const bottom = ty(h) - 4
        return { left: x - half, right: x + half, top: bottom - micro * 1.25, bottom }
      })
      if (showNow) {
        const y = ey(now!.hour)
        const r = 9.5 // Radi del punt d'ara, inclosa la vora.
        occupied.push({ left: nowX - r, right: nowX + r, top: y - r, bottom: y + r })
      }
      return occupied
    }
    // Reservem tota la franja de la pastilla perquè res no salti en resseguir les hores.
    const top = micro * 1.25 + spacing * 2.5 + 2
    const radius = 5.5 * spacing + 0.25 * unit
    const styleAt = (x: number, y: number) => ({ left: pct(x, W), top: pct(y, H), translate: '-50% -50%', margin: 0 })
    let occupied = obstacles()
    if (layers.records) {
      const records: ChartRecord[] = [
        ...episodes.filter(e => inRange(e.hour)),
        ...visibleReports.map(r => ({ ...r, icon: CircleCheck, label: `Com estic · ${Math.round(r.energy * 100)}` })),
      ]
      const anchors = records.map(record => ({ record, x: hx(record.hour), y: record.energy === undefined ? BOT - 24 : yOf(record.energy) }))
      const arrange = () => layoutRecords(anchors, W, top, radius, tempPoints, occupied)
      let layout = arrange()
      if (!layout) {
        // En ampliar una màxima plana pot no cabre ni un sol quadrat. Reservem
        // espai dins de la mateixa escala gràfica, també per a les etiquetes.
        tempTop = Math.min(BOT - 19, top + 2 * radius + micro * 1.25 + 8)
        tempPoints = sampleTemp()
        occupied = obstacles()
        layout = arrange()
      }
      groups = (layout?.placed ?? []).map(({ items, x, y }) => {
        styles.set(recordKey(items[0].record), styleAt(x, y))
        return { x, items: items.map(item => item.record) }
      })
      if (layout) occupied = layout.occupied
    }
    if (layers.icons) {
      const place = chartPlacement(W, top, BOT, tempPoints, occupied)
      for (const { f } of markers) {
        const { x, y } = place(hx(f.hour), factorY(hx(f.hour)), 6 * spacing + 0.25 * unit)
        styles.set(f.key, styleAt(x, y))
      }
    }
  }
  const tempLine = temps.length ? toPath(tempPoints) : ''
  const openRecord = (record: ChartRecord) => record.energy === undefined ? onEpisode?.(record.id) : onReport?.(record.id)
  const ball = { whileTap: TAP_ROUND, initial: { scale: 0 }, animate: { scale: 1 }, transition: { ...POP, delay: 0.25 } } as const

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
        className={`relative aspect-[350/212] touch-pan-y select-none overflow-hidden rounded-card bg-surface ${zoomed ? 'cursor-grab active:cursor-grabbing' : ''}`}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden="true">
          <defs>
            <clipPath id={`${uid}reveal`}>
              <motion.rect x="0" y="0" height={H} initial={instant ? false : { width: 0 }} animate={{ width: W }} transition={WIPE} />
            </clipPath>
          </defs>
          {ticks.map((t) => (
            <path key={t} d={`M${hx(t).toFixed(1)} ${TOP - 10}V${BOT}`} stroke="var(--color-tick)" strokeWidth="1.5" strokeDasharray="3 5" />
          ))}
          <path d={`M0 ${BOT}H${W}`} stroke="var(--color-line)" strokeWidth="2" />

          <AnimatePresence>
            {layers.forecast && (
              <RevealLayer key="fc" id={`${uid}forecast`} instant={instant}>
                <path d={area} fill="var(--color-primary-soft)" opacity={0.75} />
                {forecast && <path d={band} fill="var(--color-curve)" opacity={0.28} />}
              </RevealLayer>
            )}
          </AnimatePresence>
          <g clipPath={`url(#${uid}reveal)`}>
            {layers.records && pastLine && <path d={pastLine} fill="none" stroke="var(--color-curve)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="0.1 8" />}
          </g>

          <AnimatePresence>
            {layers.temp && tempLine && (
              <RevealLayer key="temp" id={`${uid}temp`} instant={instant}>
                <path d={tempLine} fill="none" stroke="var(--color-weather)" strokeWidth="3" strokeLinecap="round" />
              </RevealLayer>
            )}
          </AnimatePresence>

          {showNow && <path d={`M${nowX.toFixed(1)} ${TOP - 10}V${BOT}`} stroke="var(--color-ink)" strokeWidth="2.5" />}
          {showNow && (
            <motion.circle cx={nowX} cy={ey(now!.hour)} r="7.5" fill="var(--color-surface)" stroke="var(--color-ink)" strokeWidth="4" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.35, type: 'spring', stiffness: 400, damping: 18 }} />
          )}
          {showScrub && (
            <g aria-hidden="true">
              <path d={`M${scrubX.toFixed(1)} ${TOP - 10}V${BOT}`} stroke="var(--color-primary)" strokeWidth="2.5" />
              <circle cx={scrubX} cy={ey(scrub!)} r="8" fill="var(--color-primary)" stroke="var(--color-surface)" strokeWidth="3" />
            </g>
          )}

        </svg>
        <div role="img" aria-label={summary} className="absolute inset-0" />

        <AnimatePresence>
          {layers.temp &&
            temps.length > 0 &&
            extrema.map((h) => (
              <motion.span key={`t${h}`} {...(instant ? {} : fade)} className="num pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-inner bg-surface/85 px-[3px] text-micro text-weather" style={{ left: pct(clamp(hx(h), 20, W - 20), W), top: pct(ty(h) - 4, H) }}>
                {Math.round(interp(temps, h))}°
              </motion.span>
            ))}
        </AnimatePresence>

        {showScrub && (
          <div
            className="num pointer-events-none absolute top-1.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-primary px-2.5 py-0.5 text-micro text-surface"
            style={{ left: pct(clamp(scrubX, 30, W - 30), W) }}
          >
            {hhmm(scrub!)}
          </div>
        )}
        {showNow && !showScrub && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="num pointer-events-none absolute top-1.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2.5 py-0.5 text-micro text-surface"
            style={{ left: pct(clamp(nowX, 30, W - 70), W) }}
          >
            {now!.text}
          </motion.div>
        )}

        {/* El que has dit («Com estic»): la mateixa icona que al menú +, sobre la corba i amb el color del teu estat. */}
        {layers.records && !strictRecords &&
          visibleReports
            .map((r) => (
              <motion.button key={`r${r.id}`} {...ball} onClick={() => onReport?.(r.id)} aria-label={`Com estaves a les ${hhmm(r.hour)}: ${Math.round(r.energy * 100)}. Obre`} className={`${BALL} ${REPORT_TONE[bandOf(r.energy * 100)]}`} style={{ left: pct(hx(r.hour), W), top: pct(yOf(r.energy), H) }}>
                <CircleCheck size={20} strokeWidth={2.4} aria-hidden="true" />
              </motion.button>
            ))}

        {layers.icons &&
          markers.map(({ f, i, x }) => {
            const c = STATUS[f.status]
            const Icon = factorByKey[f.key].icon
            return (
              <motion.button
                key={f.key}
                aria-label={`${f.label}: ${c.say}`}
                onClick={() => onPick(i)}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ ...POP, delay: 0.25 }}
                whileTap={TAP_ROUND}
                className="absolute -ml-[24px] -mt-[24px] grid size-12 place-items-center rounded-full border-[3px] border-surface shadow-ball"
                style={{ background: c.bg, color: c.fg, left: pct(x, W), top: pct(factorY(x), H), ...styles.get(f.key) }}
              >
                <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
              </motion.button>
            )
          })}

        {layers.records && (!strictRecords || width > 0) &&
          groups.map((g) => {
            const first = g.items[0]
            // Amb la temperatura: una sola bola per grup amb el «+N» a la cantonada (ocupa la meitat i la línia no es toca).
            // Sense: un o dos episodis apilats; més de dos, la primera i una bola «+N».
            const counted = strictRecords && g.items.length > 1
            const many = !strictRecords && g.items.length > 2
            const shown = strictRecords || many ? g.items.slice(0, 1) : g.items
            const at = (level: number) => styles.get(recordKey(first)) ?? ({ left: pct(g.x, W), top: pct(BOT - 24 - level * 47, H) })
            return (
              <Fragment key={recordKey(first)}>
                {shown.map((e, level) => {
                  const Icon = e.icon
                  return (
                    <motion.button key={recordKey(e)} {...ball} onClick={() => (counted ? setListed(g.items) : openRecord(e))} aria-label={counted ? `${g.items.length} registres a partir de les ${hhmm(e.hour)}. Obre la llista` : `${e.label}, a les ${hhmm(e.hour)}. Obre`} className={`${BALL} ${e.energy === undefined ? 'bg-danger-soft text-danger' : REPORT_TONE[bandOf(e.energy * 100)]}`} style={at(level)}>
                      <Icon size={20} strokeWidth={2.4} aria-hidden="true" />
                      {counted && (
                        <span aria-hidden="true" className="num absolute -right-2 -top-2 rounded-full border-2 border-surface bg-danger px-1 text-micro font-bold text-white">
                          +{g.items.length - 1}
                        </span>
                      )}
                    </motion.button>
                  )
                })}
                {many && (
                  <motion.button {...ball} onClick={() => setListed(g.items)} aria-label={`${g.items.length - 1} episodis més a les ${hhmm(first.hour)}. Obre la llista`} className={`${BALL} num bg-danger text-caption font-bold text-white`} style={at(1)}>
                    +{g.items.length - 1}
                  </motion.button>
                )}
              </Fragment>
            )
          })}

        {ticks.map((t) => (
          <span key={t} className="num pointer-events-none absolute -translate-x-1/2 text-caption text-ink" style={{ left: pct(clamp(hx(t), 12, W - 12), W), top: pct(BOT + 3, H) }}>
            {t % 24}
          </span>
        ))}

      </div>

      {/* Capes: totes en una línia, mateixa amplada (icona a sobre, nom a sota). */}
      {/* Quatre iguals en una fila, amb la mateixa lletra (la que fa cabre «Temperatura»); amb text gran o mòbil estret, 2 × 2. */}
      {onToggle && <div className="@container mt-2"><div ref={chipsRef} role="group" aria-label="Capes del gràfic" className="grid grid-cols-2 gap-1.5 @min-[19.5rem]:grid-cols-4">
        {shownLayers.map((l) => {
          const on = layers[l.key]
          const Icon = l.icon
          return (
            <button
              key={l.key}
              aria-pressed={on}
              onClick={() => onToggle(l.key)}
              className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-card border-2 px-1 text-micro font-bold tracking-tight transition-colors ${on ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-muted'}`}
            >
              <Icon size={20} strokeWidth={2.4} aria-hidden="true" className={`transition-opacity ${on ? 'text-primary' : 'opacity-50'}`} />
              <span data-fit className="block w-full truncate text-center">{l.label}</span>
            </button>
          )
        })}
      </div></div>}
      <div className="flex h-10 items-center justify-center">
        <AnimatePresence mode="wait" initial={false}>
          {zoomed && (
            <motion.button key="reset" {...fade} onClick={() => setRange(FULL)} className="relative h-8 rounded-inner border-2 border-line bg-surface px-3.5 text-micro font-bold text-ink after:absolute after:-inset-2 after:content-['']">
              Veure el dia sencer
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <Sheet open={!!listed} title={listed?.some(r => r.energy !== undefined) ? 'Registres' : 'Episodis'} onClose={() => setListed(null)}>
        <div className="grid gap-2">
          {listed?.map((e) => {
            const Icon = e.icon
            return (
              <button
                key={recordKey(e)}
                onClick={() => {
                  setListed(null)
                  openRecord(e)
                }}
                className="flex min-h-14 items-center gap-3 rounded-card bg-bg px-4 text-left font-bold text-ink"
              >
                <Icon size={22} strokeWidth={2.4} className={`shrink-0 ${e.energy === undefined ? 'text-danger' : REPORT_INK[bandOf(e.energy * 100)]}`} aria-hidden="true" />
                <span className="flex-1">{e.label}</span>
                <span className="num text-caption text-muted">{hhmm(e.hour)}</span>
              </button>
            )
          })}
        </div>
      </Sheet>
    </>
  )
}
