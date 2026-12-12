import { ChevronLeft, ChevronRight, ChevronsLeftRight, CircleCheck, ZoomIn, ZoomOut, type LucideIcon } from 'lucide-react'
import { animate, AnimatePresence, motion, useIsPresent, useMotionValue, useReducedMotion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { factorByKey, WEATHER_FACTORS } from '../../core/catalog'
import type { WeatherHour } from '../../core/db'
import { usePrefs, useTargetScale } from '../../core/prefs/prefs'
import { useWidth } from '../../ui/useWidth'
import { Sheet } from '../../ui/Sheet'
import { bandEdges, bandOf, energyAt, marginAt, type HourEnergy } from '../../core/predictor'
import { STATUS, type ShownFactor } from './forecast'
import { chartPlacement, freeSpot, labelSpot, type Bounds } from './chartPlacement'
import { LAYERS, type LayerKey, type Layers } from './layers'
import { useFitGroup } from '../../ui/kit'
import { POP, TAP_ROUND } from '../../ui/motion'

/* Geometria del gràfic. */
const W = 350
/** A dalt (fins a `TOP`) hi ha la franja dels registres: així no toquen mai la corba, encara que sigui a 100. */
const H = 244
const TOP = 66
const BOT = 218
type Range = [number, number]
const FULL: Range = [6, 24]
const FULL_SPAN = FULL[1] - FULL[0]
const MIN_SPAN = 4
const SAMPLES = 72
/** Color de cada «Com estic» segons com estaves (com el número de dalt). */
/** Color de cada «Com estic» segons com estaves (com el número de dalt). */
const TONE_VAR = {
  good: { bg: 'var(--color-good-soft)', fg: 'var(--color-good)' },
  warn: { bg: 'var(--color-warn-soft)', fg: 'var(--color-warn)' },
  bad: { bg: 'var(--color-danger-soft)', fg: 'var(--color-danger)' },
} as const

/**
 * Una icona del gràfic. Factors: rodons (els del clima, en blau); registres teus: quadrats, com una nota.
 * `rank`: com més baix, més pesa (va primer en un grup).
 */
interface Bubble {
  key: string
  lane: 'personal' | 'weather' | 'state' | 'episode'
  rank: number
  hour: number
  energy?: number
  icon: LucideIcon
  round: boolean
  label: string
  say: string
  bg: string
  fg: string
  edge: string
  open: () => void
}
/** Un grup d'icones petites del clima, damunt de la línia de temperatura. */
interface Mini {
  items: Bubble[]
  x: number
  y: number
}

/** Fletxa de la vora: 36 px a la vista i 48 d'alt. */
const ARROW = "absolute z-10 grid h-12 w-9 place-items-center bg-surface/90 text-ink after:absolute after:-inset-x-1.5 after:inset-y-0 after:content-['']"

/** Botons de les cantonades: la lupa (esquerra) i recol·locar la vista (dreta). */
const CORNER = 'absolute z-10 grid size-12 place-items-center rounded-full border-2 border-line bg-surface text-ink shadow-soft'

const LANE_TITLE = { personal: 'Estat del dia', weather: 'Clima', state: 'Com estic', episode: 'Episodis' } as const
interface Slot {
  items: Bubble[]
  hour: number
  target: number
  x: number
  y: number
}

const pct = (v: number, of: number) => `${(v / of) * 100}%`
const smooth = (t: number) => t * t * (3 - 2 * t)
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const spanOf = (len: number) => clamp(len, MIN_SPAN, FULL_SPAN)
const rangeAt = (start: number, len: number): Range => {
  const l = spanOf(len)
  const s = clamp(start, FULL[0], FULL[1] - l)
  return [s, s + l]
}

/** El que es veu d'entrada: 12 h. Avui, 5 h enrere i 7 h endavant (interessa sobretot el que ve); un altre dia, de 7 a 19 h (des del son). */
const HOME_SPAN = 12
const homeRange = (now?: number): Range => rangeAt(now === undefined ? 7 : Math.floor(now) - 5, HOME_SPAN)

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

/** Icona petita del clima (32 px a la vista, 48 px per tocar). */
function MiniClimate({ m, at, hhmm, onList }: { m: Mini; at: { left: string; top: string }; hhmm: (h: number) => string; onList: (b: Bubble[]) => void }) {
  const b = m.items[0]
  const Icon = b.icon
  const more = m.items.length - 1
  return (
    <motion.button
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      transition={{ ...POP, delay: 0.3 }}
      whileTap={TAP_ROUND}
      onClick={() => (more ? onList(m.items) : b.open())}
      aria-label={more ? `${b.label} i ${more} més a prop de les ${hhmm(b.hour)}. Obre la llista` : `${b.label}, ${b.say}, a les ${hhmm(b.hour)}. Obre`}
      className="absolute z-10 grid size-8 place-items-center rounded-full border-2 border-weather bg-weather-soft text-weather after:absolute after:-inset-2 after:content-['']"
      style={{ ...at, translate: '-50% -50%' }}
    >
      <Icon size={17} strokeWidth={2.4} aria-hidden="true" />
      {more > 0 && (
        <span aria-hidden="true" className="num absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border border-surface bg-ink px-0.5 text-micro font-bold leading-none text-surface">
          +{more}
        </span>
      )}
    </motion.button>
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
 * Gràfic d'energia per hores: corba neutra; fins ara, punts del rellotge; des d'ara, previsió amb el marge.
 * D'entrada es veuen 12 h: un toc tria l'hora i arrossegar mou el dia. Amb el dia sencer, arrossegar resegueix les hores.
 * Dos dits (o Ctrl + roda) amplien; un doble toc amplia a 6 h o torna a la vista d'entrada; la lupa alterna 12 h i dia sencer.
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
  const [range, setRange] = useState<Range>(() => homeRange(now?.hour))
  const [listed, setListed] = useState<Bubble[] | null>(null)
  const [gesture, setGesture] = useState(false)
  const [H0, H1] = useTween(range, gesture || instant)
  const span = H1 - H0
  const zoomed = range[1] - range[0] < FULL_SPAN - 0.01
  // La vista s'ha mogut (o ampliat) respecte de les 12 h d'entrada: surt el botó per tornar-hi.
  const home = homeRange(now?.hour)
  const moved = zoomed && (Math.abs(range[0] - home[0]) > 0.25 || Math.abs(range[1] - home[1]) > 0.25)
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
    // Ja ben ampliat, el doble toc torna a la vista d'entrada.
    if (span < HOME_SPAN - 0.5) return setRange(homeRange(now?.hour))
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

  // Temperatura (normalitzada a l'alçada del gràfic sobre tot el dia).
  const temps = hours.map((h) => ({ hour: Number(h.hour.slice(11, 13)), v: h.temp })).sort((a, b) => a.hour - b.hour)
  const tAll = Array.from({ length: FULL_SPAN * 2 + 1 }, (_, i) => interp(temps, FULL[0] + i / 2))
  const tlo = Math.min(...tAll)
  const thi = Math.max(...tAll)
  const tempTop = TOP + 12
  const ty = (h: number) => BOT - 18 - ((interp(temps, h) - tlo) / Math.max(1, thi - tlo)) * (BOT - 18 - tempTop)
  const tempPoints = Array.from({ length: SAMPLES + 1 }, (_, i): [number, number] => {
    const h = H0 + (span * i) / SAMPLES
    return [hx(h), ty(h)]
  })
  const tempLine = temps.length ? toPath(tempPoints) : ''
  const ints = Array.from({ length: Math.floor(H1) - Math.ceil(H0) + 1 }, (_, i) => Math.ceil(H0) + i)
  const hMax = ints.reduce((a, b) => (interp(temps, b) > interp(temps, a) ? b : a), ints[0])
  const hMin = ints.reduce((a, b) => (interp(temps, b) <= interp(temps, a) ? b : a), ints[0])
  const extrema = [...new Set([hMax, hMin])]
  const showTemp = layers.temp && temps.length > 0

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

  const xToHour = (x: number) => H0 + (x / W) * span
  const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }

  // --- Icones del gràfic ---
  // Quatre tipus que no es barregen mai. Els registres (episodis i «Com estic») van a la franja de dalt, a la seva hora.
  // Els factors personals (son, estrès, cansament...), a l'hora en què més es noten i enganxats a la previsió;
  // els del clima, petits i en blau, damunt de la línia de temperatura, a la seva hora. La resta no tapa la franja, la línia ni cap altra icona:
  // les del mateix tipus que es trepitjarien fan una sola bola (la que més pesa) amb un «+N» (les que amaga) per veure la resta.
  const unit = width > 0 ? W / width : 0
  const r = 24 * targetScale * unit
  // Franja de dalt, compartida pels registres i l'hora (la pastilla baixa just a sota si hi ha un registre a la mateixa hora).
  const topLimit = 3 * unit
  const laneMid = topLimit + r + 2
  const laneBottom = topLimit + 2 * r + 4
  const bandAt = (h: number) => {
    if (layers.forecast && forecast && h >= from) return { hi: yOf(edge(h, 1)), lo: yOf(edge(h, -1)) }
    return { hi: ey(h) - 3, lo: ey(h) + 3 }
  }
  const bubbles: Bubble[] = []
  const climate: Bubble[] = []
  const shownHours: number[] = [] // hores de tot el que hi ha al gràfic, es vegi o no en aquest moment
  factors.forEach((f, i) => {
    const weather = WEATHER_FACTORS.has(f.key)
    const c = STATUS[f.status]
    const b: Bubble = {
      key: f.key, lane: weather ? 'weather' : 'personal', rank: i, hour: f.hour, icon: factorByKey[f.key].icon, round: true,
      label: f.label, say: weather ? `Clima · ${c.say}` : c.say,
      bg: weather ? 'var(--color-weather-soft)' : c.bg, fg: weather ? 'var(--color-weather)' : c.fg, edge: weather ? 'var(--color-weather)' : 'var(--color-surface)',
      open: () => onPick(i),
    }
    // Amb temperatures, els del clima van damunt de la línia; sense (l'enllaç dels amics), a prop de la previsió, com els personals.
    const onLine = weather && temps.length > 0
    if (!(onLine ? showTemp : layers.icons)) return
    shownHours.push(f.hour)
    if (inRange(f.hour)) (onLine ? climate : bubbles).push(b)
  })
  if (layers.records) {
    for (const e of episodes)
      if (inRange(e.hour))
        bubbles.push({ key: `e${e.id}`, lane: 'episode', rank: 10, hour: e.hour, icon: e.icon, round: false, label: e.label, say: 'Episodi', bg: 'var(--color-danger-soft)', fg: 'var(--color-danger)', edge: 'var(--color-surface)', open: () => onEpisode?.(e.id) })
    for (const rep of reports)
      if (inRange(rep.hour)) {
        const t = TONE_VAR[bandOf(rep.energy * 100)]
        bubbles.push({ key: `r${rep.id}`, lane: 'state', rank: 20, hour: rep.hour, energy: rep.energy, icon: CircleCheck, round: false, label: `Com estic · ${Math.round(rep.energy * 100)}`, say: 'Com estic', bg: t.bg, fg: t.fg, edge: 'var(--color-surface)', open: () => onReport?.(rep.id) })
      }
  }
  // Coses fora de la vista (registres o factors): una fletxa a la vora de la franja hi porta.
  if (layers.records) shownHours.push(...[...episodes, ...reports].map((x) => x.hour).filter((h) => h >= FULL[0] && h <= FULL[1]))
  const hiddenLeft = shownHours.some((h) => h < H0)
  const hiddenRight = shownHours.some((h) => h > H1)
  const cornerW = 2 * r + 8 * unit
  const rightX = moved ? W - cornerW : W // on comença el botó de recol·locar, si hi és
  const arrowW = 1.5 * r
  const slots: Slot[] = []
  // Clima: grups de les que es trepitjarien (la que més pesa, amb «+N»).
  const rMini = 16 * targetScale * unit
  const minis: Mini[] = []
  for (const b of [...climate].sort((a, b) => a.hour - b.hour)) {
    const last = minis.at(-1)
    if (last && hx(b.hour) - last.x < 2 * rMini + 3) last.items.push(b)
    else minis.push({ items: [b], x: hx(b.hour), y: 0 })
  }
  for (const m of minis) {
    m.items.sort((a, b) => a.rank - b.rank)
    m.x = clamp(m.x, rMini + 2, W - rMini - 2)
    m.y = ty(xToHour(m.x))
  }
  const tempLabels: { h: number; x: number; y: number }[] = []
  let pillBlocked = false
  const pillX = clamp(nowX, 30, W - 30)
  const pillHalf = 30 * unit
  const pillLow = laneBottom + 13 * unit
  if (unit > 0) {
    // Obstacles: la franja (a trossos), el punt d'ara i les etiquetes de temperatura.
    const occupied: Bounds[] = []
    for (let x = 0; x <= W; x += 6) {
      const b = bandAt(xToHour(x))
      occupied.push({ left: x - 3, right: x + 3, top: b.hi - 2, bottom: b.lo + 2 })
    }
    const bandBoxes = occupied.length // els graus poden anar damunt de la franja; les icones, no
    if (showNow) occupied.push({ left: nowX - 9.5, right: nowX + 9.5, top: ey(now!.hour) - 9.5, bottom: ey(now!.hour) + 9.5 })
    const line = showTemp ? tempPoints : []
    // Les icones del clima són fixes a la seva hora (amb el «+N», que sobresurt) i la resta les esquiva.
    for (const m of minis) occupied.push({ left: m.x - rMini - 2, right: m.x + rMini + 6 * unit, top: m.y - rMini - 6 * unit, bottom: m.y + rMini + 2 })
    // Agrupa per tipus les que es tocarien de costat; la primera del grup és la que més pesa.
    for (const lane of ['personal', 'weather', 'state', 'episode'] as const) {
      const sorted = bubbles.filter((b) => b.lane === lane).sort((a, b) => a.hour - b.hour)
      const groups: Bubble[][] = []
      for (const b of sorted) {
        const last = groups.at(-1)
        if (last && hx(b.hour) - hx(last[0].hour) < 2 * r + 3) last.push(b)
        else groups.push([b])
      }
      for (const g of groups) {
        g.sort((a, b) => a.rank - b.rank)
        const h = g.reduce((s, b) => s + b.hour, 0) / g.length
        const band = bandAt(h)
        const above = band.hi - r - 4
        const target =
          lane === 'personal' || lane === 'weather' ? (above < TOP ? band.lo + r + 4 : above)
          : laneMid
        slots.push({ items: g, hour: h, target, x: 0, y: 0 })
      }
    }
    slots.sort((a, b) => a.items[0].rank - b.items[0].rank)
    const isRecord = (sl: Slot) => sl.items[0].lane === 'state' || sl.items[0].lane === 'episode'
    // Primer els registres, a la franja de dalt: només es poden moure de costat (és d'una fila).
    // A l'esquerra, la lupa; a la dreta, el botó de recol·locar (si cal); i al costat, les fletxes.
    const corners: Bounds[] = [{ left: 0, right: cornerW + (hiddenLeft ? arrowW : 0), top: 0, bottom: laneBottom }]
    const rightFrom = rightX - (hiddenRight ? arrowW : 0)
    if (rightFrom < W) corners.push({ left: rightFrom, right: W, top: 0, bottom: laneBottom })
    const placeRecord = chartPlacement(W, topLimit, laneBottom, [], [...corners])
    for (const sl of slots.filter(isRecord)) Object.assign(sl, placeRecord(hx(sl.hour), sl.target, r + 1, 5 * r))
    pillBlocked = slots.some((sl) => isRecord(sl) && Math.abs(sl.x - pillX) < r + pillHalf) || corners.some((c) => c.left < pillX + pillHalf && c.right > pillX - pillHalf)
    if (showNow && pillBlocked) occupied.push({ left: pillX - pillHalf, right: pillX + pillHalf, top: pillLow - 12 * unit, bottom: pillLow + 12 * unit })
    // Els graus de la màxima i la mínima del que es veu, sempre: tocant la línia si hi ha lloc; si no, al punt lliure més proper,
    // encara que sigui fora de la zona de la corba (a la franja de dalt o a la de les hores).
    if (showTemp) {
      const micro = 0.8125 * parseFloat(getComputedStyle(document.documentElement).fontSize) * unit
      const hh = (micro * 1.25) / 2
      const taken = [...occupied.slice(bandBoxes), ...corners, ...slots.filter(isRecord).map((sl) => ({ left: sl.x - r, right: sl.x + r, top: sl.y - r, bottom: sl.y + r }))]
      if (showNow && !pillBlocked) taken.push({ left: pillX - pillHalf, right: pillX + pillHalf, top: laneMid - 12 * unit, bottom: laneMid + 12 * unit })
      for (const t of ticks) taken.push({ left: hx(t) - micro, right: hx(t) + micro, top: BOT, bottom: H })
      for (const h of extrema) {
        const hw = ((String(Math.round(interp(temps, h))).length + 1) * micro) / 2 + 3 * unit
        const spot = labelSpot(hx(h), (x) => ty(xToHour(x)), hw, hh, { left: 0, right: W, top: laneBottom, bottom: BOT }, tempPoints, taken) ?? freeSpot(hx(h), ty(h), hw, hh, { left: 0, right: W, top: 0, bottom: H }, tempPoints, taken)
        const b = { left: spot.x - hw, right: spot.x + hw, top: spot.y - hh, bottom: spot.y + hh }
        taken.push(b)
        occupied.push(b)
        tempLabels.push({ h, ...spot })
      }
    }
    // Els factors personals (i el clima sense línia), a la seva hora i a prop de la previsió.
    const place = chartPlacement(W, TOP - 6, BOT, line, occupied)
    for (const sl of slots.filter((x) => !isRecord(x))) Object.assign(sl, place(hx(sl.hour), sl.target, r + 1, 2 * r))
  }
  // L'hora triada amb el dit es queda a la franja, per sobre dels registres; la d'ara baixa si en té un a sota.
  const scrubPillX = clamp(scrubX, 30, W - 30)
  const pillY = pillBlocked ? pillLow : laneMid
  const scrubPillY = laneMid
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
        className={`relative aspect-[350/244] touch-pan-y select-none overflow-hidden rounded-card bg-surface ${zoomed ? 'cursor-grab active:cursor-grabbing' : ''}`}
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
            {showTemp && tempLine && (
              <RevealLayer key="temp" id={`${uid}temp`} instant={instant}>
                <path d={tempLine} fill="none" stroke="var(--color-weather)" strokeWidth="3" strokeLinecap="round" />
              </RevealLayer>
            )}
          </AnimatePresence>

          {showNow && <path d={`M${nowX.toFixed(1)} ${showScrub ? TOP - 10 : pillY}V${BOT}`} stroke="var(--color-ink)" strokeWidth="2.5" />}
          {showNow && (
            <motion.circle cx={nowX} cy={ey(now!.hour)} r="7.5" fill="var(--color-surface)" stroke="var(--color-ink)" strokeWidth="4" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.35, type: 'spring', stiffness: 400, damping: 18 }} />
          )}
        </svg>
        <div role="img" aria-label={summary} className="absolute inset-0" />

        <AnimatePresence>
          {showTemp &&
            tempLabels.map(({ h, x, y }) => (
              <motion.span key={`t${h}`} {...(instant ? {} : fade)} className="num pointer-events-none absolute rounded-inner bg-surface/85 px-[3px] text-micro text-weather" style={{ left: pct(x, W), top: pct(y, H), translate: '-50% -50%' }}>
                {Math.round(interp(temps, h))}°
              </motion.span>
            ))}
        </AnimatePresence>

        {/* L'hora triada, línia inclosa, va per sobre de totes les icones. */}
        {showScrub && (
          <svg viewBox={`0 0 ${W} ${H}`} className="pointer-events-none absolute inset-0 z-20 size-full" aria-hidden="true">
            <path d={`M${scrubX.toFixed(1)} ${scrubPillY}V${BOT}`} stroke="var(--color-primary)" strokeWidth="2.5" />
            <circle cx={scrubX} cy={ey(scrub!)} r="8" fill="var(--color-primary)" stroke="var(--color-surface)" strokeWidth="3" />
          </svg>
        )}
        {showScrub && (
          <div
            className="num pointer-events-none absolute z-20 whitespace-nowrap rounded-full bg-primary px-2.5 py-0.5 text-micro text-surface"
            style={{ left: pct(scrubPillX, W), top: pct(scrubPillY, H), translate: '-50% -50%' }}
          >
            {hhmm(scrub!)}
          </div>
        )}
        {showNow && !showScrub && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="num pointer-events-none absolute z-10 whitespace-nowrap rounded-full bg-ink px-2.5 py-0.5 text-micro text-surface"
            style={{ left: pct(pillX, W), top: pct(pillY, H), translate: '-50% -50%' }}
          >
            {now!.text}
          </motion.div>
        )}

        <AnimatePresence>
          {hiddenLeft && (
            <motion.button key="left" {...fade} onClick={() => setRange(rangeAt(Math.min(...shownHours) - 1, range[1] - range[0]))} aria-label="Més coses abans" className={`${ARROW} rounded-full`} style={{ left: pct(cornerW, W), top: pct(laneMid, H), translate: '0 -50%' }}>
              <ChevronLeft size={24} strokeWidth={2.6} aria-hidden="true" />
            </motion.button>
          )}
          {hiddenRight && (
            <motion.button key="right" {...fade} onClick={() => setRange(rangeAt(Math.max(...shownHours) + 1 - (range[1] - range[0]), range[1] - range[0]))} aria-label="Més coses després" className={`${ARROW} rounded-full`} style={{ left: pct(rightX - arrowW, W), top: pct(laneMid, H), translate: '0 -50%' }}>
              <ChevronRight size={24} strokeWidth={2.6} aria-hidden="true" />
            </motion.button>
          )}
          {moved && (
            <motion.button key="home" {...fade} onClick={() => setRange(home)} aria-label={now ? 'Torna a l’hora d’ara' : 'Torna a la vista de 12 hores'} className={`${CORNER} right-1.5`} style={{ top: pct(laneMid, H), translate: '0 -50%' }}>
              <ChevronsLeftRight size={22} strokeWidth={2.4} aria-hidden="true" />
            </motion.button>
          )}
        </AnimatePresence>
        <button onClick={() => setRange(zoomed ? FULL : home)} aria-label={zoomed ? 'Veure el dia sencer' : 'Veure 12 hores'} className={`${CORNER} left-1.5`} style={{ top: pct(laneMid, H), translate: '0 -50%' }}>
          {zoomed ? <ZoomOut size={22} strokeWidth={2.4} aria-hidden="true" /> : <ZoomIn size={22} strokeWidth={2.4} aria-hidden="true" />}
        </button>

        {slots.map((sl) => {
          const b = sl.items[0]
          const Icon = b.icon
          const more = sl.items.length - 1
          return (
            <motion.button
              key={b.key}
              {...ball}
              onClick={() => (more ? setListed(sl.items) : b.open())}
              aria-label={more ? `${b.label} i ${more} més. Obre la llista` : `${b.label}, ${b.say}, a les ${hhmm(b.hour)}. Obre`}
              className={`absolute grid size-12 place-items-center border-[3px] shadow-ball after:absolute after:-inset-px after:content-[''] ${b.round ? 'rounded-full' : 'rounded-[14px]'}`}
              style={{ left: pct(sl.x, W), top: pct(sl.y, H), translate: '-50% -50%', background: b.bg, color: b.fg, borderColor: b.edge }}
            >
              <Icon size={22} strokeWidth={2.3} aria-hidden="true" />
              {more > 0 && (
                <span aria-hidden="true" className="num absolute -right-2 -top-2 grid h-6 min-w-6 place-items-center rounded-full border-2 border-surface bg-ink px-0.5 text-micro font-bold leading-none text-surface">
                  +{more}
                </span>
              )}
            </motion.button>
          )
        })}

        {minis.map((m) => <MiniClimate key={m.items[0].key} m={m} at={{ left: pct(m.x, W), top: pct(m.y, H) }} hhmm={hhmm} onList={setListed} />)}

        {ticks.map((t) => (
          <span key={t} className="num pointer-events-none absolute -translate-x-1/2 text-caption text-ink" style={{ left: pct(clamp(hx(t), 12, W - 12), W), top: pct(BOT + 3, H) }}>
            {t % 24}
          </span>
        ))}

      </div>

      {/* Capes: totes en una línia, mateixa amplada (icona a sobre, nom a sota). */}
      {/* Quatre iguals en una fila, amb la mateixa lletra (la que fa cabre «Temperatura»); amb text gran o mòbil estret, 2 × 2. */}
      {onToggle && <div className="@container mb-4 mt-2"><div ref={chipsRef} role="group" aria-label="Capes del gràfic" className="grid grid-cols-2 gap-1.5 @min-[19.5rem]:grid-cols-4">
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

      <Sheet open={!!listed} title={listed ? LANE_TITLE[listed[0].lane] : ''} onClose={() => setListed(null)}>
        <ul className="grid gap-2">
          {listed?.map((b) => {
            const Icon = b.icon
            return (
              <li key={b.key}>
                <button
                  onClick={() => {
                    setListed(null)
                    b.open()
                  }}
                  className="flex min-h-16 w-full items-center gap-3 rounded-card bg-bg p-2 pr-4 text-left"
                >
                  <span className={`grid size-12 shrink-0 place-items-center border-[3px] ${b.round ? 'rounded-full' : 'rounded-[14px]'}`} style={{ background: b.bg, color: b.fg, borderColor: b.edge }}>
                    <Icon size={22} strokeWidth={2.3} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body font-bold text-ink">{b.label}</span>
                    <span className="block text-caption text-muted">{b.say}</span>
                  </span>
                  <span className="num text-caption font-bold text-muted">{hhmm(b.hour)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </Sheet>
    </>
  )
}
