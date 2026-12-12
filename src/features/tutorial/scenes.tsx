import {
  CalendarCheck,
  Check,
  CircleCheck,
  CloudSun,
  Coins,
  Contrast,
  FileText,
  Flame,
  Hand,
  KeyRound,
  Link2,
  Lock,
  Minus,
  Moon,
  PencilLine,
  PiggyBank,
  Plus,
  Share,
  Shapes,
  SlidersHorizontal,
  Target,
  TrendingUp,
  TriangleAlert,
  Type,
  Volume2,
  Zap,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react'
import { motion, type Transition } from 'motion/react'
import type { ReactNode } from 'react'
import { factorByKey, SYMPTOMS } from '../../core/catalog'
import { useCalm } from '../../ui/useCalm'

/*
 * Els dibuixos del tutorial: versions petites i animades de les pantalles de debò, amb les mateixes
 * icones i colors. Són decoratius (el que cal saber ja ho diu el text) i no depenen de cap dada,
 * així funcionen també el primer dia.
 */

/** Animació que es repeteix; amb «Menys animacions», es queda al final. */
function useLoop() {
  const calm = useCalm()
  return (t: Transition = {}): Transition => (calm ? { duration: 0 } : { repeat: Infinity, repeatDelay: 1, ...t })
}

const pop = (i: number) => ({ initial: { scale: 0, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { type: 'spring', stiffness: 320, damping: 18, delay: 0.15 + i * 0.12 } as const })

function Bubble({ icon: Icon, className = 'bg-primary-soft text-primary', size = 'size-11', square }: { icon: LucideIcon; className?: string; size?: string; square?: boolean }) {
  return (
    <span className={`grid shrink-0 place-items-center shadow-ball ${square ? 'rounded-inner' : 'rounded-full'} ${size} ${className}`}>
      <Icon size={22} strokeWidth={2.3} />
    </span>
  )
}

const CURVE = 'M0 74 C30 68 48 34 82 30 C118 26 130 72 168 80 C204 88 222 50 260 44'

function Curve({ children, band = true }: { children?: ReactNode; band?: boolean }) {
  return (
    <div className="relative h-[130px] w-[260px]">
      <svg viewBox="0 0 260 130" className="absolute inset-0 size-full overflow-visible">
        <motion.path d={`${CURVE} V130 H0 Z`} fill="var(--color-primary-soft)" initial={{ opacity: 0 }} animate={{ opacity: 0.8 }} transition={{ delay: 0.5, duration: 0.6 }} />
        {band && <motion.path d="M130 48 C142 66 152 78 168 66 C204 70 222 30 260 22 V68 C222 72 204 108 168 96 C148 90 140 70 130 48 Z" fill="var(--color-curve)" initial={{ opacity: 0 }} animate={{ opacity: 0.25 }} transition={{ delay: 1, duration: 0.6 }} />}
        <motion.path d={CURVE} fill="none" stroke="var(--color-curve)" strokeWidth="4" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: 'easeOut' }} />
      </svg>
      {children}
    </div>
  )
}

export function ForecastScene() {
  const arc = 'M20 100 A80 80 0 0 1 180 100'
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative">
        <svg viewBox="0 0 200 112" className="w-[220px]">
          <path d={arc} fill="none" stroke="var(--color-track)" strokeWidth="16" strokeLinecap="round" />
          <motion.path d={arc} fill="none" stroke="var(--color-good)" strokeWidth="16" strokeLinecap="round" initial={{ pathLength: 0, pathSpacing: 1 }} animate={{ pathLength: 0.72, pathSpacing: 1 }} transition={{ delay: 0.2, duration: 1.2, ease: 'easeOut' }} />
        </svg>
        <motion.span {...pop(3)} className="num absolute inset-x-0 bottom-0 text-center text-display text-good">
          72
        </motion.span>
      </div>
      <div className="flex gap-1 rounded-full bg-track p-1 text-caption font-bold">
        {['Avui', 'Demà', 'Setmana'].map((t, i) => (
          <motion.span key={t} {...pop(4 + i)} className={`rounded-full px-3.5 py-1.5 ${i === 0 ? 'bg-surface text-primary shadow-soft' : 'text-muted'}`}>
            {t}
          </motion.span>
        ))}
      </div>
    </div>
  )
}

export function ChartScene() {
  const loop = useLoop()
  return (
    <Curve>
      {/* El dit toca una hora i la línia el segueix. */}
      <motion.div className="absolute -top-2 bottom-0 w-0" initial={{ left: 60 }} animate={{ left: [60, 180, 180, 60] }} transition={loop({ duration: 4.5, times: [0, 0.4, 0.7, 1], delay: 1.2 })}>
        <span className="absolute inset-y-0 -left-px w-[2.5px] bg-ink" />
        <span className="absolute -left-4 top-14 size-8 rounded-full border-4 border-ink/70 bg-surface/60" />
      </motion.div>
      <motion.span {...pop(8)} className="absolute -left-3 -top-8 grid size-10 place-items-center rounded-full bg-surface text-ink shadow-ball">
        <ZoomOut size={20} strokeWidth={2.6} />
      </motion.span>
    </Curve>
  )
}

export function LayersScene() {
  const loop = useLoop()
  const icons = [
    { icon: factorByKey.heat.icon, x: 58, y: -4, c: 'bg-danger-soft text-danger' },
    { icon: factorByKey.sleep.icon, x: 132, y: 52, c: 'bg-good-soft text-good' },
    { icon: factorByKey.stress.icon, x: 196, y: 24, c: 'bg-warn-soft text-warn' },
  ]
  const chips = [
    { icon: TrendingUp, label: 'Previsió' },
    { icon: PencilLine, label: 'Registres' },
    { icon: Shapes, label: 'Factors' },
    { icon: CloudSun, label: 'Clima' },
  ]
  return (
    <div className="flex flex-col items-center gap-4">
      <Curve band={false}>
        {icons.map((f, i) => (
          <motion.span key={i} {...pop(5 + i)} className="absolute" style={{ left: f.x, top: f.y }}>
            <Bubble icon={f.icon} className={f.c} />
          </motion.span>
        ))}
      </Curve>
      <div className="grid w-[260px] grid-cols-4 gap-1.5">
        {chips.map((c, i) => (
          <motion.span key={c.label} className="flex flex-col items-center gap-0.5 rounded-inner bg-primary-soft py-1.5 text-primary" animate={{ opacity: [1, 0.35, 1] }} transition={loop({ duration: 1.2, delay: 1.6 + i * 1.2, repeatDelay: 3.6 })}>
            <c.icon size={18} strokeWidth={2.3} />
            <span className="text-[0.6875rem] font-bold leading-none">{c.label}</span>
          </motion.span>
        ))}
      </div>
    </div>
  )
}

export function AffectsScene() {
  const rows = [
    { icon: factorByKey.sleep.icon, good: true, w: 92, v: '+0,9' },
    { icon: factorByKey.heat.icon, good: false, w: 108, v: '−1,2' },
    { icon: factorByKey.activity.icon, good: true, w: 56, v: '+0,4' },
    { icon: factorByKey.stress.icon, good: false, w: 64, v: '−0,6' },
  ]
  return (
    <div className="flex w-[280px] flex-col gap-2.5">
      {rows.map((r, i) => {
        const bar = (
          <motion.span initial={{ width: 0 }} animate={{ width: r.w }} transition={{ delay: 0.3 + i * 0.18, type: 'spring', stiffness: 130, damping: 18 }} className={`flex h-8 items-center rounded-full ${r.good ? 'justify-start bg-good-soft text-good' : 'justify-end bg-danger-soft text-danger'}`}>
            <span className="num px-2.5 text-caption">{r.v}</span>
          </motion.span>
        )
        return (
          <div key={i} className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
            <span className="flex justify-end">{r.good && bar}</span>
            <motion.span {...pop(i)}>
              <Bubble icon={r.icon} className={r.good ? 'bg-good-soft text-good' : 'bg-danger-soft text-danger'} />
            </motion.span>
            <span className="flex">{!r.good && bar}</span>
          </div>
        )
      })}
    </div>
  )
}

export function WeekScene() {
  const days = [
    { d: 'dl', h: 74, past: true },
    { d: 'dt', h: 52, past: true },
    { d: 'dc', h: 70, c: 'bg-good' },
    { d: 'dj', h: 81, c: 'bg-good' },
    { d: 'dv', h: 55, c: 'bg-warn-ring' },
    { d: 'ds', h: 34, c: 'bg-danger' },
    { d: 'dg', h: 66, c: 'bg-good' },
  ]
  return (
    <div className="flex items-end gap-2.5">
      {days.map((d, i) => (
        <div key={d.d} className="flex flex-col items-center gap-1.5">
          <span className="relative flex h-[150px] w-7 items-end justify-center">
            <span className="absolute inset-0 rounded-inner bg-bg" />
            <motion.span
              className={`relative block w-7 rounded-inner ${d.c ?? ''}`}
              style={d.past ? { background: 'repeating-linear-gradient(135deg, var(--color-tick) 0 4px, transparent 4px 8px)' } : undefined}
              initial={{ height: 0 }}
              animate={{ height: `${d.h}%` }}
              transition={{ delay: 0.15 + i * 0.09, type: 'spring', stiffness: 110, damping: 16 }}
            />
            {!d.past && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="absolute w-[3px] rounded bg-ink" style={{ bottom: `${d.h - 12}%`, height: '22%' }} />}
          </span>
          <span className="text-micro font-bold text-muted">{d.d}</span>
        </div>
      ))}
    </div>
  )
}

export function AddScene() {
  const loop = useLoop()
  const items = [
    { icon: CircleCheck, label: 'Com estic', x: -92, y: -58, c: 'bg-primary text-surface' },
    { icon: Zap, label: 'Episodi', x: 0, y: -112, c: 'bg-danger-soft text-danger' },
    { icon: Coins, label: 'Despesa', x: 92, y: -58, c: 'bg-surface text-ink' },
  ]
  return (
    <div className="relative h-[190px] w-[280px]">
      <div className="absolute inset-x-0 bottom-0 flex h-16 items-center justify-between rounded-t-[28px] bg-surface px-8 shadow-nav">
        <Target size={26} className="text-primary" />
        <CalendarCheck size={26} className="text-muted" />
      </div>
      {items.map((it, i) => (
        <motion.span key={it.label} className="absolute bottom-10 left-1/2 -ml-10 flex w-20 flex-col items-center gap-1" initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: it.x, y: it.y, opacity: 1 }} transition={{ delay: 0.6 + i * 0.1, type: 'spring', stiffness: 200, damping: 18 }}>
          <Bubble icon={it.icon} className={it.c} size="size-14" />
          <span className="text-micro font-bold text-ink">{it.label}</span>
        </motion.span>
      ))}
      <motion.span className="absolute bottom-6 left-1/2 -ml-9 grid size-18 place-items-center rounded-full bg-primary text-surface shadow-lift" animate={{ rotate: [0, 0, 45, 45] }} transition={loop({ duration: 2.4, times: [0, 0.15, 0.3, 1] })}>
        <Plus size={34} strokeWidth={2.6} />
      </motion.span>
    </div>
  )
}

export function CheckinScene() {
  return (
    <div className="flex w-[270px] flex-col gap-3">
      <motion.div {...pop(0)} className="flex items-center justify-between rounded-inner bg-surface p-2 shadow-soft">
        <Bubble icon={Minus} className="bg-bg text-ink" />
        <span className="flex items-center gap-2 text-title font-bold">
          <Moon size={22} className="text-primary" />
          <span className="num">7,5 h</span>
        </span>
        <Bubble icon={Plus} className="bg-bg text-ink" />
      </motion.div>
      <div className="grid grid-cols-5 gap-1.5">
        {Array.from({ length: 10 }, (_, i) => (
          <motion.span key={i} {...pop(i * 0.3)} className={`num grid h-8 place-items-center rounded-full text-caption ${i === 3 ? 'bg-primary text-surface' : 'bg-surface text-ink shadow-soft'}`}>
            {i + 1}
          </motion.span>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <motion.span {...pop(5)} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-primary font-bold text-surface">
          <Check size={20} strokeWidth={3} />
          Desa
        </motion.span>
        <motion.span {...pop(7)} className="flex h-11 items-center gap-1.5 rounded-full bg-warn-soft px-4 font-bold text-warn">
          <Flame size={20} />
          <span className="num">7</span>
        </motion.span>
      </div>
    </div>
  )
}

export function EpisodeScene() {
  const loop = useLoop()
  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex gap-3">
        {SYMPTOMS.slice(0, 4).map((s, i) => (
          <motion.span key={s.key} {...pop(i)}>
            <Bubble icon={s.icon} className="bg-danger-soft text-danger" size="size-14" square />
          </motion.span>
        ))}
      </div>
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="flex w-[270px] items-center gap-3 rounded-card bg-danger-soft p-4 text-danger">
        <motion.span animate={{ scale: [1, 1.18, 1] }} transition={loop({ duration: 0.8, repeatDelay: 1.4 })}>
          <TriangleAlert size={30} strokeWidth={2.3} />
        </motion.span>
        <span className="num whitespace-nowrap text-title">+24 h</span>
        <span className="text-caption font-bold leading-tight">Parla amb el teu equip clínic</span>
      </motion.div>
    </div>
  )
}

export function DiaryScene() {
  const tones = ['g', 'g', 'w', 'g', 'b', 'w', 'g', 'g', 'g', 'b', 'w', 'g', 'w', 'g']
  const fill = { g: ['h-full', 'bg-good-soft'], w: ['h-[62%]', 'bg-warn-soft'], b: ['h-[36%]', 'bg-danger-soft'] } as const
  return (
    <div className="grid w-[260px] grid-cols-7 gap-1.5 rounded-card bg-surface p-3 shadow-soft">
      {tones.map((t, i) => {
        const [h, bg] = fill[t as keyof typeof fill]
        return (
          <motion.span key={i} {...pop(i * 0.3)} className={`relative grid aspect-square place-items-center overflow-hidden rounded-full bg-bg ${i === 13 ? 'ring-2 ring-ink' : ''}`}>
            <span className={`absolute inset-x-0 bottom-0 ${h} ${bg}`} />
            <span className="num relative text-micro">{i + 1}</span>
            {i === 4 && <span className="absolute bottom-0.5 size-1.5 rounded-full bg-danger" />}
          </motion.span>
        )
      })}
    </div>
  )
}

export function ReportScene() {
  const loop = useLoop()
  const cards = ['bg-primary text-surface', 'bg-warn-soft text-warn', 'bg-night text-weather']
  return (
    <div className="relative h-[180px] w-[260px]">
      {cards.map((c, i) => (
        <motion.span
          key={c}
          className={`absolute left-1/2 top-2 -ml-16 flex h-40 w-32 flex-col justify-between rounded-card p-3 shadow-lift ${c}`}
          style={{ zIndex: cards.length - i }}
          initial={{ x: 0, rotate: 0 }}
          animate={{ x: (i - 1) * 62, rotate: (i - 1) * 9 }}
          transition={{ delay: 0.3, type: 'spring', stiffness: 160, damping: 16 }}
        >
          <FileText size={24} />
          <span className="flex h-16 items-end gap-1">
            {[0.5, 0.8, 0.35, 0.65, 0.95].map((h, j) => (
              <motion.span key={j} className="flex-1 rounded-sm bg-current opacity-60" initial={{ height: 0 }} animate={{ height: `${h * 100}%` }} transition={{ delay: 0.8 + j * 0.08 }} />
            ))}
          </span>
        </motion.span>
      ))}
      <motion.span className="absolute bottom-0 right-2 z-10" animate={{ y: [0, -6, 0] }} transition={loop({ duration: 1 })}>
        <Bubble icon={Share} className="bg-surface text-primary" />
      </motion.span>
    </div>
  )
}

export function CostsScene() {
  const loop = useLoop()
  return (
    <div className="flex flex-col items-center">
      <div className="relative grid h-[130px] w-40 place-items-end justify-center">
        {[0, 1, 2].map((i) => (
          <motion.span key={i} className="absolute left-1/2 top-0 -ml-4 grid size-8 place-items-center rounded-full bg-warn-soft text-warn shadow-ball" initial={{ y: -10, opacity: 0 }} animate={{ y: [-10, 46], opacity: [0, 1, 0] }} transition={loop({ duration: 1, delay: i * 0.45, repeatDelay: 0.6 })}>
            <Coins size={18} />
          </motion.span>
        ))}
        <span className="grid size-24 place-items-center rounded-full bg-primary-soft text-primary">
          <PiggyBank size={56} strokeWidth={1.8} />
        </span>
      </div>
      {/* Sol·licitud → resolució: el que avances mentre esperes. */}
      <div className="mt-4 flex w-[260px] items-center gap-2">
        <Bubble icon={FileText} />
        <span className="relative h-3 flex-1 overflow-hidden rounded-full bg-track">
          <motion.span className="absolute inset-y-0 left-0 rounded-full bg-warn-ring" initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ delay: 0.6, duration: 1.8, ease: 'easeInOut' }} />
        </span>
        <motion.span {...pop(16)}>
          <Bubble icon={Check} className="bg-good-soft text-good" />
        </motion.span>
      </div>
    </div>
  )
}

export function ShareScene() {
  const loop = useLoop()
  return (
    <div className="flex items-center gap-4">
      <span className="grid h-36 w-20 place-items-center rounded-card border-4 border-ink bg-surface">
        <span className="num text-headline text-good">72</span>
      </span>
      <span className="relative h-11 w-16">
        <motion.span className="absolute left-0 top-0" initial={{ x: 0 }} animate={{ x: [0, 20, 0] }} transition={loop({ duration: 1.8, repeatDelay: 0.3, ease: 'easeInOut' })}>
          <Bubble icon={Link2} className="bg-primary text-surface" />
        </motion.span>
      </span>
      <motion.span {...pop(6)} className="grid h-36 w-20 place-items-center rounded-card border-4 border-muted bg-surface">
        <span className="num text-headline text-good">72</span>
      </motion.span>
    </div>
  )
}

export function SettingsScene() {
  const items = [SlidersHorizontal, Type, Moon, Contrast, Hand, Volume2]
  return (
    <div className="grid grid-cols-3 gap-4">
      {items.map((I, i) => (
        <motion.span key={i} {...pop(i)}>
          <Bubble icon={I} className={i === 0 ? 'bg-ink text-surface' : 'bg-surface text-primary'} size="size-16" />
        </motion.span>
      ))}
    </div>
  )
}

export function PrivacyScene() {
  const loop = useLoop()
  return (
    <div className="relative grid size-48 place-items-center">
      <motion.span className="absolute inset-0 rounded-full bg-primary-soft" animate={{ scale: [0.85, 1, 0.85] }} transition={loop({ duration: 3, repeatDelay: 0, ease: 'easeInOut' })} />
      <span className="relative grid h-36 w-24 place-items-center rounded-card border-4 border-ink bg-surface">
        <motion.span {...pop(3)}>
          <Lock size={38} strokeWidth={2.2} className="text-primary" />
        </motion.span>
      </span>
      <motion.span {...pop(6)} className="absolute bottom-3 right-3">
        <Bubble icon={KeyRound} className="bg-primary text-surface" />
      </motion.span>
    </div>
  )
}
