import {
  Sun,
  Target,
  Sunset,
  Sunrise,
  Stethoscope,
  SlidersHorizontal,
  ArrowLeftRight,
  Bell,
  CalendarCheck,
  Check,
  ChevronDown,
  CircleCheck,
  Coins,
  Delete,
  FileText,
  Flame,
  Hourglass,
  Lock,
  LockOpen,
  Maximize2,
  Moon,
  Plus,
  Share,
  Sparkles,
  TriangleAlert,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { factorByKey, SYMPTOMS, type FactorKey } from '../../core/catalog'
import { bandOf } from '../../core/predictor'
import { setPrefs, usePrefs, type TextSize } from '../../core/prefs/prefs'
import { BAND_COLOR, BAND_INK, Gauge } from '../../ui/Gauge'
import { Segmented } from '../../ui/kit'
import { POP, TAP, TAP_ROUND } from '../../ui/motion'
import { Switch } from '../../ui/Switch'
import { useCalm } from '../../ui/useCalm'
import { FatigueGrid } from '../checkin/CheckinForm'
import { CATEGORIES } from '../../core/costs/categories'
import { LAYERS, type LayerKey } from '../today/layers'

/*
 * Els exercicis del tutorial: peces petites de les pantalles de debò que es fan servir amb el dit.
 * Són de prova (no llegeixen ni desen cap dada de salut), així funcionen també el primer dia.
 * Si canvia una funció de l'app, cal actualitzar el seu exercici aquí.
 */

export interface PracticeProps {
  /** S'ha fet el que es demanava: surt l'explicació i s'activa «Següent». */
  done: () => void
  /** Canvia la instrucció quan l'exercici té més d'un pas. */
  say: (instruction: string) => void
}

const card = 'rounded-card bg-surface shadow-soft'

/** Anella que batega al voltant del que cal tocar. Amb «Menys animacions», es queda quieta. */
function Hint({ on, children, className = '', round = 'rounded-full' }: { on: boolean; children: ReactNode; className?: string; round?: string }) {
  const calm = useCalm()
  return (
    <span className={`relative grid ${className}`}>
      {children}
      {on && (
        <motion.span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-1.5 border-4 border-primary ${round}`}
          animate={calm ? undefined : { scale: [1, 1.08, 1], opacity: [1, 0.35, 1] }}
          transition={{ duration: 1.4, repeat: Infinity }}
        />
      )}
    </span>
  )
}

/** Explicació curta que apareix en tocar alguna cosa. */
function Answer({ icon: Icon, tone, title, children }: { icon: LucideIcon; tone: 'good' | 'warn' | 'danger'; title: string; children: ReactNode }) {
  const c = { good: 'bg-good-soft text-good', warn: 'bg-warn-soft text-warn', danger: 'bg-danger-soft text-danger' }[tone]
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`flex items-center gap-3 rounded-card p-3 ${c}`}>
      <Icon size={28} strokeWidth={2.3} className="shrink-0" aria-hidden="true" />
      <span className="min-w-0">
        <span className="block text-body font-bold leading-snug">{title}</span>
        <span className="block text-caption leading-snug text-ink">{children}</span>
      </span>
    </motion.div>
  )
}

/* ---------- El mapa de l'app ---------- */

const PLACES = [
  { key: 'forecast', label: 'Pronòstic', icon: Target, where: 'A baix a l’esquerra', what: 'Com et trobaràs avui, demà i la setmana. És el que veus en obrir l’app.' },
  { key: 'plus', label: 'Afegeix', icon: Plus, where: 'A baix al mig', what: 'Per apuntar: com estàs, un símptoma o una despesa.' },
  { key: 'diary', label: 'Diari', icon: CalendarCheck, where: 'A baix a la dreta', what: 'El que ja ha passat, els costos i l’informe per al metge.' },
  { key: 'settings', label: 'Ajustos', icon: SlidersHorizontal, where: 'A dalt a l’esquerra', what: 'Lletra, avisos, privadesa i aquest tutorial.' },
  { key: 'share', label: 'Compartir', icon: Share, where: 'A dalt a la dreta', what: 'Perquè la família vegi com estàs.' },
] as const

export function MapPractice({ done, say }: PracticeProps) {
  const [seen, setSeen] = useState<string[]>([])
  const [at, setAt] = useState<(typeof PLACES)[number] | null>(null)
  const pick = (p: (typeof PLACES)[number]) => {
    setAt(p)
    const next = seen.includes(p.key) ? seen : [...seen, p.key]
    setSeen(next)
    if (next.length === PLACES.length) done()
    else say(`Molt bé. En queden ${PLACES.length - next.length}.`)
  }
  const pending = PLACES.find((p) => !seen.includes(p.key))?.key
  const button = (key: string, cls: string) => {
    const p = PLACES.find((x) => x.key === key)!
    return (
      <span className="flex min-w-0 flex-col items-center gap-1">
        <Hint on={pending === key}>
          <motion.button type="button" whileTap={TAP_ROUND} onClick={() => pick(p)} aria-label={p.label} aria-pressed={at?.key === key} className={`grid place-items-center rounded-full ${cls} ${at?.key === key ? 'ring-4 ring-ink' : ''}`}>
            <p.icon size={24} strokeWidth={2.3} aria-hidden="true" />
          </motion.button>
        </Hint>
        <span className="text-micro font-bold" aria-hidden="true">
          {p.label}
        </span>
      </span>
    )
  }
  return (
    <div className="space-y-3">
      <div className="rounded-card border-4 border-muted bg-bg p-3">
        <div className="flex items-start justify-between">
          {button('settings', 'size-12 bg-surface shadow-soft')}
          {button('share', 'size-12 bg-surface shadow-soft')}
        </div>
        <div className="my-3 space-y-2" aria-hidden="true">
          <div className="num text-center text-headline text-good">72</div>
          <div className="h-14 rounded-inner bg-primary-soft" />
        </div>
        <div className="grid grid-cols-3 items-end rounded-inner bg-surface px-1 pb-2 pt-3 shadow-nav">
          {button('forecast', 'size-12 text-primary')}
          {button('plus', 'size-16 bg-primary text-surface shadow-lift')}
          {button('diary', 'size-12 text-primary')}
        </div>
      </div>
      {at && (
        <Answer key={at.key} icon={at.icon} tone="good" title={`${at.label}: ${at.where.toLowerCase()}`}>
          {at.what}
        </Answer>
      )}
    </div>
  )
}

/* ---------- Què fer cada dia ---------- */

const MOMENTS = [
  { label: 'Al matí', icon: Sunrise, path: 'Obre l’app: Pronòstic', what: 'Mira el número i el millor moment. Posa-hi el que et costa més.' },
  { label: 'Durant el dia', icon: Sun, path: 'Botó +', what: 'Si et canvia com et trobes o surt un símptoma, apunta-ho al moment.' },
  { label: 'Al vespre', icon: Sunset, path: 'Botó + i «Demà»', what: 'Digues com ha anat i mira com pinta demà.' },
  { label: 'Abans del metge', icon: Stethoscope, path: 'Diari → Informe per al metge', what: 'Crea el PDF i porta’l a la consulta.' },
]

export function RoutinePractice({ done }: PracticeProps) {
  const [seen, setSeen] = useState<number[]>([])
  const pick = (i: number) => {
    const next = seen.includes(i) ? seen : [...seen, i]
    setSeen(next)
    if (next.length === MOMENTS.length) done()
  }
  return (
    <div className="space-y-2">
      {MOMENTS.map((m, i) => {
        const open = seen.includes(i)
        return (
          <Hint key={m.label} on={!open && i === seen.length} round="rounded-card">
            <motion.button type="button" whileTap={TAP} onClick={() => pick(i)} aria-expanded={open} className={`${card} flex min-h-16 w-full items-center gap-3 p-3 text-left`}>
              <span className={`grid size-12 shrink-0 place-items-center rounded-full ${open ? 'bg-primary text-surface' : 'bg-primary-soft text-primary'}`}>
                <m.icon size={24} strokeWidth={2.2} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-title font-bold">{m.label}</span>
                {open && (
                  <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="block text-caption leading-snug">
                    <b className="block text-primary">{m.path}</b>
                    {m.what}
                  </motion.span>
                )}
              </span>
            </motion.button>
          </Hint>
        )
      })}
    </div>
  )
}

/* ---------- Mida del text ---------- */

export function TextSizePractice({ done }: PracticeProps) {
  const { textSize } = usePrefs()
  const sizes: { key: TextSize; label: string; px: number }[] = [
    { key: 'S', label: 'Petita', px: 16 },
    { key: 'M', label: 'Mitjana', px: 20 },
    { key: 'L', label: 'Gran', px: 25 },
  ]
  return (
    <div className="space-y-3">
      <Segmented
        label="Mida del text"
        value={textSize}
        onChange={(s) => (setPrefs({ textSize: s }), done())}
        options={sizes.map((s) => ({ key: s.key, label: s.label, icon: <span className="block font-bold leading-none" style={{ fontSize: s.px }} aria-hidden="true">Aa</span> }))}
      />
      <p className={`${card} p-4 text-body`}>Avui has dormit 7,5 h. Demà pot ser un bon dia.</p>
    </div>
  )
}

/* ---------- El número ---------- */

const DAYS_BY_BAND = [
  { score: 82, tone: 'good', title: 'Verd: bon dia', text: 'Tens més energia del normal.' },
  { score: 55, tone: 'warn', title: 'Groc: amb calma', text: 'Reparteix l’esforç.' },
  { score: 28, tone: 'danger', title: 'Vermell: dia difícil', text: 'Deixa per demà el que pugui esperar.' },
] as const

export function ScorePractice({ done }: PracticeProps) {
  const [seen, setSeen] = useState<number[]>([])
  const [at, setAt] = useState<number | null>(null)
  const pick = (i: number) => {
    setAt(i)
    const next = seen.includes(i) ? seen : [...seen, i]
    setSeen(next)
    if (next.length === DAYS_BY_BAND.length) done()
  }
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {DAYS_BY_BAND.map((d, i) => (
          <Hint key={d.score} on={!seen.includes(i) && i === seen.length} round="rounded-card">
            <motion.button type="button" whileTap={TAP} onClick={() => pick(i)} aria-pressed={at === i} className={`${card} flex min-h-24 min-w-0 flex-col items-center justify-center overflow-hidden border-2 ${at === i ? 'border-primary' : 'border-transparent'}`}>
              <Gauge score={d.score} small />
              {seen.includes(i) && <Check size={18} strokeWidth={3} className="mt-1 text-primary" aria-label="Vist" />}
            </motion.button>
          </Hint>
        ))}
      </div>
      {at !== null && (
        <Answer key={at} icon={at === 0 ? CircleCheck : at === 1 ? Hourglass : TriangleAlert} tone={DAYS_BY_BAND[at].tone} title={DAYS_BY_BAND[at].title}>
          {DAYS_BY_BAND[at].text}
        </Answer>
      )}
    </div>
  )
}

/* ---------- El gràfic ---------- */

const H0 = 8
const H1 = 20
const ENERGY = [68, 76, 82, 80, 72, 60, 48, 40, 38, 46, 58, 66, 62]
const energyAt = (h: number) => {
  const i = Math.min(ENERGY.length - 2, Math.max(0, Math.floor(h - H0)))
  return ENERGY[i] + (ENERGY[i + 1] - ENERGY[i]) * (h - H0 - i)
}
const PX = (h: number) => ((h - H0) / (H1 - H0)) * 300
const Y = (v: number) => 130 - v * 1.2
const LINE = ENERGY.map((v, i) => `${i ? 'L' : 'M'}${PX(H0 + i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ')

/** Corba de mostra, amb el mateix aspecte que la del Pronòstic. */
function MiniCurve({ children, line = true, temp }: { children?: ReactNode; line?: boolean; temp?: boolean }) {
  return (
    <div className="relative h-36">
      <svg viewBox="0 0 300 140" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
        {line && <path d={`${LINE} V140 H0 Z`} fill="var(--color-primary-soft)" />}
        {line && <path d={LINE} fill="none" stroke="var(--color-curve)" strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
        {temp && <path d="M0 108 C50 96 90 40 150 34 C200 30 240 78 300 96" fill="none" stroke="var(--color-weather)" strokeWidth="3" vectorEffect="non-scaling-stroke" />}
      </svg>
      {children}
    </div>
  )
}

export function ScrubPractice({ done }: PracticeProps) {
  const [hour, setHour] = useState(12)
  const [touched, setTouched] = useState(false)
  const range = useRef([12, 12])
  const calm = useCalm()
  const look = (h: number) => {
    const next = Math.round(Math.min(H1, Math.max(H0, h)))
    setHour(next)
    setTouched(true)
    range.current = [Math.min(range.current[0], next), Math.max(range.current[1], next)]
    if (range.current[1] - range.current[0] >= 5) done()
  }
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    look(H0 + ((e.clientX - b.left) / b.width) * (H1 - H0))
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') look(hour - 1)
    if (e.key === 'ArrowRight') look(hour + 1)
  }
  const score = Math.round(energyAt(hour))
  const left = `${((hour - H0) / (H1 - H0)) * 100}%`
  return (
    <div className={`${card} p-4`}>
      <p className="num text-center text-display leading-none" style={{ color: BAND_INK[bandOf(score)] }}>
        {score}
      </p>
      <p className="num mb-2 text-center text-caption font-bold text-muted">a les {hour}:00</p>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Hora del dia"
        aria-valuemin={H0}
        aria-valuemax={H1}
        aria-valuenow={hour}
        aria-valuetext={`A les ${hour}, benestar ${score}`}
        onKeyDown={key}
        onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), at(e))}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && at(e)}
        className="touch-pan-y cursor-ew-resize select-none"
      >
        <MiniCurve>
          <motion.span aria-hidden="true" className="absolute inset-y-0 w-0" animate={!touched && !calm ? { left: ['25%', '75%', '25%'] } : { left }} transition={!touched && !calm ? { duration: 3.2, repeat: Infinity } : { duration: 0 }}>
            <span className="absolute inset-y-0 -left-px w-[3px] rounded bg-ink" />
            <span className="absolute -left-6 top-1/2 -mt-6 grid size-12 place-items-center rounded-full border-4 border-primary bg-surface/80 text-primary">
              <ArrowLeftRight size={20} strokeWidth={2.6} />
            </span>
          </motion.span>
        </MiniCurve>
      </div>
      <div className="num mt-1 flex justify-between text-micro font-bold text-muted" aria-hidden="true">
        {[8, 11, 14, 17, 20].map((h) => (
          <span key={h}>{h}</span>
        ))}
      </div>
    </div>
  )
}

/* ---------- Les icones del gràfic ---------- */

const ICONS: { key: FactorKey; tone: 'good' | 'warn' | 'danger'; pos: string; why: string }[] = [
  { key: 'sleep', tone: 'good', pos: 'left-[8%] top-0', why: 'Has dormit bé: t’ajuda.' },
  { key: 'stress', tone: 'warn', pos: 'left-[42%] top-0', why: 'Vigila: avui pesa una mica.' },
  { key: 'heat', tone: 'danger', pos: 'right-[8%] top-0', why: factorByKey.heat.tip },
]
const SOFT = { good: 'bg-good-soft text-good', warn: 'bg-warn-soft text-warn', danger: 'bg-danger-soft text-danger' }

export function IconsPractice({ done }: PracticeProps) {
  const [at, setAt] = useState<number | null>(null)
  return (
    <div className="space-y-3">
      <div className={`${card} p-4 pt-3`}>
        <MiniCurve>
          {ICONS.map((f, i) => {
            const Icon = factorByKey[f.key].icon
            return (
              <Hint key={f.key} on={at === null && i === 2} className={`!absolute ${f.pos}`}>
                <motion.button type="button" whileTap={TAP_ROUND} onClick={() => (setAt(i), done())} aria-label={factorByKey[f.key].label} aria-pressed={at === i} className={`grid size-14 place-items-center rounded-full shadow-ball ${SOFT[f.tone]} ${at === i ? 'ring-4 ring-ink' : ''}`}>
                  <Icon size={28} strokeWidth={2.3} aria-hidden="true" />
                </motion.button>
              </Hint>
            )
          })}
        </MiniCurve>
      </div>
      {at !== null && (
        <Answer key={at} icon={factorByKey[ICONS[at].key].icon} tone={ICONS[at].tone} title={factorByKey[ICONS[at].key].label}>
          {ICONS[at].why}
        </Answer>
      )}
    </div>
  )
}

/* ---------- La targeta del dia ---------- */

export function DayCardPractice({ done }: PracticeProps) {
  const [open, setOpen] = useState(false)
  return (
    <Hint on={!open} round="rounded-card">
      <button type="button" aria-expanded={open} onClick={() => (setOpen(!open), done())} className="w-full rounded-card bg-warn-soft p-4 text-left">
        <span className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-warn">
            <Moon size={24} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-title font-bold">Ara, amb calma</span>
            <span className="block text-caption">Has dormit poc</span>
          </span>
          <ChevronDown size={22} strokeWidth={2.4} className={`shrink-0 text-muted ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </span>
        <span className="mt-2 flex items-center gap-2 text-caption">
          <TriangleAlert size={18} className="shrink-0 text-warn" aria-hidden="true" />
          Compte de 16 a 19 h
        </span>
        <span className="mt-1 flex items-center gap-2 text-caption">
          <Sparkles size={18} className="shrink-0 text-good" aria-hidden="true" />
          Millor moment: 9 – 13 h
        </span>
        {open && (
          <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 block space-y-2 rounded-inner bg-surface p-3 text-caption">
            <span className="block">
              <b>Per què? </b>Has dormit menys que de costum i a la tarda farà calor.
            </span>
            <span className="block">
              <b>Què fer: </b>deixa el que costa més per al matí.
            </span>
          </motion.span>
        )}
      </button>
    </Hint>
  )
}

/* ---------- Com estic ---------- */

export function CheckinPractice({ done, say }: PracticeProps) {
  const [stage, setStage] = useState<'plus' | 'menu' | 'form' | 'saved'>('plus')
  const [fatigue, setFatigue] = useState<number | null>(null)
  const openMenu = () => {
    setStage('menu')
    say('Ara toca «Com estic».')
  }

  if (stage === 'saved')
    return (
      <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={POP} className={`${card} flex flex-col items-center gap-1 p-5 text-warn`}>
        <Flame size={72} strokeWidth={1.8} aria-hidden="true" />
        <p className="num text-headline">1 dia seguit</p>
        <p className="text-caption font-bold text-muted">Cada dia anotat allarga la ratxa.</p>
      </motion.div>
    )

  if (stage === 'form')
    return (
      <div className={`${card} space-y-3 p-4`}>
        <p className="flex items-center gap-2 text-body font-bold">
          <Moon size={22} className="shrink-0 text-primary" aria-hidden="true" />
          Son: <span className="num">7,5 h</span>
        </p>
        <p className="text-body font-bold">Quanta fatiga tens ara?</p>
        <FatigueGrid
          value={fatigue}
          onChange={(v) => {
            setFatigue(v)
            say('Molt bé. Ara toca «Desa».')
          }}
        />
        <Hint on={fatigue !== null}>
          <motion.button type="button" whileTap={TAP} disabled={fatigue === null} onClick={() => (setStage('saved'), say('Desat.'), done())} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-title font-bold text-surface disabled:bg-track disabled:text-muted">
            <Check size={22} strokeWidth={3} aria-hidden="true" />
            Desa
          </motion.button>
        </Hint>
      </div>
    )

  const items = [
    { label: 'Com estic', icon: CircleCheck, c: 'bg-primary text-surface', run: () => (setStage('form'), say('Toca un número: 1 és gens de fatiga, 10 és moltíssima.')) },
    { label: 'Episodi', icon: Zap, c: 'bg-danger-soft text-danger', run: () => say('Això és per a un símptoma. Ara toca «Com estic».') },
    { label: 'Despesa', icon: Coins, c: 'bg-surface text-ink border border-line', run: () => say('Això és per al que pagues. Ara toca «Com estic».') },
  ]
  return (
    <div className={`${card} flex min-h-56 flex-col items-center justify-end gap-4 p-4`}>
      {stage === 'menu' && (
        <div className="grid w-full grid-cols-3 gap-2">
          {items.map((it, i) => (
            <motion.button key={it.label} type="button" onClick={it.run} initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: i === 1 ? -12 : 0 }} transition={{ ...POP, delay: i * 0.07 }} whileTap={TAP_ROUND} className="flex min-w-0 flex-col items-center gap-1.5 text-caption font-bold">
              <Hint on={i === 0}>
                <span className={`grid size-16 place-items-center rounded-full shadow-ball ${it.c}`}>
                  <it.icon size={28} strokeWidth={2.2} aria-hidden="true" />
                </span>
              </Hint>
              {it.label}
            </motion.button>
          ))}
        </div>
      )}
      <div className="flex flex-col items-center gap-1">
        <Hint on={stage === 'plus'}>
          <motion.button type="button" whileTap={TAP_ROUND} onClick={() => (stage === 'plus' ? openMenu() : (setStage('plus'), say('Toca el botó + verd.')))} aria-label={stage === 'plus' ? 'Afegeix' : 'Tanca'} className="grid size-18 place-items-center rounded-full bg-primary text-surface shadow-lift">
            <motion.span animate={{ rotate: stage === 'menu' ? 45 : 0 }} className="grid">
              <Plus size={34} strokeWidth={2.6} aria-hidden="true" />
            </motion.span>
          </motion.button>
        </Hint>
        <span className="text-micro font-bold text-primary" aria-hidden="true">
          {stage === 'plus' ? 'Afegeix' : 'Tanca'}
        </span>
      </div>
    </div>
  )
}

/* ---------- Episodi ---------- */

export function EpisodePractice({ done, say }: PracticeProps) {
  const [symptom, setSymptom] = useState<string | null>(null)
  const [force, setForce] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  if (saved)
    return (
      <div className="space-y-3">
        <Answer icon={CircleCheck} tone="good" title="Anotat">
          Surt al gràfic com un quadrat. Toca’l per canviar-lo o esborrar-lo.
        </Answer>
        <Answer icon={TriangleAlert} tone="danger" title="Si dura més de 24 h">
          Pot ser un brot. L’app t’avisarà: parla amb el teu equip clínic.
        </Answer>
      </div>
    )
  return (
    <div className={`${card} space-y-3 p-4`}>
      {/* Amb el nom al costat: una icona sola no s'entén el primer dia. */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-2" role="radiogroup" aria-label="Símptoma">
        {/* Quatre n’hi ha prou per aprendre el gest, i així hi cap tot amb text gran. */}
        {SYMPTOMS.filter((s) => ['fatigue', 'gait', 'cognition', 'vision'].includes(s.key)).map((s, i) => (
          <Hint key={s.key} on={symptom === null && i === 0} round="rounded-inner">
            <motion.button type="button" role="radio" aria-checked={symptom === s.key} whileTap={TAP} onClick={() => (setSymptom(s.key), say('Ara tria com és de fort.'))} className={`flex min-h-14 min-w-0 items-center gap-2 rounded-inner px-2.5 text-left text-caption font-bold leading-tight ${symptom === s.key ? 'bg-danger text-surface' : 'bg-danger-soft text-ink'}`}>
              <s.icon size={22} strokeWidth={2.2} className={`shrink-0 ${symptom === s.key ? '' : 'text-danger'}`} aria-hidden="true" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{s.label}</span>
            </motion.button>
          </Hint>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Intensitat">
        {['Lleu', 'Moderat', 'Fort'].map((f) => (
          <motion.button key={f} type="button" role="radio" aria-checked={force === f} disabled={!symptom} whileTap={TAP} onClick={() => (setForce(f), say('Ara toca «Desa».'))} className={`min-h-12 min-w-0 rounded-full border-2 px-1 text-caption font-bold disabled:opacity-40 ${force === f ? 'border-primary bg-primary-soft' : 'border-line bg-surface'}`}>
            {f}
          </motion.button>
        ))}
      </div>
      <Hint on={!!force}>
        <motion.button type="button" whileTap={TAP} disabled={!force} onClick={() => (setSaved(true), say('Desat.'), done())} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-title font-bold text-surface disabled:bg-track disabled:text-muted">
          <Check size={22} strokeWidth={3} aria-hidden="true" />
          Desa
        </motion.button>
      </Hint>
    </div>
  )
}

/* ---------- Diari ---------- */

const MONTH = [82, 76, 55, 80, 34, 58, 84, 71, 90, 30, 52, 78, 60, 73]
const FILL = { good: ['h-full', 'bg-good-soft'], warn: ['h-2/3', 'bg-warn-soft'], bad: ['h-1/3', 'bg-danger-soft'] } as const

export function DiaryPractice({ done }: PracticeProps) {
  const [at, setAt] = useState<number | null>(null)
  const band = at === null ? 'good' : bandOf(MONTH[at])
  return (
    <div className="space-y-3">
      <div className={`${card} grid grid-cols-7 gap-1 p-3`}>
        {MONTH.map((v, i) => {
          const [h, bg] = FILL[bandOf(v)]
          return (
            <Hint key={i} on={at === null && i === 4}>
              <button type="button" onClick={() => (setAt(i), done())} aria-label={`Dia ${i + 1}`} aria-pressed={at === i} className={`relative grid aspect-square min-w-0 place-items-center overflow-hidden rounded-full bg-bg ${at === i ? 'ring-2 ring-ink' : ''}`}>
                <span className={`absolute inset-x-0 bottom-0 ${h} ${bg}`} />
                <span className="num relative text-micro">{i + 1}</span>
              </button>
            </Hint>
          )
        })}
      </div>
      {at !== null && (
        <Answer key={at} icon={CalendarCheck} tone={band === 'bad' ? 'danger' : band} title={`Dia ${at + 1}: ${band === 'good' ? 'bon dia' : band === 'warn' ? 'dia regular' : 'dia difícil'}`}>
          Aquí veus el son, la fatiga, els episodis i les despeses d’aquell dia.
        </Answer>
      )}
    </div>
  )
}

/* ---------- Setmana ---------- */

const WEEK = [
  ['dl', 74],
  ['dt', 68],
  ['dc', 81],
  ['dj', 55],
  ['dv', 32],
  ['ds', 62],
  ['dg', 77],
] as const

export function WeekPractice({ done, say }: PracticeProps) {
  const [at, setAt] = useState<number | null>(null)
  const pick = (i: number) => {
    setAt(i)
    if (bandOf(WEEK[i][1]) === 'bad') done()
    else say('Aquest no és. Busca la barra vermella.')
  }
  return (
    <div className={`${card} grid grid-cols-7 gap-1.5 p-3`}>
      {WEEK.map(([d, v], i) => (
        <button key={d} type="button" onClick={() => pick(i)} aria-label={`${d}: ${v}`} aria-pressed={at === i} className="flex min-w-0 flex-col items-center gap-1">
          <span className={`relative h-36 w-full overflow-hidden rounded-inner bg-bg ${at === i ? 'ring-2 ring-ink' : ''}`}>
            <motion.span className="absolute inset-x-0 bottom-0 rounded-inner" style={{ background: BAND_COLOR[bandOf(v)] }} initial={{ height: 0 }} animate={{ height: `${v}%` }} transition={{ delay: i * 0.06 }} />
          </span>
          <span className="text-micro font-bold text-muted">{d}</span>
          <span className="num min-h-5 text-caption">{at === i ? v : ''}</span>
        </button>
      ))}
    </div>
  )
}

/* ---------- Què m'afecta ---------- */

const AFFECTS: { key: FactorKey; value: number }[] = [
  { key: 'sleep', value: 9 },
  { key: 'heat', value: -24 },
  { key: 'stress', value: -8 },
]

export function AffectsPractice({ done, say }: PracticeProps) {
  const [at, setAt] = useState<number | null>(null)
  const pick = (i: number) => {
    setAt(i)
    if (AFFECTS[i].key === 'heat') done()
    else say(AFFECTS[i].value > 0 ? 'Aquest t’ajuda. Busca el que més et pesa.' : 'Aquest pesa, però n’hi ha un de més gran.')
  }
  return (
    <div className={`${card} space-y-2 p-3`}>
      {AFFECTS.map((r, i) => {
        const Icon = factorByKey[r.key].icon
        const good = r.value > 0
        const bar = (
          <motion.span initial={{ width: 0 }} animate={{ width: `${40 + Math.abs(r.value) * 2.5}%` }} transition={{ delay: i * 0.12 }} className={`num flex h-9 items-center rounded-full px-2 text-caption ${good ? 'justify-start bg-good-soft text-good' : 'justify-end bg-danger-soft text-danger'}`}>
            {good ? '+' : '−'}
            {Math.abs(r.value)}
          </motion.span>
        )
        return (
          <button key={r.key} type="button" onClick={() => pick(i)} aria-label={`${factorByKey[r.key].label}: ${r.value} punts`} className={`grid min-h-14 w-full grid-cols-[minmax(0,1fr)_3rem_minmax(0,1fr)] items-center gap-2 rounded-inner ${at === i ? 'ring-2 ring-ink' : ''}`}>
            <span className="flex justify-end">{good && bar}</span>
            <span className={`grid size-12 place-items-center rounded-full ${good ? SOFT.good : SOFT.danger}`}>
              <Icon size={22} strokeWidth={2.3} aria-hidden="true" />
            </span>
            <span className="flex">{!good && bar}</span>
          </button>
        )
      })}
      <p className="min-h-6 text-center text-body font-bold">{at === null ? '' : factorByKey[AFFECTS[at].key].label}</p>
    </div>
  )
}

/* ---------- Capes ---------- */

export function LayersPractice({ done }: PracticeProps) {
  const [on, setOn] = useState<Record<LayerKey, boolean>>({ forecast: true, records: true, icons: true, temp: true })
  const Heat = factorByKey.heat.icon
  return (
    <div className={`${card} space-y-3 p-4`}>
      <MiniCurve line={on.forecast} temp={on.temp}>
        {on.records && (
          <span className="absolute left-[18%] top-0 grid size-11 place-items-center rounded-inner bg-danger-soft text-danger shadow-ball">
            <Zap size={22} />
          </span>
        )}
        {on.icons && (
          <span className="absolute right-[10%] top-0 grid size-11 place-items-center rounded-full bg-good-soft text-good shadow-ball">
            <Moon size={22} />
          </span>
        )}
        {on.temp && (
          <span className="absolute left-[46%] top-2 grid size-9 place-items-center rounded-full bg-weather-soft text-weather">
            <Heat size={18} />
          </span>
        )}
      </MiniCurve>
      <div className="grid grid-cols-2 gap-2">
        {LAYERS.map((l) => (
          <Hint key={l.key} on={l.key === 'temp' && on.temp}>
            <motion.button type="button" whileTap={TAP} aria-pressed={on[l.key]} onClick={() => (setOn({ ...on, [l.key]: !on[l.key] }), done())} className={`flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-full border-2 border-primary text-caption font-bold ${on[l.key] ? 'bg-primary-soft text-primary' : 'bg-surface text-muted opacity-60'}`}>
              <l.icon size={20} strokeWidth={2.3} aria-hidden="true" />
              {l.label}
            </motion.button>
          </Hint>
        ))}
      </div>
    </div>
  )
}

/* ---------- Gràfic gran ---------- */

export function FullScreenPractice({ done, say }: PracticeProps) {
  const [big, setBig] = useState(false)
  return (
    <div className={`${card} relative p-4 pt-14`}>
      <Hint on={!big} className="!absolute right-2 top-2">
        <motion.button
          type="button"
          whileTap={TAP_ROUND}
          onClick={() => {
            setBig(!big)
            if (!big) say('Això és el dia sencer. Toca × per tornar.')
            else done()
          }}
          aria-label={big ? 'Tanca la pantalla completa' : 'Veure el dia sencer'}
          className="grid size-12 place-items-center rounded-full bg-bg text-ink"
        >
          {big ? <X size={22} strokeWidth={2.6} aria-hidden="true" /> : <Maximize2 size={22} strokeWidth={2.4} aria-hidden="true" />}
        </motion.button>
      </Hint>
      <motion.div animate={{ scaleY: big ? 1.5 : 1 }} style={{ originY: 0 }} className={big ? 'mb-18' : ''}>
        <MiniCurve />
      </motion.div>
      <p className="num mt-2 flex justify-between text-micro font-bold text-muted">
        <span>{big ? '6 h' : '8 h'}</span>
        <span>{big ? '24 h' : '20 h'}</span>
      </p>
    </div>
  )
}

/* ---------- Costos ---------- */

export function CostsPractice({ done, say }: PracticeProps) {
  const [months, setMonths] = useState(0)
  const paid = months === 3
  const tap = () => {
    const next = months + 1
    setMonths(next)
    if (next === 3) {
      say('Ha arribat l’ajut. Ara ja saps què has avançat.')
      done()
    }
  }
  return (
    <div className={`${card} space-y-3 p-4 text-center`}>
      <p className="text-caption font-bold text-muted">{paid ? 'Has avançat mentre esperaves' : 'Avançat de la teva butxaca'}</p>
      <motion.p key={months} initial={{ scale: 1.25 }} animate={{ scale: 1 }} className="num text-display text-warn">
        {months * 120} €
      </motion.p>
      <div className="flex gap-2" aria-hidden="true">
        {[1, 2, 3].map((m) => (
          <span key={m} className={`h-3 flex-1 rounded-full ${months >= m ? 'bg-warn-ring' : 'bg-track'}`} />
        ))}
      </div>
      {paid ? (
        <Answer icon={CircleCheck} tone="good" title="Ajut cobrat">
          L’app guarda quan el vas demanar i quan ha arribat.
        </Answer>
      ) : (
        <Hint on>
          <motion.button type="button" whileTap={TAP} onClick={tap} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-title font-bold text-surface">
            <Hourglass size={22} strokeWidth={2.4} aria-hidden="true" />
            Passa un mes
          </motion.button>
        </Hint>
      )}
    </div>
  )
}

/* ---------- Despesa ---------- */

export function ExpensePractice({ done, say }: PracticeProps) {
  const [cat, setCat] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  if (saved)
    return (
      <Answer icon={CircleCheck} tone="good" title="Despesa apuntada">
        Se suma al que has gastat aquest mes.
      </Answer>
    )
  return (
    <div className={`${card} space-y-3 p-3`}>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Què és">
        {CATEGORIES.map((c, i) => (
          <Hint key={c.key} on={cat === null && i === 0} round="rounded-inner">
            <motion.button type="button" role="radio" aria-checked={cat === c.key} whileTap={TAP} onClick={() => (setCat(c.key), say('Ara toca «Desa».'))} className={`flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 rounded-inner border-2 p-1 text-center text-micro font-bold ${cat === c.key ? 'border-primary bg-primary-soft' : 'border-line'}`}>
              <c.icon size={22} strokeWidth={2.2} className="text-primary" aria-hidden="true" />
              <span className="max-w-full [overflow-wrap:anywhere]">{c.label}</span>
            </motion.button>
          </Hint>
        ))}
      </div>
      <p className="num text-center text-headline">24 €</p>
      <Hint on={!!cat}>
        <motion.button type="button" whileTap={TAP} disabled={!cat} onClick={() => (setSaved(true), say('Desat.'), done())} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-title font-bold text-surface disabled:bg-track disabled:text-muted">
          <Check size={22} strokeWidth={3} aria-hidden="true" />
          Desa
        </motion.button>
      </Hint>
    </div>
  )
}

/* ---------- Informe ---------- */

const PAGES = [
  { title: 'Els teus dies', c: 'bg-primary text-surface' },
  { title: 'Què et fa mal', c: 'bg-warn-soft text-warn' },
  { title: 'El que ve', c: 'bg-night text-weather' },
]

export function ReportPractice({ done }: PracticeProps) {
  const [page, setPage] = useState(0)
  const next = () => {
    const n = (page + 1) % PAGES.length
    setPage(n)
    if (n === PAGES.length - 1) done()
  }
  return (
    <div className="flex flex-col items-center gap-3">
      <Hint on={page === 0} round="rounded-card">
        <motion.button key={page} type="button" whileTap={TAP} onClick={next} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} aria-label={`Targeta ${page + 1} de ${PAGES.length}: ${PAGES[page].title}. Passa a la següent`} className={`flex h-52 w-44 flex-col justify-between rounded-card p-4 text-left shadow-lift ${PAGES[page].c}`}>
          <FileText size={28} aria-hidden="true" />
          <span className="flex h-20 items-end gap-1.5" aria-hidden="true">
            {[0.5, 0.8, 0.35, 0.65, 0.95].map((h, i) => (
              <span key={i} className="flex-1 rounded-sm bg-current opacity-60" style={{ height: `${h * 100}%` }} />
            ))}
          </span>
          <span className="text-title font-bold">{PAGES[page].title}</span>
        </motion.button>
      </Hint>
      <p className="num text-caption font-bold text-muted">
        {page + 1} / {PAGES.length}
      </p>
    </div>
  )
}

/* ---------- Compartir ---------- */

export function SharePractice({ done, say }: PracticeProps) {
  const [causes, setCauses] = useState<'no' | 'yes'>('no')
  const [chose, setChose] = useState(false)
  const [sent, setSent] = useState(false)
  return (
    <div className="space-y-3">
      <div className={`${card} flex flex-col items-center gap-2 p-4`}>
        <span className="text-caption font-bold text-muted">El que veurà l’altra persona</span>
        <Gauge score={72} small />
        <span className="flex min-h-11 gap-2">
          {causes === 'yes' &&
            (['sleep', 'heat'] as const).map((k) => {
              const Icon = factorByKey[k].icon
              return (
                <motion.span key={k} initial={{ scale: 0 }} animate={{ scale: 1 }} className={`grid size-11 place-items-center rounded-full ${k === 'heat' ? SOFT.danger : SOFT.good}`}>
                  <Icon size={22} aria-hidden="true" />
                </motion.span>
              )
            })}
        </span>
      </div>
      <Segmented
        label="Què es comparteix"
        value={causes}
        onChange={(v) => (setCauses(v), setChose(true), say('Ara toca «Comparteix».'))}
        options={[
          { key: 'no', label: 'Només l’estat' },
          { key: 'yes', label: 'Amb les causes' },
        ]}
      />
      {sent ? (
        <Answer icon={CircleCheck} tone="good" title="Enllaç enviat">
          Tu tries fins quan, i el pots aturar quan vulguis.
        </Answer>
      ) : (
        <Hint on={chose}>
          <motion.button type="button" whileTap={TAP} onClick={() => (setSent(true), done())} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-title font-bold text-surface">
            <Share size={22} strokeWidth={2.4} aria-hidden="true" />
            Comparteix
          </motion.button>
        </Hint>
      )}
    </div>
  )
}

/* ---------- Avisos ---------- */

const NOTICES = [
  { label: 'Millor moment del dia', title: 'Bon dia', body: 'Avui el millor moment és de 9 a 13 h.' },
  { label: 'Calor o canvi brusc', title: 'D’aquí a 2 h, calor', body: 'Arribarà a 29 °C cap a les 16 h. Busca un lloc fresc.' },
  { label: 'Dia difícil demà', title: 'Demà pot ser un dia difícil', body: 'Deixa per a un altre dia el que pugui esperar.' },
  { label: 'Terminis dels ajuts', title: 'Ajut: termini superat', body: 'Ja pots reclamar.' },
]

export function NoticePractice({ done }: PracticeProps) {
  const [at, setAt] = useState<number | null>(null)
  return (
    <div className="space-y-3">
      {at !== null && (
        <motion.div key={at} initial={{ y: -24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className={`${card} flex items-center gap-3 p-3`}>
          <Bell size={24} className="shrink-0 text-primary" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-caption font-bold">{NOTICES[at].title}</span>
            <span className="block text-caption text-muted">{NOTICES[at].body}</span>
          </span>
        </motion.div>
      )}
      <div className={`${card} divide-y divide-line px-4`}>
        {NOTICES.map((n, i) => (
          <div key={n.label} className="flex min-h-16 items-center justify-between gap-3">
            <span className="min-w-0 text-body font-bold">{n.label}</span>
            <Switch label={n.label} on={at === i} onChange={(v) => (setAt(v ? i : null), v && done())} />
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------- Ajustos ---------- */

export function SettingsPractice({ done }: PracticeProps) {
  const p = usePrefs()
  const rows = [
    { label: 'Mode fosc', on: p.theme === 'dark', set: (v: boolean) => setPrefs({ theme: v ? 'dark' : 'light', themeSet: true }) },
    { label: 'Botons grans', on: p.largeTargets, set: (v: boolean) => setPrefs({ largeTargets: v }) },
    { label: 'Contrast alt', on: p.contrast === 'high', set: (v: boolean) => setPrefs({ contrast: v ? 'high' : 'normal' }) },
  ]
  return (
    <div className={`${card} divide-y divide-line px-4`}>
      {rows.map((r) => (
        <div key={r.label} className="flex min-h-16 items-center justify-between gap-3">
          <span className="min-w-0 text-body font-bold">{r.label}</span>
          <Switch label={r.label} on={r.on} onChange={(v) => (r.set(v), done())} />
        </div>
      ))}
    </div>
  )
}

/* ---------- Privadesa ---------- */

export function PrivacyPractice({ done, say }: PracticeProps) {
  const [n, setN] = useState(0)
  const open = n === 4
  useEffect(() => {
    if (!open) return
    say('Obert. Amb un PIN, només hi entres tu.')
    done()
    // Només quan s'obre.
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const Icon = open ? LockOpen : Lock
  return (
    <div className={`${card} flex flex-col items-center gap-3 p-4`}>
      <motion.span key={String(open)} initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={POP} className={`grid size-20 place-items-center rounded-full ${open ? SOFT.good : 'bg-primary-soft text-primary'}`}>
        <Icon size={40} strokeWidth={2.1} aria-hidden="true" />
      </motion.span>
      <p className="flex gap-3" role="status" aria-label={`${n} de 4 números`}>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`size-4 rounded-full ${n >= i ? 'bg-ink' : 'bg-track'}`} />
        ))}
      </p>
      <div className="grid w-full max-w-64 grid-cols-3 gap-2">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k) =>
          k === '' ? (
            <span key="gap" />
          ) : (
            <motion.button key={k} type="button" whileTap={TAP_ROUND} onClick={() => setN((v) => (k === 'del' ? Math.max(0, v - 1) : Math.min(4, v + 1)))} aria-label={k === 'del' ? 'Esborra' : k} className="num grid h-12 place-items-center rounded-inner bg-bg text-title">
              {k === 'del' ? <Delete size={22} aria-hidden="true" /> : k}
            </motion.button>
          ),
        )}
      </div>
    </div>
  )
}
