import {
  ArrowLeft,
  Bell,
  Briefcase,
  CalendarCheck,
  CalendarRange,
  ChartLine,
  Check,
  ChevronDown,
  CircleCheck,
  CircleHelp,
  Clock,
  CloudSun,
  Coins,
  Contrast,
  Download,
  FileText,
  Flame,
  FlaskConical,
  Gauge,
  HandCoins,
  History,
  Hourglass,
  LayoutGrid,
  Link2,
  Lock,
  Maximize2,
  Moon,
  MousePointerClick,
  MoveHorizontal,
  PartyPopper,
  PencilLine,
  PiggyBank,
  QrCode,
  Repeat,
  Scale,
  Shapes,
  Share,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  Stethoscope,
  Thermometer,
  Trash2,
  TrendingUp,
  TriangleAlert,
  Trophy,
  Type,
  Users,
  Volume2,
  Watch,
  X,
  Zap,
  ZoomIn,
  Sunrise,
  Target,
  Map as MapIcon,
  Plus,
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
  NoticePractice,
  ExpensePractice,
  DayCardPractice,
  EpisodePractice,
  FullScreenPractice,
  IconsPractice,
  MapPractice,
  RoutinePractice,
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
import { MiniMap, type Spot } from './map'

interface Lesson {
  /** Nom curt, per a la graella. */
  name: string
  icon: LucideIcon
  title: string
  /** On és a l'app (dibuix i camí) i quan es fa servir: el primer dia és el que no se sap. */
  spot?: Spot
  path?: string
  when?: string
  /** Què cal fer: una sola cosa. */
  task: string
  /** Què s'ha après, quan ja s'ha fet. */
  learned: string
  /** El detall de la funció: per a què serveix i com es fa servir, una idea per línia. */
  more: [LucideIcon, string][]
  Practice: ComponentType<PracticeProps>
}

/** El que cal saber per fer servir l'app, en ordre. */
const BASICS: Lesson[] = [
  { name: 'El mapa', icon: MapIcon, title: 'On és cada cosa', task: 'Toca els cinc botons, un per un.', learned: 'Aquests cinc botons són tota l’app.', more: [[Target, 'Les prediccions són al Pronòstic.'], [CalendarCheck, 'El que ja ha passat i els resultats són al Diari.'], [Plus, 'Tot el que vulguis apuntar es fa amb el +.']], Practice: MapPractice },
  { name: 'Lletra', icon: Type, title: 'Ho llegeixes bé?', spot: 'settings', path: 'Ajustos (a dalt a l’esquerra) → Pantalla', when: 'Si et costa llegir.', task: 'Toca la mida que et vagi millor.', learned: 'La pots canviar quan vulguis a Ajustos.', more: [[SlidersHorizontal, 'A Ajustos → Pantalla també pots triar la lletra: n’hi ha per a poca visió i per a dislèxia.'], [Contrast, 'Allà mateix hi ha el mode fosc, el contrast alt, els botons grans i menys animacions.'], [Volume2, 'Si actives la veu, l’app et llegeix la pantalla i li pots respondre parlant.']], Practice: TextSizePractice },
  { name: 'El número', icon: Gauge, title: 'Com estaràs', spot: 'number', path: 'Pronòstic, a dalt de tot', when: 'Cada matí, en obrir l’app.', task: 'Toca els tres colors.', learned: 'A dalt de tot veuràs el teu número, de 0 a 100. Com més alt, millor.', more: [[Gauge, 'És com està previst que et trobis: 65 o més és verd, de 40 a 64 groc, menys de 40 vermell.'], [CalendarRange, 'A dalt tries «Avui», «Demà» o «Setmana», i el número canvia.'], [ChartLine, 'Surt del temps, del son, de l’estrès, de l’activitat i del que has anotat. Com més anotes, millor et coneix.'], [Stethoscope, 'És una previsió de dies difícils, no un diagnòstic.']], Practice: ScorePractice },
  { name: 'El gràfic', icon: ChartLine, title: 'El dia, hora a hora', spot: 'chart', path: 'Pronòstic, al mig', when: 'Per triar a quina hora fer les coses.', task: 'Posa el dit al gràfic i mou-lo de costat.', learned: 'Així saps quines hores aniran millor.', more: [[ChartLine, 'La línia de punts és com has estat. La franja que ve és la previsió: com més ampla, menys segura.'], [MousePointerClick, 'En triar una hora, el número de dalt és el d’aquella hora. Toca la × per tornar a ara.'], [MoveHorizontal, 'Arrossega les hores de sota per anar abans o després.'], [ZoomIn, 'Amb dos dits l’amplies o el redueixes.']], Practice: ScrubPractice },
  { name: 'Icones', icon: Shapes, title: 'Per què estàs així', spot: 'chart', path: 'Pronòstic, dins del gràfic', when: 'Quan vulguis saber per què puja o baixa.', task: 'Toca una icona del gràfic.', learned: 'Cada icona diu per què i què pots fer. «+2» vol dir que n’hi ha més a sota.', more: [[Shapes, 'Rodones: el que t’afecta, com el son o el temps. Les blaves són del clima.'], [Zap, 'Quadrades: el que tu has anotat, com un episodi o «Com estic».'], [TriangleAlert, 'El triangle groc marca les hores en què pot venir un episodi.'], [Sparkles, 'Les estrelles marquen el millor moment del dia.']], Practice: IconsPractice },
  { name: 'La targeta', icon: Sparkles, title: 'El resum del dia', spot: 'card', path: 'Pronòstic, sota el gràfic', when: 'Cada matí, i si veus groc o vermell.', task: 'Toca la targeta per obrir-la.', learned: 'És el primer que has de mirar cada dia.', more: [[ChevronDown, 'Sota el gràfic. Tancada, diu com estàs i què fer. Oberta, explica per què.'], [TriangleAlert, 'Si hi ha risc, diu a quines hores i amb quin percentatge.'], [Sparkles, 'Al millor moment, posa-hi el que et costa més.']], Practice: DayCardPractice },
  { name: 'Com estic', icon: CircleCheck, title: 'Digues com estàs', spot: 'plus', path: 'Botó + → Com estic', when: 'Cada dia, i sempre que canviï com et trobes.', task: 'Toca el botó + verd.', learned: 'Només són uns segons. És una prova: no s’ha desat res.', more: [[CircleCheck, 'Anotes son, fatiga, estat (calma, normal o estrès) i minuts d’activitat.'], [Clock, 'Els valors ja venen posats: si quadren, només toca «Desa».'], [Gauge, 'En desar, la previsió del dia es corregeix amb el que has dit.'], [Bell, 'Si fa més de 2 hores que no ho dius, el Pronòstic t’ho pregunta. Ho pots ometre.']], Practice: CheckinPractice },
  { name: 'Episodi', icon: Zap, title: 'Si apareix un símptoma', spot: 'plus', path: 'Botó + → Episodi', when: 'Quan notis un símptoma, al moment.', task: 'Toca el símptoma que vulguis provar.', learned: 'Es fa des del botó +, a «Episodi».', more: [[Zap, 'Pots triar diversos símptomes alhora, quan han començat i escriure una nota.'], [Check, 'Quan s’acabi, obre’l i toca «Ja ha passat»: l’app sap quant ha durat.'], [Thermometer, 'Allà també anotes febre o infecció, que poden empitjorar els símptomes.'], [TriangleAlert, 'Si creus que tens un brot, anota’l i parla amb el teu equip clínic.']], Practice: EpisodePractice },
  { name: 'Diari', icon: CalendarCheck, title: 'El que has viscut', spot: 'diary', path: 'Diari, a baix a la dreta', when: 'Per recordar com han anat els dies.', task: 'Toca un dia.', learned: 'És la pestanya «Diari», a baix a la dreta. Com més ple el cercle, millor va anar.', more: [[CalendarCheck, 'En obrir un dia veus son, fatiga, estrès, activitat, temperatura i despeses, hora per hora.'], [PencilLine, 'Si un dia te’l vas deixar, toca «Anota aquest dia».'], [Flame, 'A dalt veus els dies seguits i el que has gastat aquest mes.'], [Zap, 'El punt vermell vol dir que aquell dia hi va haver un episodi.']], Practice: DiaryPractice },
  { name: 'Cada dia', icon: Sunrise, title: 'Què has de fer i quan', task: 'Toca cada moment.', learned: 'Amb això n’hi ha prou. La resta, quan et faci falta.', more: [[Clock, 'Són pocs segons cada vegada.'], [ChartLine, 'Els primers dies la previsió és general; com més apuntes, més s’ajusta a tu.'], [CircleHelp, 'Si et perds, torna aquí: Ajustos → App → Tutorial.']], Practice: RoutinePractice },
]

/** La resta: qui vulgui les prova, en qualsevol ordre. */
const EXTRAS: Lesson[] = [
  { name: 'Setmana', icon: CalendarRange, title: 'La setmana', spot: 'tabs', path: 'Pronòstic → Setmana, a dalt', when: 'Per planificar els pròxims dies.', task: 'Toca el dia més difícil.', learned: 'A dalt tries «Setmana». En tocar un dia, el veus hora a hora.', more: [[CalendarRange, 'La barra és el que s’espera; la ratlla fina, fins on pot pujar o baixar.'], [History, 'Els dies ratllats ja han passat: en tocar-los s’obre el Diari.'], [Shapes, 'La icona de sobre cada barra és el que més pesa aquell dia.'], [Trophy, 'A sota hi ha el resum: dies anotats, son, fatiga, episodis i despesa.']], Practice: WeekPractice },
  { name: 'Què m’afecta', icon: Scale, title: 'Què t’afecta', spot: 'affects', path: 'Pronòstic, més avall', when: 'Per saber què et convé cuidar.', task: 'Toca el que més et pesa.', learned: 'Ho tens al Pronòstic, més avall. Verd t’ajuda, vermell et pesa.', more: [[Scale, 'El número diu quants punts de benestar et suma o et resta cada cosa.'], [MousePointerClick, 'Toca una fila: et diu per què i què pots fer.'], [Clock, 'Si tries una hora al gràfic, la llista és la d’aquella hora.'], [History, 'També hi surten els teus símptomes i els dies del passat que s’hi assemblen.']], Practice: AffectsPractice },
  { name: 'Capes', icon: LayoutGrid, title: 'Tria què veus', spot: 'layers', path: 'Pronòstic, botons sota el gràfic', when: 'Si el gràfic té massa coses.', task: 'Apaga «Clima».', learned: 'Els botons de sota del gràfic mostren o amaguen cada cosa.', more: [[TrendingUp, 'Previsió: la franja del que ve, els avisos i el millor moment.'], [PencilLine, 'Registres: els teus episodis i «Com estic».'], [Shapes, 'Factors: son, estrès, cansament...'], [CloudSun, 'Clima: la temperatura i el temps. Cal permetre la meteo.']], Practice: LayersPractice },
  { name: 'Gràfic gran', icon: Maximize2, title: 'El dia sencer', spot: 'chart', path: 'Pronòstic, cantonada de dalt del gràfic', when: 'Per veure millor tot el dia.', task: 'Toca la icona de les dues fletxes.', learned: 'Amb dos dits també pots ampliar el gràfic.', more: [[Maximize2, 'La icona és a dalt a la dreta del gràfic.'], [Smartphone, 'Es veu en horitzontal, amb el resultat i els botons al costat.']], Practice: FullScreenPractice },
  { name: 'Despesa', icon: Coins, title: 'Apunta el que pagues', spot: 'plus', path: 'Botó + → Despesa', when: 'Quan paguis alguna cosa per l’esclerosi.', task: 'Tria què has pagat.', learned: 'Es fa des del botó +, a «Despesa».', more: [[Coins, 'Medicació, teràpia, transport, cures, material, casa i més.'], [Briefcase, 'Les hores de feina perdudes també són un cost: l’app les passa a euros.'], [Repeat, 'Les despeses que es repeteixen es poden apuntar una sola vegada.'], [PiggyBank, 'Tot surt al Diari, pestanya «Costos».']], Practice: ExpensePractice },
  { name: 'Costos', icon: PiggyBank, title: 'El que et costa', spot: 'diary', path: 'Diari → Costos, a dalt', when: 'Quan demanis un ajut o vulguis saber quant gastes.', task: 'Has demanat un ajut. Toca «Passa un mes».', learned: 'És al Diari, pestanya «Costos», amb una guia d’ajuts.', more: [[HandCoins, 'La guia d’ajuts diu què pots demanar i obre el tràmit oficial.'], [FileText, 'Apunta quan el demanes i la resposta: concedit o denegat.'], [Hourglass, 'Si passa el termini legal, l’app et diu que pots reclamar.'], [Users, 'Pots comparar la teva espera amb la d’altres, de manera anònima.']], Practice: CostsPractice },
  { name: 'Informe', icon: Stethoscope, title: 'Per portar al metge', spot: 'diary', path: 'Diari → Informe per al metge', when: 'Uns dies abans de la visita.', task: 'Toca la targeta per passar-les.', learned: 'És al Diari: «Informe per al metge». El pots desar en PDF.', more: [[FileText, 'Targetes amb els mesos passats, què et fa pitjor, episodis, el que ve i el cost.'], [Share, 'Cada targeta es pot compartir com una imatge.'], [CalendarRange, 'Per al PDF tries les dates abans de crear-lo.']], Practice: ReportPractice },
  { name: 'Compartir', icon: Share, title: 'Que t’entenguin', spot: 'share', path: 'Pronòstic, a dalt a la dreta', when: 'Quan vulguis que algú sàpiga com estàs.', task: 'Tria què vols que vegin.', learned: 'El botó és al Pronòstic, a dalt a la dreta.', more: [[CalendarRange, '«El dia a dia» o «Un dia concret».'], [Clock, 'Dura el que tu diguis: d’1 hora a 12 mesos, o sense final.'], [QrCode, 'S’envia com un enllaç o un codi QR. No cal que l’altra persona tingui l’app.'], [Link2, 'A «Actius» veus els enllaços, els canvies o els atures.']], Practice: SharePractice },
  { name: 'Avisos', icon: Bell, title: 'Que t’avisi', spot: 'settings', path: 'Ajustos → Avisos', when: 'Si vols que l’app t’ho recordi.', task: 'Encén un avís i mira com es veurà.', learned: 'Tries quins vols, o cap.', more: [[Bell, 'A Ajustos → Avisos. El mòbil demanarà permís.'], [Moon, 'A les hores de silenci no n’arriba cap (de 22 a 8 h, i ho pots canviar).'], [Smartphone, 'Només arriben amb l’app oberta o en segon pla.']], Practice: NoticePractice },
  { name: 'Ajustos', icon: SlidersHorizontal, title: 'Fes-la teva', spot: 'settings', path: 'Ajustos, a dalt a l’esquerra', when: 'Per canviar com es veu o com funciona.', task: 'Prova un interruptor. Canvia l’app de debò.', learned: 'El botó d’Ajustos és a dalt a l’esquerra.', more: [[Type, 'Perfil: el teu nom i quin clima t’afecta.'], [Download, 'App: instal·la-la al mòbil i funcionarà sense connexió.'], [Watch, 'També hi pots connectar un rellotge (a la demo, simulat).']], Practice: SettingsPractice },
  { name: 'Privadesa', icon: ShieldCheck, title: 'Les dades són teves', spot: 'settings', path: 'Ajustos → Privadesa', when: 'Per posar PIN, exportar o esborrar.', task: 'Toca quatre números qualssevol.', learned: 'Les dades es queden al teu mòbil. A Ajustos pots posar un PIN, exportar-les o esborrar-les.', more: [[Lock, 'Les dades es guarden xifrades, només al teu mòbil. No hi ha cap compte.'], [CloudSun, 'Per saber el temps només s’envia la teva zona, mai qui ets.'], [FlaskConical, 'Recerca: només si tu l’actives, i sense nom ni lloc.'], [Trash2, '«Esborra-ho tot» ho elimina tot i no es pot desfer.']], Practice: PrivacyPractice },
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
  // El detall surt en fer l'exercici; qui no el vulgui fer el pot demanar igualment.
  const [asked, setAsked] = useState(false)
  const open = solved || asked
  const learned = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Amb text gran pot quedar sota la vora: es porta a la vista.
    if (solved) setTimeout(() => learned.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 250)
  }, [solved])
  return (
    <>
      <h1 className="mt-4 text-center text-headline leading-tight">{lesson.title}</h1>
      {lesson.spot && (
        <div className="mt-3 flex items-center gap-3 rounded-card bg-surface p-3 shadow-soft">
          <MiniMap spot={lesson.spot} />
          <dl className="min-w-0 space-y-2">
            <div>
              <dt className="text-caption font-bold text-primary">On és</dt>
              <dd className="text-body leading-snug">{lesson.path}</dd>
            </div>
            <div>
              <dt className="text-caption font-bold text-primary">Quan</dt>
              <dd className="text-body leading-snug">{lesson.when}</dd>
            </div>
          </dl>
        </div>
      )}
      <p role="status" className="mt-3 text-center text-title leading-snug">
        {task}
      </p>
      <div className="mt-3">
        <Listen text={[lesson.title, ...(lesson.spot ? [`On és: ${lesson.path}`, `Quan: ${lesson.when}`] : []), task, solved ? lesson.learned : '', ...(open ? lesson.more.map(([, t]) => t) : [])].join('. ')} />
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
      {open ? (
        <section className="mt-4">
          <h2 className="mb-2 px-1 text-title font-bold">Què més has de saber</h2>
          <ul className="space-y-2">
            {lesson.more.map(([Icon, text], i) => (
              <motion.li key={text} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }} className="flex items-center gap-3 rounded-card bg-surface p-3 shadow-soft">
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                  <Icon size={22} strokeWidth={2.3} aria-hidden="true" />
                </span>
                <span className="min-w-0 text-body leading-snug">{text}</span>
              </motion.li>
            ))}
          </ul>
        </section>
      ) : (
        <button type="button" onClick={() => setAsked(true)} className="mx-auto mt-4 flex min-h-12 items-center gap-2 rounded-full px-5 text-body font-bold text-primary">
          <CircleHelp size={22} strokeWidth={2.4} aria-hidden="true" />
          Explica-m’ho
        </button>
      )}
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

          {/* `layoutScroll`: sense això, les boles dels interruptors queden desplaçades en baixar. */}
          <motion.div layoutScroll ref={scroller} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 pb-4">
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
          </motion.div>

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
          <p className="mt-3 text-body text-muted">Ho provaràs amb el dit. Són uns minuts.</p>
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
