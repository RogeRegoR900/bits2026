import {
  ArrowLeft,
  Bell,
  CalendarCheck,
  CalendarRange,
  ChartLine,
  CircleCheck,
  CircleHelp,
  Clock,
  Coins,
  FileText,
  Flame,
  Gauge,
  HandCoins,
  Hourglass,
  LayoutGrid,
  List,
  Lock,
  Mic,
  MousePointerClick,
  MoveHorizontal,
  PiggyBank,
  Plus,
  Scale,
  Share,
  Shapes,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
  Trash2,
  TriangleAlert,
  Type,
  X,
  Zap,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useInRouterContext } from 'react-router'
import { usePrefs } from '../../core/prefs/prefs'
import { stopSpeaking } from '../../core/speech/speech'
import { ReadAloudButton } from '../../ui/ReadAloud'
import { useModal } from '../../ui/useModal'
import { TAP, TAP_ROUND } from '../../ui/motion'
import {
  AddScene,
  AffectsScene,
  ChartScene,
  CheckinScene,
  CostsScene,
  DiaryScene,
  EpisodeScene,
  ForecastScene,
  LayersScene,
  PrivacyScene,
  ReportScene,
  SettingsScene,
  ShareScene,
  WeekScene,
} from './scenes'

interface Step {
  /** Nom curt, per a l'índex. */
  name: string
  icon: LucideIcon
  title: string
  scene: () => ReactNode
  /** Com a molt tres idees, cadascuna amb icona. */
  points: [LucideIcon, string][]
}

const STEPS: Step[] = [
  {
    name: 'Pronòstic',
    icon: Gauge,
    title: 'Com estaràs',
    scene: ForecastScene,
    points: [
      [Gauge, 'El número va de 0 a 100: com més alt, millor.'],
      [CircleCheck, 'Verd va bé, groc vigila, vermell costarà.'],
      [CalendarRange, 'A dalt tries: Avui, Demà o Setmana.'],
    ],
  },
  {
    name: 'Gràfic',
    icon: ChartLine,
    title: 'El dia, hora a hora',
    scene: ChartScene,
    points: [
      [MousePointerClick, 'Toca una hora i veuràs com estaràs llavors.'],
      [MoveHorizontal, 'Arrossega per mirar hora a hora, fins a la vora i més enllà.'],
      [ZoomOut, 'Pessiga amb dos dits per veure el dia sencer.'],
    ],
  },
  {
    name: 'Factors',
    icon: Shapes,
    title: 'Què passa a cada moment',
    scene: LayersScene,
    points: [
      [MousePointerClick, 'Toca una icona: per què passa i què pots fer.'],
      [LayoutGrid, 'Els botons de sota mostren o amaguen cada capa.'],
    ],
  },
  {
    name: 'Què m’afecta',
    icon: Scale,
    title: 'Què t’afecta',
    scene: AffectsScene,
    points: [
      [List, 'Al Pronòstic, llisca cap avall.'],
      [CircleCheck, 'A l’esquerra, en verd, el que t’ajuda.'],
      [TriangleAlert, 'A la dreta, en vermell, el que et pesa.'],
    ],
  },
  {
    name: 'Setmana',
    icon: CalendarRange,
    title: 'La setmana d’un cop d’ull',
    scene: WeekScene,
    points: [
      [MousePointerClick, 'Toca un dia per veure’l hora a hora.'],
      [MoveHorizontal, 'Llisca per veure la setmana que ve.'],
    ],
  },
  {
    name: 'Botó +',
    icon: Plus,
    title: 'Tot s’anota des del +',
    scene: AddScene,
    points: [
      [CircleCheck, 'Com estic: el teu dia.'],
      [Zap, 'Episodi: un símptoma que ha aparegut.'],
      [Coins, 'Despesa: el que has pagat.'],
    ],
  },
  {
    name: 'Com estic',
    icon: CircleCheck,
    title: 'El teu dia en 30 segons',
    scene: CheckinScene,
    points: [
      [Clock, 'Son, fatiga, estat i activitat. Si ja quadra, només «Desa».'],
      [Flame, 'Cada dia anotat allarga la ratxa: 3, 7, 30 dies.'],
      [ChartLine, 'Com més anotes, millor et coneix la previsió.'],
    ],
  },
  {
    name: 'Episodis',
    icon: Zap,
    title: 'Si apareix un símptoma',
    scene: EpisodeScene,
    points: [
      [Zap, 'Tria els símptomes, com de forts són i quan han començat.'],
      [MousePointerClick, 'Toca’l al gràfic per canviar-lo o esborrar-lo.'],
      [TriangleAlert, 'Més de 24 h pot ser un brot: l’app t’avisarà.'],
    ],
  },
  {
    name: 'Diari',
    icon: CalendarCheck,
    title: 'El que has viscut',
    scene: DiaryScene,
    points: [
      [CalendarCheck, 'Cada cercle és un dia: com més ple, millor va anar.'],
      [MousePointerClick, 'Toca un dia: registres, episodis i despeses.'],
    ],
  },
  {
    name: 'Informe',
    icon: Stethoscope,
    title: 'Per portar al metge',
    scene: ReportScene,
    points: [
      [Stethoscope, 'És al Diari: «Informe per al metge».'],
      [Share, 'Targetes visuals que pots compartir.'],
      [FileText, 'O un PDF de les dates que triïs.'],
    ],
  },
  {
    name: 'Costos',
    icon: PiggyBank,
    title: 'El que et costa',
    scene: CostsScene,
    points: [
      [PiggyBank, 'A Diari, pestanya Costos: despeses i ajuts.'],
      [Hourglass, 'Veus quant has avançat mentre esperes un ajut.'],
      [HandCoins, 'Una guia t’ensenya quins ajuts pots demanar.'],
    ],
  },
  {
    name: 'Compartir',
    icon: Share,
    title: 'Que t’entenguin',
    scene: ShareScene,
    points: [
      [Share, 'Al Pronòstic, botó de dalt a la dreta.'],
      [Shapes, 'Envia només l’estat, o també les causes.'],
      [Clock, 'Tu tries fins quan, i el pots aturar.'],
    ],
  },
  {
    name: 'Ajustos',
    icon: SlidersHorizontal,
    title: 'Fes-la teva',
    scene: SettingsScene,
    points: [
      [Type, 'Text gran, mode fosc, contrast i botons grans.'],
      [Mic, 'Si vols, et llegeix la pantalla o li parles.'],
      [Bell, 'Avisos: arriben amb l’app oberta o en segon pla.'],
    ],
  },
  {
    name: 'Privadesa',
    icon: ShieldCheck,
    title: 'Les dades són teves',
    scene: PrivacyScene,
    points: [
      [Lock, 'Es queden al teu mòbil, xifrades. Pots posar un PIN.'],
      [Trash2, 'A Ajustos les exportes o les esborres.'],
      [Stethoscope, 'No substitueix el metge.'],
    ],
  },
]

const roundBtn = 'grid size-12 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft'

/** Els dibuixos s'encongeixen si no hi caben (text gran, botons grans o mòbil estret). */
function FitWidth({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = box.current
    const stage = el?.parentElement
    if (!el || !stage) return
    const fit = () => (el.style.scale = String(Math.min(1, (stage.clientWidth - 24) / el.offsetWidth)))
    const ro = new ResizeObserver(fit)
    ro.observe(stage)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // La columna de la graella pot ser més ampla que el dibuix: es centra des del mig.
  return (
    <div ref={box} className="w-max justify-self-center">
      {children}
    </div>
  )
}

/** Tutorial a pantalla completa: una idea per pantalla, amb índex per tornar a qualsevol part. */
export function Tutorial({ onClose }: { onClose: () => void }) {
  const { reduceMotion } = usePrefs()
  // Després de la Benvinguda encara no hi ha rutes, i el botó de llegir en veu alta les necessita.
  const routed = useInRouterContext()
  const [at, setAt] = useState(0)
  const [dir, setDir] = useState(1)
  const [index, setIndex] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useModal(true, wrap, next, onClose)

  const go = (i: number) => {
    if (i < 0) return
    if (i >= STEPS.length) return onClose()
    setDir(i > at ? 1 : -1)
    setAt(i)
    setIndex(false)
  }

  useEffect(() => {
    scroller.current?.scrollTo(0, 0)
    stopSpeaking()
  }, [at, index])
  useEffect(() => () => stopSpeaking(), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(at + 1)
      if (e.key === 'ArrowLeft') go(at - 1)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const step = STEPS[at]
  const Scene = step.scene
  const last = at === STEPS.length - 1

  return createPortal(
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <div ref={wrap} className="fixed inset-0 z-[60] bg-bg">
        <motion.div role="dialog" aria-modal="true" aria-label="Tutorial" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="mx-auto flex h-dvh max-w-md flex-col pt-[calc(env(safe-area-inset-top)+12px)]">
          <div className="flex shrink-0 items-center gap-3 px-5">
            <button onClick={() => setIndex((v) => !v)} aria-label="Índex del tutorial" aria-expanded={index} className={`${roundBtn} ${index ? '!bg-ink !text-surface' : ''}`}>
              <List size={22} strokeWidth={2.4} aria-hidden="true" />
            </button>
            <div className="flex min-w-0 flex-1 gap-1" role="img" aria-label={`Pas ${at + 1} de ${STEPS.length}`}>
              {STEPS.map((s, i) => (
                <span key={s.name} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= at ? 'bg-primary' : 'bg-track'}`} />
              ))}
            </div>
            {routed && <ReadAloudButton flat />}
            <button onClick={onClose} aria-label="Tanca el tutorial" className={roundBtn}>
              <X size={22} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>

          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-4">
            {index ? (
              <>
                <h1 className="mt-4 text-center text-headline">Què vols veure?</h1>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {STEPS.map((s, i) => (
                    <motion.button key={s.name} whileTap={TAP} onClick={() => go(i)} aria-current={i === at ? 'step' : undefined} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }} className={`flex min-h-24 min-w-0 flex-col items-center justify-center gap-1.5 rounded-card p-2 text-center shadow-soft ${i === at ? 'bg-primary-soft' : 'bg-surface'}`}>
                      <s.icon size={28} strokeWidth={2.2} className="text-primary" aria-hidden="true" />
                      <span className="max-w-full text-caption font-bold [overflow-wrap:anywhere]">{s.name}</span>
                    </motion.button>
                  ))}
                </div>
              </>
            ) : (
              <AnimatePresence mode="wait" custom={dir} initial={false}>
                <motion.section
                  key={at}
                  custom={dir}
                  variants={{ enter: (d: number) => ({ x: 48 * d, opacity: 0 }), center: { x: 0, opacity: 1 }, exit: (d: number) => ({ x: -48 * d, opacity: 0 }) }}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  drag="x"
                  dragSnapToOrigin
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.2}
                  onDragEnd={(_, i) => {
                    // L'últim pas no es tanca lliscant: cal el botó.
                    if ((i.offset.x < -60 || i.velocity.x < -400) && !last) go(at + 1)
                    else if (i.offset.x > 60 || i.velocity.x > 400) go(at - 1)
                  }}
                  className="flex min-h-full touch-pan-y flex-col"
                  aria-live="polite"
                >
                  <div aria-hidden="true" className="mt-4 grid min-h-60 flex-1 grid-cols-[100%] place-items-center overflow-hidden rounded-card bg-surface/60 py-6">
                    <FitWidth>
                      <Scene />
                    </FitWidth>
                  </div>
                  <h1 className="mt-5 text-center text-headline leading-tight">{step.title}</h1>
                  <ul className="mt-4 space-y-3">
                    {step.points.map(([Icon, text], i) => (
                      <motion.li key={text} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.12 }} className="flex items-center gap-3">
                        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                          <Icon size={22} strokeWidth={2.3} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 text-body leading-snug">{text}</span>
                      </motion.li>
                    ))}
                  </ul>
                </motion.section>
              </AnimatePresence>
            )}
          </div>

          <div className="flex shrink-0 gap-3 px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-2">
            {at > 0 && !index && (
              <motion.button whileTap={TAP_ROUND} onClick={() => go(at - 1)} aria-label="Enrere" className="grid size-14 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft">
                <ArrowLeft size={22} strokeWidth={2.4} aria-hidden="true" />
              </motion.button>
            )}
            <motion.button ref={next} whileTap={TAP} onClick={() => (index ? setIndex(false) : go(at + 1))} className="flex min-h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-6 text-title font-bold text-surface shadow-soft">
              {index ? 'Continua' : last ? (routed ? 'Fet' : 'Comença a fer-la servir') : 'Següent'}
            </motion.button>
          </div>
        </motion.div>
      </div>
    </MotionConfig>,
    document.body,
  )
}

/** Després de la Benvinguda: la persona decideix si el vol veure ara. */
export function TutorialOffer({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  const { name, reduceMotion } = usePrefs()
  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-[calc(env(safe-area-inset-top)+16px)]">
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 16 }} className="grid size-36 place-items-center rounded-full bg-primary-soft text-primary">
            <CircleHelp size={72} strokeWidth={1.8} aria-hidden="true" />
          </motion.span>
          <h1 className="mt-6 text-headline leading-tight [overflow-wrap:anywhere]">{name.trim() ? `${name.trim()}, vols veure com funciona?` : 'Vols veure com funciona?'}</h1>
          <p className="mt-3 flex items-center gap-2 text-body text-muted">
            <SlidersHorizontal size={22} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />
            Sempre el trobaràs a Ajustos.
          </p>
        </div>
        <div className="mt-6 space-y-2">
          <motion.button whileTap={TAP} onClick={onYes} className="flex min-h-14 w-full items-center justify-center rounded-full bg-primary px-6 text-title font-bold text-surface shadow-soft">
            Sí, ensenya-m’ho
          </motion.button>
          <button onClick={onNo} className="flex min-h-14 w-full items-center justify-center rounded-full text-body font-bold text-primary">
            Ara no
          </button>
        </div>
      </main>
    </MotionConfig>
  )
}
