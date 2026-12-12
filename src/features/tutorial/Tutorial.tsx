import {
  ArrowLeft,
  CalendarCheck,
  CalendarRange,
  ChartLine,
  Check,
  CircleCheck,
  CircleHelp,
  Gauge,
  LayoutGrid,
  Maximize2,
  PartyPopper,
  PiggyBank,
  Scale,
  Share,
  Shapes,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  Stethoscope,
  Type,
  Volume2,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { useEffect, useRef, useState, type ComponentType } from 'react'
import { createPortal } from 'react-dom'
import { usePrefs } from '../../core/prefs/prefs'
import { hasVoices, speak, stopSpeaking } from '../../core/speech/speech'
import { POP, TAP, TAP_ROUND } from '../../ui/motion'
import { useModal } from '../../ui/useModal'
import {
  AffectsPractice,
  CheckinPractice,
  CostsPractice,
  DiaryPractice,
  EpisodePractice,
  FullScreenPractice,
  IconsPractice,
  LayersPractice,
  PrivacyPractice,
  ReportPractice,
  ScorePractice,
  ScrubPractice,
  SettingsPractice,
  SharePractice,
  TextSizePractice,
  WeekPractice,
  type PracticeProps,
} from './practice'

interface Lesson {
  /** Nom curt, per a la graella. */
  name: string
  icon: LucideIcon
  title: string
  /** Què cal fer: una sola cosa. */
  task: string
  /** Què s'ha après, quan ja s'ha fet. */
  learned: string
  Practice: ComponentType<PracticeProps>
}

/** El que cal saber per fer servir l'app, en ordre. */
const BASICS: Lesson[] = [
  { name: 'Lletra', icon: Type, title: 'Ho llegeixes bé?', task: 'Toca la mida que et vagi millor.', learned: 'La pots canviar quan vulguis a Ajustos.', Practice: TextSizePractice },
  { name: 'El número', icon: Gauge, title: 'Com estaràs', task: 'Toca els tres colors.', learned: 'A dalt de tot veuràs el teu número, de 0 a 100. Com més alt, millor.', Practice: ScorePractice },
  { name: 'El gràfic', icon: ChartLine, title: 'El dia, hora a hora', task: 'Posa el dit al gràfic i mou-lo de costat.', learned: 'Així saps quines hores aniran millor.', Practice: ScrubPractice },
  { name: 'Icones', icon: Shapes, title: 'Per què estàs així', task: 'Toca una icona del gràfic.', learned: 'Cada icona diu per què i què pots fer. «+2» vol dir que n’hi ha més a sota.', Practice: IconsPractice },
  { name: 'Com estic', icon: CircleCheck, title: 'Digues com estàs', task: 'Toca el botó + verd.', learned: 'Només són uns segons. És una prova: no s’ha desat res.', Practice: CheckinPractice },
  { name: 'Episodi', icon: Zap, title: 'Si apareix un símptoma', task: 'Toca el símptoma que vulguis provar.', learned: 'Es fa des del botó +, a «Episodi».', Practice: EpisodePractice },
  { name: 'Diari', icon: CalendarCheck, title: 'El que has viscut', task: 'Toca un dia.', learned: 'És la pestanya «Diari», a baix a la dreta. Com més ple el cercle, millor va anar.', Practice: DiaryPractice },
]

/** La resta: qui vulgui les prova, en qualsevol ordre. */
const EXTRAS: Lesson[] = [
  { name: 'Setmana', icon: CalendarRange, title: 'La setmana', task: 'Toca el dia més difícil.', learned: 'A dalt tries «Setmana». En tocar un dia, el veus hora a hora.', Practice: WeekPractice },
  { name: 'Què m’afecta', icon: Scale, title: 'Què t’afecta', task: 'Toca el que més et pesa.', learned: 'Ho tens al Pronòstic, més avall. Verd t’ajuda, vermell et pesa.', Practice: AffectsPractice },
  { name: 'Capes', icon: LayoutGrid, title: 'Tria què veus', task: 'Apaga «Clima».', learned: 'Els botons de sota del gràfic mostren o amaguen cada cosa.', Practice: LayersPractice },
  { name: 'Gràfic gran', icon: Maximize2, title: 'El dia sencer', task: 'Toca la icona de les dues fletxes.', learned: 'Amb dos dits també pots ampliar el gràfic.', Practice: FullScreenPractice },
  { name: 'Costos', icon: PiggyBank, title: 'El que et costa', task: 'Has demanat un ajut. Toca «Passa un mes».', learned: 'És al Diari, pestanya «Costos», amb una guia d’ajuts.', Practice: CostsPractice },
  { name: 'Informe', icon: Stethoscope, title: 'Per portar al metge', task: 'Toca la targeta per passar-les.', learned: 'És al Diari: «Informe per al metge». El pots desar en PDF.', Practice: ReportPractice },
  { name: 'Compartir', icon: Share, title: 'Que t’entenguin', task: 'Tria què vols que vegin.', learned: 'El botó és al Pronòstic, a dalt a la dreta.', Practice: SharePractice },
  { name: 'Ajustos', icon: SlidersHorizontal, title: 'Fes-la teva', task: 'Prova un interruptor. Canvia l’app de debò.', learned: 'El botó d’Ajustos és a dalt a l’esquerra.', Practice: SettingsPractice },
  { name: 'Privadesa', icon: ShieldCheck, title: 'Les dades són teves', task: 'Toca quatre números qualssevol.', learned: 'Les dades es queden al teu mòbil. A Ajustos pots posar un PIN, exportar-les o esborrar-les.', Practice: PrivacyPractice },
]

const LESSONS = [...BASICS, ...EXTRAS]
const roundBtn = 'grid size-12 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft'

/** Llegeix en veu alta el pas, amb la veu del dispositiu. Surt encara que la veu no estigui activada a Ajustos. */
function Listen({ text }: { text: string }) {
  const [voice, setVoice] = useState(false)
  const [on, setOn] = useState(false)
  useEffect(() => {
    hasVoices().then(setVoice)
    return () => stopSpeaking()
  }, [])
  if (!voice) return null
  return (
    <button
      type="button"
      onClick={async () => {
        if (on) return (stopSpeaking(), setOn(false))
        setOn(true)
        await speak(text)
        setOn(false)
      }}
      aria-pressed={on}
      className="mx-auto flex min-h-12 items-center gap-2 rounded-full bg-primary-soft px-5 text-caption font-bold text-primary"
    >
      {on ? <Square size={18} fill="currentColor" aria-hidden="true" /> : <Volume2 size={22} strokeWidth={2.4} aria-hidden="true" />}
      {on ? 'Atura' : 'Escolta-ho'}
    </button>
  )
}

/** Un exercici: títol, què cal fer, la peça per tocar i, quan es fa, què vol dir. */
function LessonView({ lesson, solved, onSolved }: { lesson: Lesson; solved: boolean; onSolved: () => void }) {
  const [task, setTask] = useState(lesson.task)
  const learned = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Amb text gran pot quedar sota la vora: es porta a la vista.
    if (solved) setTimeout(() => learned.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 250)
  }, [solved])
  return (
    <>
      <h1 className="mt-4 text-center text-headline leading-tight">{lesson.title}</h1>
      <p role="status" className="mt-2 text-center text-title leading-snug">
        {task}
      </p>
      <div className="mt-3">
        <Listen text={`${lesson.title}. ${task} ${solved ? lesson.learned : ''}`} />
      </div>
      <div className="mt-4">
        <lesson.Practice done={onSolved} say={setTask} />
      </div>
      <div ref={learned} aria-live="polite">
        {solved && (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={POP} className="mt-4 flex items-center gap-3 rounded-card bg-primary-soft p-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-surface">
              <Check size={28} strokeWidth={3} aria-hidden="true" />
            </span>
            <span className="min-w-0 text-body leading-snug">
              <b className="block">Molt bé!</b>
              {lesson.learned}
            </span>
          </motion.div>
        )}
      </div>
    </>
  )
}

function LessonGrid({ lessons, seen, onPick }: { lessons: Lesson[]; seen: Set<string>; onPick: (l: Lesson) => void }) {
  return (
    <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-2">
      {lessons.map((l) => (
        <motion.button key={l.name} type="button" whileTap={TAP} onClick={() => onPick(l)} className="relative flex min-h-24 min-w-0 flex-col items-center justify-center gap-1.5 rounded-card bg-surface p-2 text-center shadow-soft">
          {seen.has(l.name) && <CircleCheck size={20} strokeWidth={2.6} className="absolute right-2 top-2 text-good" aria-label="Fet" />}
          <l.icon size={28} strokeWidth={2.2} className="text-primary" aria-hidden="true" />
          <span className="max-w-full text-caption font-bold [overflow-wrap:anywhere]">{l.name}</span>
        </motion.button>
      ))}
    </div>
  )
}

/**
 * Tutorial a pantalla completa, per aprendre fent: primer el bàsic, un exercici per pantalla, i després
 * una graella amb la resta. Mai obliga: sempre es pot saltar el pas o tancar.
 */
export function Tutorial({ onClose }: { onClose: () => void }) {
  const { reduceMotion } = usePrefs()
  /** Un pas del bàsic (0…), un extra pel seu nom, o la graella de tot. */
  const [at, setAt] = useState<number | string | 'menu'>(0)
  const [seen, setSeen] = useState<Set<string>>(() => new Set())
  const [solved, setSolved] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useModal(true, wrap, next, onClose)

  const basic = typeof at === 'number'
  const lesson = basic ? BASICS[at] : LESSONS.find((l) => l.name === at)
  const go = (to: number | string) => {
    stopSpeaking()
    setSolved(false)
    setAt(typeof to === 'number' && to >= BASICS.length ? 'menu' : to)
  }
  useEffect(() => {
    scroller.current?.scrollTo(0, 0)
  }, [at])

  const solve = () => {
    setSolved(true)
    if (lesson) setSeen((s) => (s.has(lesson.name) ? s : new Set(s).add(lesson.name)))
  }

  const main = basic ? (solved ? 'Següent' : 'Salta') : lesson ? 'Fet' : 'Comença a fer-la servir'
  const quiet = !!lesson && !solved

  return createPortal(
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <div ref={wrap} className="fixed inset-0 z-[60] bg-bg">
        <motion.div role="dialog" aria-modal="true" aria-label="Tutorial" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="mx-auto flex h-dvh max-w-md flex-col pt-[calc(env(safe-area-inset-top)+12px)]">
          <div className="flex shrink-0 items-center gap-3 px-5">
            <button type="button" onClick={() => go('menu')} disabled={at === 'menu'} aria-label="Veure tots els apartats" className={`${roundBtn} disabled:invisible`}>
              <LayoutGrid size={22} strokeWidth={2.4} aria-hidden="true" />
            </button>
            <div className="min-w-0 flex-1">
              {basic && (
                <>
                  <p className="num mb-1 text-center text-caption font-bold text-muted">
                    Pas {at + 1} de {BASICS.length}
                  </p>
                  <div className="flex gap-1" aria-hidden="true">
                    {BASICS.map((l, i) => (
                      <span key={l.name} className={`h-2 flex-1 rounded-full transition-colors ${i < at || (i === at && solved) ? 'bg-primary' : i === at ? 'bg-muted' : 'bg-track'}`} />
                    ))}
                  </div>
                </>
              )}
            </div>
            <button type="button" onClick={onClose} aria-label="Tanca el tutorial" className={roundBtn}>
              <X size={22} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>

          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-4">
            <AnimatePresence mode="wait" initial={false}>
              <motion.section key={at} initial={{ x: 32, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -32, opacity: 0 }} transition={{ duration: 0.18 }}>
                {lesson ? (
                  <LessonView lesson={lesson} solved={solved} onSolved={solve} />
                ) : (
                  <>
                    <div className="mt-4 flex flex-col items-center text-center">
                      <motion.span initial={{ scale: 0.5, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={POP} className="grid size-20 place-items-center rounded-full bg-primary-soft text-primary">
                        <PartyPopper size={40} strokeWidth={2} aria-hidden="true" />
                      </motion.span>
                      <h1 className="mt-3 text-headline leading-tight">Què més vols provar?</h1>
                      <p className="mt-1 text-body text-muted">Toca el que vulguis, o comença ja.</p>
                    </div>
                    <LessonGrid lessons={EXTRAS} seen={seen} onPick={(l) => go(l.name)} />
                    <h2 className="mt-5 text-title font-bold">El bàsic, un altre cop</h2>
                    <LessonGrid lessons={BASICS} seen={seen} onPick={(l) => go(BASICS.indexOf(l))} />
                  </>
                )}
              </motion.section>
            </AnimatePresence>
          </div>

          <div className="flex shrink-0 gap-3 px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-2">
            {basic && at > 0 && (
              <motion.button type="button" whileTap={TAP_ROUND} onClick={() => go(at - 1)} aria-label="Enrere" className="grid size-14 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft">
                <ArrowLeft size={22} strokeWidth={2.4} aria-hidden="true" />
              </motion.button>
            )}
            <motion.button
              ref={next}
              type="button"
              whileTap={TAP}
              onClick={() => (basic ? go(at + 1) : lesson ? go('menu') : onClose())}
              className={`flex min-h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-full border-2 border-primary px-6 text-title font-bold shadow-soft ${quiet ? 'bg-surface text-primary' : 'bg-primary text-surface'}`}
            >
              {main}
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
          <h1 className="mt-6 text-headline leading-tight [overflow-wrap:anywhere]">{name.trim() ? `${name.trim()}, vols aprendre com funciona?` : 'Vols aprendre com funciona?'}</h1>
          <p className="mt-3 text-body text-muted">Ho provaràs amb el dit. Són 2 minuts.</p>
          <p className="mt-2 flex items-center gap-2 text-body text-muted">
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
