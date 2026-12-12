import { ChevronLeft, ChevronRight, CircleCheck, Frown, Maximize2, Meh, Smile, Sparkles, TriangleAlert, X, type LucideIcon } from 'lucide-react'
import { animate, AnimatePresence, motion, useIsPresent, useMotionValue, useReducedMotion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { factorByKey, WEATHER_FACTORS, type FactorKey } from '../../core/catalog'
import type { WeatherHour } from '../../core/db'
import { usePrefs, useTargetScale } from '../../core/prefs/prefs'
import { useWidth } from '../../ui/useWidth'
import { Gauge } from '../../ui/Gauge'
import { Sheet } from '../../ui/Sheet'
import { landscapeFrame, useOpenLandscape, type Landscape } from '../../ui/landscape'
import { useModal } from '../../ui/useModal'
import { bandEdges, bandOf, energyAt, marginAt, wellbeing, type HourEnergy } from '../../core/predictor'
import { STATUS, type ShownFactor } from './forecast'
import { chartPlacement, freeSpot, labelSpot, type Bounds } from './chartPlacement'
import { LAYERS, type LayerKey, type Layers } from './layers'
import { useFitGroup } from '../../ui/kit'
import { POP, TAP_ROUND } from '../../ui/motion'

/* Geometria del gràfic petit (a pantalla completa, la mida la dona la pantalla). */
const SMALL = { w: 350, h: 244 }
/** A dalt (fins a `TOP`) hi ha la franja dels registres: així no toquen mai la corba, encara que sigui a 100. */
const TOP = 66
type Range = [number, number]
const FULL: Range = [6, 24]
const FULL_SPAN = FULL[1] - FULL[0]
/** El màxim que es pot ampliar: 4 h. */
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
  lane: 'personal' | 'weather' | 'state' | 'episode' | 'alert' | 'best'
  rank: number
  hour: number
  energy?: number
  icon: LucideIcon
  round: boolean
  label: string
  say: string
  extra?: number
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

const LANE_TITLE = { personal: 'Estat del dia', weather: 'Clima', state: 'Com estic', episode: 'Episodis', alert: 'Avisos', best: 'Millor moment' } as const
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
  const s = clamp(start, FULL[0], FULL[1] - len)
  return [s, s + len]
}

/** El gràfic petit, d'entrada, avui: 12 h, 5 h enrere i 7 h endavant (interessa sobretot el que ve). */
const HOME_SPAN = 12
/** Avui, 12 h al voltant d'ara; demà i els altres dies, el dia sencer. */
const homeRange = (now?: number): Range => (now === undefined ? FULL : rangeAt(now - 5, HOME_SPAN))

/** Amplada d'entrada: dues vores i una fletxa que les uneix. */
const FitWidth = () => (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 5v14M21 5v14M8 9l-3 3 3 3M16 9l3 3-3 3M5 12h14" />
  </svg>
)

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

function RevealLayer({ id, w, h, instant, children }: { id: string; w: number; h: number; instant: boolean; children: ReactNode }) {
  const present = useIsPresent()
  const width = useMotionValue(0)
  useLayoutEffect(() => {
    if (!present || instant) return
    width.set(0)
    const wipe = animate(width, w, WIPE)
    return () => wipe.stop()
  }, [present, instant, width, w])

  return (
    <motion.g initial={false} animate={{ opacity: 1, transition: { duration: 0 } }} exit={{ opacity: 0, transition: instant ? { duration: 0 } : undefined }}>
      <defs>
        <clipPath id={id}><motion.rect height={h} width={instant ? w : width} /></clipPath>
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
  /** Altres símptomes del mateix episodi (surten al «+N»). */
  extra?: number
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
  /** L'estat d'ara (o de l'hora triada) amb els avisos: surt a la pantalla completa, i en tocar-lo s'obre el detall. */
  status?: StatusData
  /** Hores on és més fàcil que vingui un episodi: fons suau groc, darrere de la corba. */
  alert?: { from: number; to: number; open?: () => void }
  /** Franja de més energia del dia, si és bona: fons suau verd i una icona verda a la fila de dalt. */
  best?: { from: number; to: number; label: string }
}

/**
 * Gràfic d'energia per hores: corba neutra; fins ara, punts del rellotge; des d'ara, previsió amb el marge.
 * El petit ensenya d'entrada 12 h (avui) o el dia sencer (els altres dies) i s'amplia amb dos dits; a pantalla completa, el dia sencer en horitzontal.
 * Un dit mira l'hora (toc o arrossegar); a la fila d'hores de sota, mou el dia.
 */
export function EnergyChart(props: ChartProps & { /** A pantalla completa: la mida del gràfic i quant creix el text. */ full?: Landscape & { k?: number } }) {
  const { curve, hours, factors, now, confidence, margin, label, layers, measured, reports = [], onReport, episodes = [], onEpisode, onPick, onToggle, chips, scrub: scrubProp, onScrub, full } = props
  const W = full?.w ?? SMALL.w
  const H = full?.h ?? SMALL.h
  // Les hores de sota creixen amb la pantalla (pantalla completa), com la capçalera.
  const tk = full?.k ?? 1
  const BOT = H - 26 * tk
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
  const [listed, setListed] = useState<Bubble[] | null>(null)
  const [big, setBig] = useState(false)
  const [bestOpen, setBestOpen] = useState(false)
  const isFull = !!full
  const nowHour = now && Math.floor(now.hour)
  const home = useMemo(() => homeRange(nowHour), [nowHour])
  /** El que s'ha triat amb els dits (null = les 12 h d'entrada). */
  const [view, setView] = useState<Range | null>(null)
  const [gesture, setGesture] = useState(false)
  const range = isFull ? FULL : (view ?? home)
  const away = !isFull && (Math.abs(range[0] - home[0]) > 0.25 || Math.abs(range[1] - home[1]) > 0.25)
  const [H0, H1] = useTween(range, gesture || instant)
  const span = H1 - H0
  const hx = (h: number) => ((h - H0) / span) * W
  const inRange = (h: number) => h >= H0 && h <= H1

  // --- gestos ---
  // Un dit al gràfic mira l'hora; a la fila d'hores de sota, mou el dia. Dos dits amplien, redueixen i mouen.
  const [box, width] = useWidth<HTMLDivElement>(0)
  const pts = useRef(new Map<number, number>())
  const drag = useRef<{ x0: number; y0: number; r0: Range; axis: boolean; scrub0: number | null; moved: boolean } | null>(null)
  const pinch = useRef<{ d0: number; r0: Range; mid: number } | null>(null)
  const swallowClick = useRef(false)
  const fracAt = (clientX: number) => {
    const b = box.current!.getBoundingClientRect()
    return clamp((clientX - b.left) / b.width, 0, 1)
  }
  const scrubAt = (e: PointerEvent) => {
    const b = box.current!.getBoundingClientRect()
    // Girat 90°, l'eix de les hores va de dalt a baix de la pantalla.
    const f = full?.rotated ? clamp((e.clientY - b.top) / b.height, 0, 1) : fracAt(e.clientX)
    setScrub(Math.round((H0 + f * span) * 4) / 4)
  }
  const down = (e: PointerEvent) => {
    if (e.isPrimary) {
      pts.current.clear()
      pinch.current = drag.current = null
    }
    if (pts.current.size >= (full ? 1 : 2)) return
    swallowClick.current = false
    pts.current.set(e.pointerId, e.clientX)
    if (pts.current.size === 2) {
      const [a, b] = [...pts.current.values()]
      pinch.current = { d0: Math.max(20, Math.abs(a - b)), r0: [H0, H1], mid: (fracAt(a) + fracAt(b)) / 2 }
      if (drag.current) setScrub(drag.current.scrub0) // el primer dit del pessic no tria cap hora
      drag.current = null
      setGesture(true)
      return
    }
    const b = box.current!.getBoundingClientRect()
    const axis = !full && span < FULL_SPAN - 0.01 && ((e.clientY - b.top) / b.height) * H > BOT - 14
    drag.current = { x0: e.clientX, y0: e.clientY, r0: [H0, H1], axis, scrub0: scrub, moved: false }
    if (!axis && !(e.target as Element).closest('button')) scrubAt(e)
  }
  const move = (e: PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return
    pts.current.set(e.pointerId, e.clientX)
    const p = pinch.current
    if (p) {
      const [a, b] = [...pts.current.values()]
      const len0 = p.r0[1] - p.r0[0]
      const len = spanOf((len0 * p.d0) / Math.max(20, Math.abs(a - b)))
      // L'hora que hi havia entre els dos dits hi continua.
      setView(rangeAt(p.r0[0] + p.mid * len0 - ((fracAt(a) + fracAt(b)) / 2) * len, len))
      return
    }
    const d = drag.current
    if (!d) return
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 8) return
      d.moved = true
      if (d.axis) setGesture(true)
      box.current!.setPointerCapture(e.pointerId)
    }
    if (d.axis) {
      const len = d.r0[1] - d.r0[0]
      setView(rangeAt(d.r0[0] - ((e.clientX - d.x0) / box.current!.clientWidth) * len, len))
    } else scrubAt(e)
  }
  const end = (e: PointerEvent) => {
    if (!pts.current.delete(e.pointerId)) return
    if (pinch.current || drag.current?.moved) {
      swallowClick.current = true // només el clic d'aquest mateix gest
      setTimeout(() => (swallowClick.current = false), 60)
    }
    if (pinch.current) setView((v) => (v && v[1] - v[0] > FULL_SPAN - 1 ? FULL : v))
    // Després d'un pessic, el dit que queda no fa res fins que s'aixeca.
    pinch.current = drag.current = null
    setGesture(false)
  }
  // Ordinador: pessigar al trackpad (o Ctrl + roda) amplia; el desplaçament horitzontal mou el dia.
  const rangeRef = useRef(range)
  useEffect(() => {
    rangeRef.current = range
  }, [range])
  useEffect(() => {
    const el = box.current
    if (!el || isFull) return
    const onWheel = (e: WheelEvent) => {
      const r = rangeRef.current
      const len0 = r[1] - r[0]
      if (!e.ctrlKey && (len0 > FULL_SPAN - 0.01 || Math.abs(e.deltaX) <= Math.abs(e.deltaY))) return
      e.preventDefault()
      const b = el.getBoundingClientRect()
      const len = e.ctrlKey ? spanOf(len0 * Math.exp(e.deltaY * 0.01)) : len0
      const f = clamp((e.clientX - b.left) / b.width, 0, 1)
      const v = e.ctrlKey ? rangeAt(r[0] + f * (len0 - len), len) : rangeAt(r[0] + (e.deltaX / b.width) * len0, len0)
      rangeRef.current = v
      setView(v)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [box, isFull])

  // --- geometria ---
  const ey = (h: number) => BOT - energyAt(curve, h) * (BOT - TOP)
  const yOf = (energy: number) => BOT - energy * (BOT - TOP)
  const from = now ? clamp(now.hour, H0, H1) : H0
  const fs = Array.from({ length: SAMPLES + 1 }, (_, i) => from + ((H1 - from) * i) / SAMPLES)
  const all = Array.from({ length: SAMPLES + 1 }, (_, i) => H0 + (span * i) / SAMPLES)
  const area = `${toPath(all.map((h) => [hx(h), ey(h)]))} L${W} ${BOT} L0 ${BOT} Z`
  const forecast = H1 > from + 0.05 ? toPath(fs.map((h) => [hx(h), ey(h)])) : ''
  // Fins ara (des de la primera dada del rellotge), la vora del verd és de punts: com has estat. El que ve, la franja.
  const since = measured.length > 1 ? Math.max(H0, measured[0].hour) : H1
  const until = now ? Math.min(now.hour, H1) : H0
  const pastLine = until > since ? toPath([since, ...all.filter((h) => h > since && h < until), until].map((h) => [hx(h), ey(h)])) : ''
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
  // I els de la punta dreta (com acaba la línia), si no són els mateixos que els de la màxima o la mínima d'allà a prop.
  const hEnd = ints[ints.length - 1]
  const extrema = [...new Set([hMax, hMin])]
  if (extrema.every((h) => hx(hEnd) - hx(h) > 45)) extrema.push(hEnd)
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
  const hhmm = time

  // Marques horàries: cada 2 h; més sovint si s'amplia (o a pantalla completa, si hi caben) i menys si es veu tot el dia.
  const step = full ? (W > 600 ? 1 : 2) : span > 13 ? 3 : span > 7 ? 2 : 1
  const moreBefore = H0 > FULL[0] + 0.1
  const moreAfter = H1 < FULL[1] - 0.1
  // Les fletxes de la fila d'hores mouen la franja un quart del que es veu (12 h → 3 h), amb animació.
  const step3 = Math.max(1, Math.round(span / 4))
  const shift = (dir: number) => setView(rangeAt(Math.round(H0 + dir * step3), span))
  const ticks: number[] = []
  for (let t = Math.ceil(H0 / step) * step; t <= H1; t += step) if (t > H0 + 0.2 && t < H1 - 0.2) ticks.push(t)

  const xToHour = (x: number) => H0 + (x / W) * span
  const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }

  // --- Icones del gràfic ---
  // Quatre tipus que no es barregen mai. Els registres (episodis i «Com estic») van a la franja de dalt, a la seva hora.
  // Els factors personals (son, estrès, cansament...), a l'hora en què més es noten i enganxats a la previsió;
  // els del clima, petits i en blau, damunt de la línia de temperatura, a la seva hora. La resta no tapa la franja, la línia ni cap altra icona:
  // les del mateix tipus que es trepitjarien fan una sola bola (la que més pesa) amb un «+N» (les que amaga) per veure la resta.
  const unit = full ? 1 : width > 0 ? W / width : 0
  const r = 24 * targetScale * unit
  // Franja de dalt, per als registres; l'etiqueta de l'hora va just a sota, per no tapar-los.
  const topLimit = 3 * unit
  const laneMid = topLimit + r + 2
  const laneBottom = topLimit + 2 * r + 4
  const hourMid = laneBottom + 11 * unit
  const pillHalf = 30 * unit
  const bandAt = (h: number) => {
    if (layers.forecast && forecast && h >= from) return { hi: yOf(edge(h, 1)), lo: yOf(edge(h, -1)) }
    return { hi: ey(h) - 3, lo: ey(h) + 3 }
  }
  const bubbles: Bubble[] = []
  /** Factors personals (son, estrès...): no són d'una hora, van tots junts a dalt a la dreta. */
  const personal: Bubble[] = []
  const climate: Bubble[] = []
  factors.forEach((f, i) => {
    const weather = WEATHER_FACTORS.has(f.key)
    const c = STATUS[f.status]
    const b: Bubble = {
      key: f.key, lane: weather ? 'weather' : 'personal', rank: i, hour: f.hour, icon: factorByKey[f.key].icon, round: true,
      label: f.label, say: weather ? `Clima · ${c.say}` : c.say,
      bg: weather ? 'var(--color-weather-soft)' : c.bg, fg: weather ? 'var(--color-weather)' : c.fg, edge: weather ? 'var(--color-weather)' : 'var(--color-surface)',
      open: () => onPick(i),
    }
    // Els del clima, petits i damunt de la línia de temperatura, a la seva hora (amb la capa Clima); sense dades de temps,
    // a la fila de dalt. Els personals, junts a dalt a la dreta.
    if (weather ? !(temps.length ? showTemp : layers.icons) : !layers.icons) return
    if (!weather) personal.push(b)
    else if (inRange(f.hour)) (temps.length ? climate : bubbles).push(b)
  })
  // L'avís (groc) i el millor moment (verd), a la fila de dalt, al mig de la seva franja.
  if (layers.forecast && props.alert) {
    const a = props.alert
    const h = (a.from + a.to) / 2
    if (inRange(h))
      bubbles.push({ key: 'alert', lane: 'alert', rank: 0, hour: h, icon: TriangleAlert, round: true, label: `Compte de ${a.from} a ${a.to} h`, say: 'Possible episodi', bg: 'var(--color-warn-soft)', fg: 'var(--color-warn)', edge: 'var(--color-surface)', open: () => a.open?.() })
  }
  if (layers.forecast && props.best) {
    const w = props.best
    const h = (w.from + w.to) / 2
    if (inRange(h))
      bubbles.push({ key: 'best', lane: 'best', rank: 5, hour: h, icon: Sparkles, round: true, label: `Millor moment: ${w.label}`, say: 'Més energia', bg: 'var(--color-good-soft)', fg: 'var(--color-good)', edge: 'var(--color-surface)', open: () => setBestOpen(true) })
  }
  if (layers.records) {
    for (const e of episodes)
      if (inRange(e.hour))
        bubbles.push({ key: `e${e.id}`, lane: 'episode', rank: 10, hour: e.hour, icon: e.icon, round: false, label: e.label, extra: e.extra, say: 'Episodi', bg: 'var(--color-danger-soft)', fg: 'var(--color-danger)', edge: 'var(--color-surface)', open: () => onEpisode?.(e.id) })
    for (const rep of reports)
      if (inRange(rep.hour)) {
        const t = TONE_VAR[bandOf(rep.energy * 100)]
        bubbles.push({ key: `r${rep.id}`, lane: 'state', rank: 20, hour: rep.hour, energy: rep.energy, icon: CircleCheck, round: false, label: `Com estic · ${Math.round(rep.energy * 100)}`, say: 'Com estic', bg: t.bg, fg: t.fg, edge: 'var(--color-surface)', open: () => onReport?.(rep.id) })
      }
  }
  const cornerX = W - (away ? 80 : 32) * unit // la icona de pantalla completa i, si cal, la de tornar a les 12 h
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
  if (unit > 0) {
    // Obstacles: la franja (a trossos), el punt d'ara i les etiquetes de temperatura.
    const occupied: Bounds[] = []
    for (let x = 0; x <= W; x += 6) {
      const b = bandAt(xToHour(x))
      occupied.push({ left: x - 3, right: x + 3, top: b.hi - 2, bottom: b.lo + 2 })
    }
    const bandBoxes = occupied.length // els graus poden anar damunt de la franja; les icones, no
    if (showNow) occupied.push({ left: nowX - 9.5, right: nowX + 9.5, top: ey(now!.hour) - 9.5, bottom: ey(now!.hour) + 9.5 })
    if (showNow) occupied.push({ left: nowX - pillHalf, right: nowX + pillHalf, top: hourMid - 11 * unit, bottom: hourMid + 11 * unit })
    const line = showTemp ? tempPoints : []
    // Les icones del clima són fixes a la seva hora (amb el «+N», que sobresurt) i la resta les esquiva.
    for (const m of minis) occupied.push({ left: m.x - rMini - 2, right: m.x + rMini + 6 * unit, top: m.y - rMini - 6 * unit, bottom: m.y + rMini + 2 })
    // Agrupa per tipus les que es tocarien de costat; la primera del grup és la que més pesa.
    for (const lane of ['weather', 'state', 'episode', 'alert', 'best'] as const) {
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
        // «Com estic», sobre la corba al seu valor; la resta, a la fila de dalt.
        const target = lane === 'state' ? yOf(g[0].energy ?? 0.5) : laneMid
        void above
        slots.push({ items: g, hour: h, target, x: 0, y: 0 })
      }
    }
    slots.sort((a, b) => a.items[0].rank - b.items[0].rank)
    const isRecord = (sl: Slot) => sl.items[0].lane !== 'state'
    // Els personals, en una sola bola amb «+N» a dalt a la dreta (al costat de la icona de pantalla completa).
    const cornerLeft = full ? W : cornerX
    if (personal.length) {
      personal.sort((a, b) => a.rank - b.rank)
      slots.push({ items: personal, hour: 0, target: laneMid, x: cornerLeft - r - 4 * unit, y: laneMid })
    }
    const reserved = personal.length ? cornerLeft - 2 * r - 10 * unit : cornerLeft
    // Primer la fila de dalt (clima, episodis, avís, millor moment): només es poden moure de costat (és d'una fila).
    const placeRecord = chartPlacement(W, topLimit, laneBottom, [], reserved < W ? [{ left: reserved, right: W, top: 0, bottom: laneBottom }] : [])
    for (const sl of slots.filter((x) => isRecord(x) && x.items[0].lane !== 'personal')) Object.assign(sl, placeRecord(hx(sl.hour), sl.target, r + 1, 5 * r))
    // Els graus de la màxima i la mínima del que es veu, sempre: tocant la línia si hi ha lloc; si no, al punt lliure més proper,
    // encara que sigui fora de la zona de la corba (a la franja de dalt o a la de les hores).
    if (showTemp) {
      const micro = 0.8125 * parseFloat(getComputedStyle(document.documentElement).fontSize) * unit
      const hh = (micro * 1.25) / 2
      const taken = [...occupied.slice(bandBoxes), ...slots.filter(isRecord).map((sl) => ({ left: sl.x - r, right: sl.x + r, top: sl.y - r, bottom: sl.y + r }))]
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
    // «Com estic», sobre la corba: es pot apartar poc, perquè el punt segueixi sent el seu valor.
    const place = chartPlacement(W, laneBottom, BOT, line, occupied.slice(bandBoxes))
    for (const sl of slots.filter((x) => !isRecord(x))) Object.assign(sl, place(hx(sl.hour), sl.target, r + 1, r))
  }
  const ball = { whileTap: TAP_ROUND, initial: { scale: 0 }, animate: { scale: 1 }, transition: { ...POP, delay: 0.25 } } as const

  return (
    <>
      <div className="relative">
      <div
        ref={box}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onPointerLeave={end}
        onClickCapture={(ev) => {
          if (!swallowClick.current) return
          swallowClick.current = false
          ev.stopPropagation()
        }}
        className="relative touch-none select-none overflow-hidden rounded-card bg-surface"
        style={full ? { width: W, height: H } : { aspectRatio: `${W}/${H}` }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden="true">
          <defs>
            <clipPath id={`${uid}reveal`}>
              <motion.rect x="0" y="0" height={H} initial={instant ? false : { width: 0 }} animate={{ width: W }} transition={WIPE} />
            </clipPath>
          </defs>
          {props.best && layers.forecast && (
            <rect x={hx(props.best.from)} y={TOP - 10} width={Math.max(0, hx(props.best.to) - hx(props.best.from))} height={BOT - TOP + 10} fill="var(--color-good-soft)" opacity={0.8} />
          )}
          {props.alert && layers.forecast && (
            <rect x={hx(props.alert.from)} y={TOP - 10} width={Math.max(0, hx(props.alert.to) - hx(props.alert.from))} height={BOT - TOP + 10} fill="var(--color-warn-soft)" opacity={0.8} />
          )}
          {ticks.map((t) => (
            <path key={t} d={`M${hx(t).toFixed(1)} ${TOP - 10}V${BOT}`} stroke="var(--color-tick)" strokeWidth="1.5" strokeDasharray="3 5" />
          ))}
          <path d={`M0 ${BOT}H${W}`} stroke="var(--color-line)" strokeWidth="2" />

          <AnimatePresence>
            {layers.forecast && (
              <RevealLayer key="fc" id={`${uid}forecast`} w={W} h={H} instant={instant}>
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
              <RevealLayer key="temp" id={`${uid}temp`} w={W} h={H} instant={instant}>
                <path d={tempLine} fill="none" stroke="var(--color-weather)" strokeWidth="3" strokeLinecap="round" />
              </RevealLayer>
            )}
          </AnimatePresence>

          {showNow && <path d={`M${nowX.toFixed(1)} ${showScrub ? TOP - 10 : hourMid}V${BOT}`} stroke="var(--color-ink)" strokeWidth="2.5" />}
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

        {/* La línia de l'hora triada va per sobre de totes les icones. */}
        {showScrub && (
          <svg viewBox={`0 0 ${W} ${H}`} className="pointer-events-none absolute inset-0 z-20 size-full" aria-hidden="true">
            <path d={`M${scrubX.toFixed(1)} ${hourMid}V${BOT}`} stroke="var(--color-primary)" strokeWidth="2.5" />
            <circle cx={scrubX} cy={ey(scrub!)} r="8" fill="var(--color-primary)" stroke="var(--color-surface)" strokeWidth="3" />
          </svg>
        )}

        {/* Pantalla completa. Discreta, fosa amb el fons: 20 px a la vista, 48 per tocar. */}
        {!full && (
          <button onClick={() => setBig(true)} aria-label="Veure el dia sencer a pantalla completa" className="absolute right-1.5 top-1.5 z-10 grid size-6 place-items-center text-muted opacity-70 after:absolute after:-inset-3 after:content-['']">
            <Maximize2 size={20} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}

        {/* Torna a la vista d'entrada, només quan no hi és. */}
        {away && (
          <button onClick={() => setView(null)} aria-label={now ? "Torna a la vista de 12 hores" : "Torna al dia sencer"} className="absolute right-[54px] top-1.5 z-10 grid size-6 place-items-center text-muted opacity-70 after:absolute after:-inset-3 after:content-['']">
            <FitWidth />
          </button>
        )}

        {slots.map((sl) => {
          const b = sl.items[0]
          const Icon = b.icon
          const many = sl.items.length > 1
          // El «+N» compta tot el que amaga: les altres icones i els altres símptomes de cada episodi.
          const more = sl.items.reduce((n, x) => n + 1 + (x.extra ?? 0), 0) - 1
          return (
            <motion.button
              key={b.key}
              {...ball}
              onClick={() => (many ? setListed(sl.items) : b.open())}
              aria-label={many ? `${sl.items.length} icones juntes, la primera ${b.label}. Obre la llista` : `${b.label}, ${b.say}, a les ${hhmm(b.hour)}. Obre`}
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

        {ticks.filter((t) => !(moreBefore && hx(t) < 28) && !(moreAfter && hx(t) > W - 28)).map((t) => (
          <span key={t} className="num pointer-events-none absolute -translate-x-1/2 text-caption text-ink" style={{ left: pct(clamp(hx(t), 12 * tk, W - 12 * tk), W), top: pct(BOT + 3 * tk, H), fontSize: tk === 1 ? undefined : `calc(var(--text-caption) * ${tk})` }}>
            {t % 24}
          </span>
        ))}
        {/* Hi ha més dia cap aquí: un toc a la fletxa mou la franja horària (sense arrossegar, WCAG 2.5.7); la fila d'hores també s'arrossega. */}
        {!isFull && moreBefore && (
          <button onClick={() => shift(-1)} aria-label={`Hores d’abans, ${hhmm(Math.max(FULL[0], H0 - step3))} a ${hhmm(Math.max(FULL[0], H0 - step3) + span)}`} className="absolute left-1 z-10 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-surface text-primary shadow-soft after:absolute after:-inset-2.5 after:content-['']" style={{ top: pct((BOT + H) / 2, H) }}>
            <ChevronLeft size={20} strokeWidth={2.6} aria-hidden="true" />
          </button>
        )}
        {!isFull && moreAfter && (
          <button onClick={() => shift(1)} aria-label={`Hores de després, ${hhmm(Math.min(FULL[1], H1 + step3) - span)} a ${hhmm(Math.min(FULL[1], H1 + step3))}`} className="absolute right-1 z-10 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-surface text-primary shadow-soft after:absolute after:-inset-2.5 after:content-['']" style={{ top: pct((BOT + H) / 2, H) }}>
            <ChevronRight size={20} strokeWidth={2.6} aria-hidden="true" />
          </button>
        )}

      </div>
        {/* Les etiquetes d'hora, centrades a la seva línia: fora del retall de la targeta, passen per sobre de tot, vora inclosa. */}
        {showScrub && (
          <div
            className="num pointer-events-none absolute z-20 whitespace-nowrap rounded-full bg-primary px-2.5 py-0.5 text-micro text-surface"
            style={{ left: pct(scrubX, W), top: pct(hourMid, H), translate: '-50% -50%' }}
          >
            {hhmm(scrub!)}
          </div>
        )}
        {showNow && !showScrub && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="num pointer-events-none absolute z-20 whitespace-nowrap rounded-full bg-ink px-2.5 py-0.5 text-micro text-surface"
            style={{ left: pct(nowX, W), top: pct(hourMid, H), translate: '-50% -50%' }}
          >
            {now!.text}
          </motion.div>
        )}
      </div>

      {/* Navegador: el dia sencer en petit i la part que es veu, ressaltada. Arrossegar-la mou la vista; les vores amplien o redueixen. */}
      {!isFull && (
        <Navigator
          curve={curve}
          range={[H0, H1]}
          now={now?.hour}
          onRange={(r, live) => {
            setGesture(live)
            setView(r[1] - r[0] > FULL_SPAN - 0.5 ? FULL : r)
          }}
        />
      )}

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

      {big && (
        <FullChart
          {...props}
          scrub={scrub}
          onScrub={setScrub}
          onClose={() => {
            setBig(false)
            if (scrub !== null && !inRange(scrub)) setScrub(null)
          }}
        />
      )}

      <Sheet open={bestOpen} title="Millor moment" onClose={() => setBestOpen(false)}>
        <p className="text-body leading-snug text-ink">
          Entre les <b>{props.best?.from} i les {props.best?.to} h</b> és quan es preveu més energia. Guarda-hi el que et costa més: encàrrecs, exercici o feina que demana atenció.
        </p>
      </Sheet>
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

const PAD = 24
const HEAD = 124
const time = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

export interface StatusData {
  band: 'good' | 'warn' | 'bad'
  /** «Ara», «A les 14:30» o «Aquest dia». */
  when: string
  title: string
  /** El factor que més ho explica. */
  lead?: FactorKey
  short: string
  /** L'avís d'episodi, si n'hi ha («Compte de 14 a 18 h»). */
  alert?: string
  /** L'explicació sencera, per al full que s'obre en tocar la targeta. */
  detail: ReactNode
}

const VERDICT = { good: Smile, warn: Meh, bad: Frown } as const

/** L'estat d'ara o de l'hora triada, curt: com estàs, el que més hi pesa i l'avís. Un toc obre el detall. */
function StatusCard({ band, when, title, lead, short, alert, onOpen }: StatusData & { onOpen: () => void }) {
  const Icon = VERDICT[band]
  const t = TONE_VAR[band]
  const FIcon = lead ? factorByKey[lead].icon : CircleCheck
  return (
    <button onClick={onOpen} aria-label={`${when}: ${title}. ${short}.${alert ? ` ${alert}.` : ''} Obre el detall`} className="grid w-full gap-1 rounded-card px-3.5 py-2 text-left" style={{ background: t.bg, color: t.fg }}>
      <span className="flex items-center gap-2.5">
        <Icon size={30} strokeWidth={2} aria-hidden="true" className="shrink-0" />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="num block truncate text-micro font-semibold text-ink">{when}</span>
          <span className="block truncate text-caption font-bold">{title}</span>
        </span>
        <ChevronRight size={20} strokeWidth={2.4} aria-hidden="true" className="shrink-0 text-muted" />
      </span>
      <span className="grid gap-1 text-micro font-semibold text-ink">
        <span className="flex min-w-0 items-center gap-1.5">
          <FIcon size={15} strokeWidth={2.4} aria-hidden="true" className="shrink-0" style={{ color: t.fg }} />
          <span className="truncate">{short}</span>
        </span>
        {alert && (
          <span className="flex min-w-0 items-center gap-1.5">
            <TriangleAlert size={15} strokeWidth={2.4} aria-hidden="true" className="shrink-0 text-warn" />
            <span className="truncate">{alert}</span>
          </span>
        )}
      </span>
    </button>
  )
}

/** El dia sencer a pantalla completa i en horitzontal. Amb el mòbil dret, es gira sol: no cal tocar la rotació del mòbil. Les fitxes s'hi obren a dins. */
function FullChart({ onClose, ...chart }: ChartProps & { onClose: () => void }) {
  const view = useOpenLandscape()
  // La capçalera creix o s'encongeix amb la pantalla (mida base: un mòbil de 390 × 844), perquè no quedi petita al costat del gràfic.
  const k = clamp(Math.min(view.h / 390, view.w / 844), 0.8, 1.6)
  const { now, curve, scrub = null, layers, onToggle, chips, status } = chart
  const wrap = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const fit = useFitGroup<HTMLDivElement>()
  const [more, setMore] = useState(false)
  useModal(true, wrap, close, onClose)
  return createPortal(
    <div ref={wrap} role="dialog" aria-modal="true" aria-label="El dia sencer" className="fixed inset-0 z-40 touch-none overflow-hidden bg-bg">
      <div style={{ ...landscapeFrame(view), padding: `0 ${PAD}px` }}>
        {/* L'arc amb el número al mig; a la seva esquerra, l'estat d'aquella hora amb els avisos (un toc obre el detall);
            a sota del número, «ara» o l'hora triada; a la dreta, les capes en una fila (icona i nom a sota) i tancar. Tot creix o s'encongeix amb la pantalla. */}
        <div style={{ height: HEAD * k }}>
        <div className="relative flex origin-top-left items-center justify-center" style={{ height: HEAD, width: (view.w - 2 * PAD) / k, transform: `scale(${k})` }}>
          <div className="absolute inset-y-0 left-0 right-[calc(50%+88px)] flex items-center justify-center">
            {status && <div className="w-full max-w-64"><StatusCard {...status} onOpen={() => setMore(true)} /></div>}
          </div>
          {/* Com a la vista normal: el número i, a sota, «ara» o l'hora triada (un toc hi torna). */}
          <div className="flex shrink-0 flex-col items-center">
            <Gauge score={wellbeing(curve, scrub ?? now?.hour)} />
            <div className="flex h-8 items-center justify-center">
              {scrub !== null ? (
                <button onClick={() => chart.onScrub?.(null)} aria-label={`A les ${time(scrub)}. Torna a ara`} className="num relative flex h-8 items-center gap-1.5 rounded-full bg-primary-soft px-3 text-caption font-bold text-primary after:absolute after:-inset-y-2 after:inset-x-0 after:content-['']">
                  a les {time(scrub)}
                  <X size={16} strokeWidth={2.6} aria-hidden="true" />
                </button>
              ) : (
                <span className="text-caption font-semibold text-muted">{now ? 'ara' : 'de mitjana'}</span>
              )}
            </div>
          </div>
          <div className="absolute inset-y-0 left-[calc(50%+76px)] right-0 flex items-center gap-2">
            {onToggle ? (
              <div ref={fit} role="group" aria-label="Capes del gràfic" className="grid min-w-0 flex-1 grid-cols-4 gap-1">
                {LAYERS.filter((l) => !chips || chips.includes(l.key)).map((l) => {
                  const on = layers[l.key]
                  const Icon = l.icon
                  return (
                    <button key={l.key} aria-pressed={on} onClick={() => onToggle(l.key)} className={`flex min-w-0 flex-col items-center gap-1 text-micro font-bold tracking-tight transition-colors ${on ? 'text-ink' : 'text-muted'}`}>
                      <span className={`grid size-12 place-items-center rounded-full border-2 transition-colors ${on ? 'border-primary bg-primary-soft' : 'border-line bg-surface'}`}>
                        <Icon size={22} strokeWidth={2.4} aria-hidden="true" className={`transition-opacity ${on ? 'text-primary' : 'opacity-50'}`} />
                      </span>
                      <span data-fit className="block w-full truncate text-center">{l.label}</span>
                    </button>
                  )
                })}
              </div>
            ) : <div className="flex-1" />}
            <button ref={close} onClick={onClose} aria-label="Tanca la pantalla completa" className="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft">
              <X size={24} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
        </div>
        </div>
        <EnergyChart {...chart} onToggle={undefined} full={{ ...view, w: view.w - 2 * PAD, h: view.h - HEAD * k - 8, k }} />
      </div>
      {status && (
        <Sheet open={more} title={`${status.when}: ${status.title.toLowerCase()}`} onClose={() => setMore(false)}>
          {status.detail}
        </Sheet>
      )}
    </div>,
    document.body,
  )
}

/**
 * Navegador sota el gràfic (com els selectors de rang dels gràfics de borsa): el dia sencer amb la corba en petit
 * i una finestra amb la part que es veu. Arrossegar la finestra mou la vista; arrossegar-ne una vora amplia o redueix;
 * un toc fora la porta allà.
 */
function Navigator({ curve, range, now, onRange }: { curve: HourEnergy[]; range: Range; now?: number; onRange: (r: Range, live: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<{ mode: 'move' | 'left' | 'right'; x0: number; r0: Range; id: number; moved: boolean } | null>(null)
  const VW = 300
  const VH = 40
  const nx = (h: number) => ((h - FULL[0]) / FULL_SPAN) * VW
  const pts = Array.from({ length: 73 }, (_, i): [number, number] => {
    const h = FULL[0] + (FULL_SPAN * i) / 72
    return [nx(h), VH - 4 - energyAt(curve, h) * (VH - 10)]
  })
  const line = toPath(pts)
  const area = `${line} L${VW} ${VH} L0 ${VH} Z`
  const [a, b] = range
  const hourAt = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect()
    return FULL[0] + clamp((clientX - r.left) / r.width, 0, 1) * FULL_SPAN
  }
  const down = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    const px = (h: number) => r.left + ((h - FULL[0]) / FULL_SPAN) * r.width
    const x = e.clientX
    // Les vores es poden agafar fins a 18 px de distància (el dit és gruixut); a dins, es mou.
    const dl = Math.abs(x - px(a))
    const dr = Math.abs(x - px(b))
    let mode: 'move' | 'left' | 'right' = 'move'
    if (Math.min(dl, dr) < 18) mode = dl < dr ? 'left' : 'right'
    let r0: Range = [a, b]
    if (mode === 'move' && (x < px(a) || x > px(b))) {
      // Fora de la finestra: la porta allà, centrada al dit, i es pot continuar arrossegant.
      r0 = rangeAt(hourAt(x) - (b - a) / 2, b - a)
      onRange(r0, false)
    }
    drag.current = { mode, x0: x, r0, id: e.pointerId, moved: false }
    ref.current!.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    if (!d.moved && Math.abs(e.clientX - d.x0) < 4) return
    d.moved = true
    const w = ref.current!.getBoundingClientRect().width
    const dh = ((e.clientX - d.x0) / w) * FULL_SPAN
    const [s0, e0] = d.r0
    if (d.mode === 'move') onRange(rangeAt(s0 + dh, e0 - s0), true)
    else if (d.mode === 'left') onRange([clamp(s0 + dh, FULL[0], e0 - MIN_SPAN), e0], true)
    else onRange([s0, clamp(e0 + dh, s0 + MIN_SPAN, FULL[1])], true)
  }
  const end = (e: PointerEvent) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    drag.current = null
    if (d.moved) onRange(range, false)
  }
  const L = pct(nx(a), VW)
  const Wd = pct(nx(b) - nx(a), VW)
  return (
    <div
      ref={ref}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      aria-hidden="true"
      className="relative mt-2 h-12 touch-none select-none overflow-hidden rounded-card bg-surface"
    >
      <svg viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="none" className="absolute inset-0 size-full">
        <path d={area} fill="var(--color-primary-soft)" opacity={0.75} />
        <path d={line} fill="none" stroke="var(--color-curve)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        {now !== undefined && <path d={`M${nx(now)} 0V${VH}`} stroke="var(--color-ink)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
      </svg>
      {/* Fora de la finestra, apagat. */}
      <div className="pointer-events-none absolute inset-y-0 left-0 bg-bg/70" style={{ width: L }} />
      <div className="pointer-events-none absolute inset-y-0 right-0 bg-bg/70" style={{ left: `calc(${L} + ${Wd})` }} />
      <div className="pointer-events-none absolute inset-y-0 rounded-card border-2 border-primary" style={{ left: L, width: Wd }}>
        <span className="absolute -left-1 top-1/2 h-6 w-2 -translate-y-1/2 rounded-full bg-primary" />
        <span className="absolute -right-1 top-1/2 h-6 w-2 -translate-y-1/2 rounded-full bg-primary" />
      </div>
      {[12, 18].map((t) => (
        <span key={t} className="num pointer-events-none absolute bottom-0.5 -translate-x-1/2 text-micro text-muted" style={{ left: pct(nx(t), VW) }}>{t}</span>
      ))}
    </div>
  )
}
