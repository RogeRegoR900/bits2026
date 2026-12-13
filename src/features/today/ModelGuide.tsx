import { ArrowDown, ChartLine, ChevronLeft, ChevronRight, CircleCheck, CircleHelp, CircleX, CloudSun, Lock, Moon, Sparkles, Stethoscope, TriangleAlert, Watch, type LucideIcon } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { factorByKey } from '../../core/catalog'
import { db } from '../../core/db'
import { localDay } from '../../core/diary/day'
import { ALERT_FROM, energyCurve, FEATURES, HALF_LIFE_DAYS, hourShift, PERSONAL_PEAK, STATE_MEMORY, type FeatureKey, type HourEnergy, type OpenWeights, type Prediction } from '../../core/predictor'
import { ALERT_LEAD, EVENING, explainFactor, NOON, WATCH_FROM } from './forecast'
import { Sheet } from '../../ui/Sheet'
import { featureLabel, FEATURE_FACTOR, shownWeight } from '../report/reportData'
import { GLIDE, TAP } from '../../ui/motion'

/**
 * «Com funciona la previsió»: un carrusel curt (9 passos) que s'obre amb el botó «?» del costat del número.
 * El segon pas surt de les dades de la persona: què ha après el model d'ella i com és la majoria. El tercer i el quart
 * dibuixen el càlcul d'avui amb les seves dades.
 */

/** Una capsa del dibuix general: què entra al model i què en surt. */
function Box({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <li className="grid content-start justify-items-center gap-1 rounded-card bg-bg p-2.5 text-center">
      <Icon size={24} strokeWidth={2.2} className="text-curve" aria-hidden="true" />
      <b className="leading-tight">{title}</b>
      <span className="text-micro leading-tight text-muted">{children}</span>
    </li>
  )
}

const Down = () => <ArrowDown size={24} strokeWidth={2.6} className="text-muted" aria-hidden="true" />

/** Un pes après comparat amb la majoria, en una barra de −lim a +lim. */
function WeightRow({ k, me, most, lim }: { k: FeatureKey; me: number; most: number; lim: number }) {
  const Icon = factorByKey[FEATURE_FACTOR[k]].icon
  const x = (v: number) => `${50 + (Math.max(-lim, Math.min(lim, v)) / lim) * 46}%`
  return (
    <li className="grid gap-1">
      <span className="flex items-center gap-2 text-caption font-bold text-ink">
        <Icon size={16} strokeWidth={2.2} className="shrink-0 text-muted" aria-hidden="true" />
        {featureLabel(k)}
      </span>
      <span className="relative h-5" role="img" aria-label={`${featureLabel(k)}: a tu ${me > 0 ? 'et pesa' : 't’ajuda'}; la majoria, la marca buida`}>
        <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-track" />
        <span className="absolute inset-y-0 left-1/2 w-0.5 bg-tick" />
        <span className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-curve" style={me >= 0 ? { left: '50%', width: `calc(${x(me)} - 50%)` } : { left: x(me), width: `calc(50% - ${x(me)})` }} />
        <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-muted bg-surface" style={{ left: x(most) }} />
        <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-curve" style={{ left: x(me) }} />
      </span>
    </li>
  )
}

/** Una regla de la targeta del dia: la paraula que surt i quan surt. */
function Rule({ word, tone, children }: { word: string; tone?: 'good' | 'warn'; children: ReactNode }) {
  return (
    <>
      <dt className={`font-bold ${tone === 'good' ? 'text-good' : tone === 'warn' ? 'text-warn' : 'text-ink'}`}>{word}</dt>
      <dd className="text-ink">{children}</dd>
    </>
  )
}

function Legend({ shape, children, label }: { shape: ReactNode; children?: ReactNode; label: string }) {
  return (
    <li className="flex items-center gap-3 py-1.5">
      <span className="grid w-11 shrink-0 place-items-center">{shape}</span>
      <span className="min-w-0 text-caption text-ink">
        {label}
        {children}
      </span>
    </li>
  )
}

const dot = (bg: string, fg: string, Icon: LucideIcon, square = false, ring?: string) => (
  <span className={`grid size-9 place-items-center ${square ? 'rounded-[10px]' : 'rounded-full'}`} style={{ background: bg, color: fg, boxShadow: ring ? `inset 0 0 0 2.5px ${ring}` : undefined }}>
    <Icon size={18} strokeWidth={2.3} aria-hidden="true" />
  </span>
)

const percent = (x: number) => `${Math.round(x * 100)} %`

/**
 * El dibuix de com es calcula el dia: cada factor empeny cap al risc amb una línia tan gruixuda com el que hi compta.
 * Contínua i vermella si el puja; discontínua i verda si el baixa.
 */
function RiskFlow({ today }: { today: Prediction }) {
  const top = today.factors.filter((f) => Math.abs(f.impact) >= 0.05).slice(0, 4)
  const max = Math.max(0.5, ...top.map((f) => Math.abs(f.impact)))
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_3.5rem_auto] items-stretch rounded-card bg-bg p-3">
      <ul className="grid auto-rows-fr gap-y-1">
        {top.map((f) => {
          const shown = explainFactor(f, [], '')
          const Icon = factorByKey[shown.key].icon
          const up = f.impact > 0
          return (
            <li key={f.key} className="flex min-h-11 items-center gap-2">
              <span className={`grid size-9 shrink-0 place-items-center rounded-full ${up ? 'bg-danger-soft text-danger' : 'bg-good-soft text-good'}`}>
                <Icon size={18} strokeWidth={2.3} aria-hidden="true" />
              </span>
              <span className="min-w-0 text-caption font-bold leading-tight text-ink">
                {shown.label}
                <span className="sr-only">{up ? ', puja el risc' : ', baixa el risc'}</span>
              </span>
            </li>
          )
        })}
      </ul>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="size-full" aria-hidden="true">
        {top.map((f, i) => {
          const y = ((i + 0.5) / top.length) * 100
          const up = f.impact > 0
          return <path key={f.key} d={`M4 ${y}C55 ${y} 45 50 100 50`} fill="none" stroke={up ? 'var(--color-danger)' : 'var(--color-good)'} strokeWidth={1.5 + (Math.abs(f.impact) / max) * 7} strokeDasharray={up ? undefined : '7 4'} vectorEffect="non-scaling-stroke" opacity={0.75} />
        })}
      </svg>
      <div className="grid size-24 place-content-center self-center rounded-full border-[3px] border-curve bg-surface text-center">
        <span className="num text-title font-bold leading-none text-ink">{percent(today.risk)}</span>
        <span className="mt-1 text-micro font-bold leading-tight text-muted">risc de<br />mal dia</span>
      </div>
    </div>
  )
}

const HOURS = [6, 24] as const
const hourX = (h: number) => ((h - HOURS[0]) / (HOURS[1] - HOURS[0])) * 300
const line = (c: HourEnergy[]) => c.map((p, i) => `${i ? 'L' : 'M'}${hourX(p.hour).toFixed(1)} ${(60 - p.energy * 60).toFixed(1)}`).join('')

/** Com es fa la corba, capa a capa, amb el dia d'avui: el risc del dia, el que canvia cada hora i el ritme. */
function CurveLayers({ today, weights }: { today: Prediction; weights: OpenWeights }) {
  const day = localDay()
  const hours = useLiveQuery(() => db.weather.where('hour').startsWith(day).toArray(), [day])
  if (!hours) return null
  const full = energyCurve(today.risk, hours, HOURS[0], HOURS[1], hourShift(today, weights, hours))
  // El ritme és el que hi posa la corba quan el risc és igual tot el dia i no hi ha temps.
  const flat = 0.2 + 0.68 * (1 - today.risk)
  const rhythm = energyCurve(today.risk, [], HOURS[0], HOURS[1]).map((p) => p.energy - flat)
  const layers = [
    { title: 'El risc del dia', text: 'Com més risc, més baixa és la línia.', c: full.map((p) => ({ hour: p.hour, energy: flat })) },
    {
      title: 'El que canvia cada hora',
      text: `El temps d’aquella hora i els factors teus: el son es nota més cap a les ${PERSONAL_PEAK.sleepHours}\u00a0h; l’estrès, cap a les ${PERSONAL_PEAK.stress}\u00a0h.`,
      c: full.map((p, i) => ({ hour: p.hour, energy: p.energy - rhythm[i] })),
    },
    { title: 'El ritme de la fatiga', text: 'En l’EM sol baixar a mitja tarda. Aquesta és la teva corba.', c: full },
  ]
  return (
    <ol className="grid gap-3">
      {layers.map((l, i) => (
        <li key={l.title} className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-3">
          <svg viewBox="0 0 300 60" preserveAspectRatio="none" className="h-16 w-full rounded-[12px] bg-bg" aria-hidden="true">
            {i > 0 && <path d={line(layers[i - 1].c)} fill="none" stroke="var(--color-muted)" strokeWidth={1.5} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" opacity={0.7} />}
            <path d={`${line(l.c)}L300 60L0 60Z`} fill="var(--color-good-soft)" opacity={0.7} />
            <path d={line(l.c)} fill="none" stroke="var(--color-curve)" strokeWidth={3} vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="text-caption leading-snug text-ink">
            <b className="block">
              {i + 1}. {l.title}
            </b>
            {l.text}
          </span>
        </li>
      ))}
    </ol>
  )
}

/** Esquema (no són dades de ningú) de com un «Com estic» corregeix la previsió i com el marge creix després. */
function Correction() {
  const H = Array.from({ length: 61 }, (_, i) => i * 5)
  const before = (x: number) => 46 + 14 * Math.sin(x / 70)
  const at = 110
  const after = (x: number) => before(x) + 34 * Math.exp(-(x - at) / 110)
  const margin = (x: number) => 3 + 17 * Math.sqrt(1 - Math.exp(-(x - at) / 80))
  const path = (xs: number[], f: (x: number) => number) => xs.map((x, i) => `${i ? 'L' : 'M'}${x} ${f(x).toFixed(1)}`).join('')
  const next = H.filter((x) => x >= at)
  return (
    <svg viewBox="0 0 300 120" className="w-full rounded-card bg-bg" role="img" aria-label="La corba baixa fins al valor que has dit i torna a poc a poc a la previsió, amb un marge que creix">
      <path d={`${path(next, (x) => after(x) - margin(x))}${path([...next].reverse(), (x) => after(x) + margin(x)).replace('M', 'L')}Z`} fill="var(--color-muted)" opacity={0.28} />
      <path d={path(H, before)} fill="none" stroke="var(--color-muted)" strokeWidth={2} strokeDasharray="4 4" />
      <path d={path(next, after)} fill="none" stroke="var(--color-curve)" strokeWidth={3.5} />
      <path d={`M${at} ${before(at) + 4}V${after(at) - 10}`} stroke="var(--color-ink)" strokeWidth={2} />
      <circle cx={at} cy={after(at)} r={8} fill="var(--color-surface)" stroke="var(--color-ink)" strokeWidth={4} />
    </svg>
  )
}

/** Què és cada traç del dibuix de la correcció. */
function Key({ mark, children }: { mark: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span className="grid w-8 shrink-0 place-items-center" aria-hidden="true">{mark}</span>
      <span>{children}</span>
    </li>
  )
}

export function ModelGuide({ personal, population, days, today }: { personal: OpenWeights; population: OpenWeights; days: number; today: Prediction }) {
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(0)
  const [dir, setDir] = useState(1)
  const learned = FEATURES.filter((k) => k !== 'fever')
    .sort((a, b) => Math.abs(personal.weights[b]) - Math.abs(personal.weights[a]))
    .slice(0, 4)
  const lim = Math.max(0.6, ...learned.flatMap((k) => [Math.abs(personal.weights[k]), Math.abs(population.weights[k])]))
  const years = days >= 700 ? `${(days / 365).toFixed(1).replace('.', ',').replace(',0', '')} anys` : `${days} dies`

  const steps: { title: string; body: ReactNode }[] = [
    {
      title: 'Com funciona',
      body: (
        <div className="grid justify-items-center gap-1 text-caption leading-snug text-ink">
          <ul className="grid w-full grid-cols-3 gap-2">
            <Box icon={CircleCheck} title="El que anotes">Com estàs, son, estrès</Box>
            <Box icon={Watch} title="El rellotge">Son, pols i passos</Box>
            <Box icon={CloudSun} title="El temps">De la teva ciutat</Box>
          </ul>
          <Down />
          <div className="flex w-full items-center gap-3 rounded-card border-[3px] border-curve p-3">
            <Lock size={24} strokeWidth={2.3} className="shrink-0 text-curve" aria-hidden="true" />
            <p>
              <b className="block">El model, dins del teu mòbil</b>
              Compara el dia d’avui amb el que ha après dels teus dies.
            </p>
          </div>
          <Down />
          <ul className="grid w-full grid-cols-2 gap-2">
            <Box icon={ChartLine} title="Com estaràs">Un número per a cada hora, de 0 a 100</Box>
            <Box icon={TriangleAlert} title="Quan anar amb compte">Les hores més delicades del dia</Box>
          </ul>
        </div>
      ),
    },
    {
      title: 'Què ha après de tu',
      body: (
        <>
          <p className="text-caption leading-snug text-ink">
            Comença amb el que diu la recerca sobre l’EM i s’ajusta amb cada dia que anotes. Amb <b className="num">{years}</b> de registres, això és el que més t’afecta:
          </p>
          <div className="mt-2 flex items-center gap-4 text-micro font-bold text-muted">
            <span className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-curve" /> tu</span>
            <span className="flex items-center gap-1.5"><span className="size-3 rounded-full border-2 border-muted" /> la majoria</span>
          </div>
          <ul className="mt-2 grid gap-2.5">
            {learned.map((k) => (
              <WeightRow key={k} k={k} me={shownWeight(k, personal.weights[k])} most={shownWeight(k, population.weights[k])} lim={lim} />
            ))}
          </ul>
          <p className="mt-2 flex justify-between text-micro font-bold text-muted">
            <span>t’ajuda</span>
            <span>et pesa</span>
          </p>
        </>
      ),
    },
    {
      title: 'Com calcula el teu dia',
      body: (
        <div className="grid gap-3 text-caption leading-snug text-ink">
          <RiskFlow today={today} />
          <p>
            Això és el teu dia d’avui. Cada factor puja el risc (vermell) o el baixa (verd, a ratlles). La línia és més gruixuda com <b>més s’aparta de l’habitual</b> i com <b>més t’afecta a tu</b>.
          </p>
          <p>
            El model, una regressió logística, ho suma tot i en treu una probabilitat. Després mira els dies més semblants que has tingut i la corregeix una mica. Els dies recents hi compten més: un de fa {HALF_LIFE_DAYS} dies val la meitat.
          </p>
        </div>
      ),
    },
    {
      title: 'Del dia a cada hora',
      body: <CurveLayers today={today} weights={personal} />,
    },
    {
      title: 'Es corregeix amb tu',
      body: (
        <div className="grid gap-3 text-caption leading-snug text-ink">
          <Correction />
          <ul className="grid gap-2">
            <Key mark={<span className="w-full border-t-2 border-dashed border-muted" />}>El que es preveia abans.</Key>
            <Key mark={<span className="size-5 rounded-full border-4 border-ink bg-surface" />}>Dius com estàs, i la corba hi passa.</Key>
            <Key mark={<span className="h-1 w-full rounded-full bg-curve" />}>Torna a poc a poc a la previsió: al cap de 6&nbsp;h encara en queda el {percent(Math.exp(-6 / STATE_MEMORY))} de la correcció.</Key>
            <Key mark={<span className="h-5 w-full rounded bg-muted opacity-30" />}>El marge d’error, que creix amb les hores.</Key>
          </ul>
          <p>Un episodi baixa la corba mentre dura, més com més fort és, i després es recupera.</p>
        </div>
      ),
    },
    {
      title: 'La targeta del dia',
      body: (
        <div className="grid gap-3 text-caption leading-snug">
          <p className="text-ink">
            Parla de <b>tot el dia</b>, no de l’hora que mires. Els punts d’un factor: l’energia que tens menys la que tindries sense ell, sobre 100. En positiu, t’ajuda.
          </p>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2">
            <Rule word="Títol">
              Compara matí, tarda i vespre: diu quin moment anirà bé, quin cal vigilar i per què. De mitjana, <b className="num">65</b> o més és bo; de <b className="num">40</b> a 64, fluix; menys, difícil.
            </Rule>
            <Rule word="Per què">El factor amb més punts. En un dia bo, el que més ajuda; si no, el que més pesa.</Rule>
            <Rule word="Vigila" tone="warn">
              En un dia bo, el factor que treu <b className="num">{WATCH_FROM}</b> punts o més.
            </Rule>
            <Rule word="Compte" tone="warn">
              Amb un <b className="num">{Math.round(ALERT_FROM * 100)} %</b> o més d’episodi: les 3 h seguides de menys energia entre les 8 i les 21 h.
            </Rule>
            <Rule word="Millor" tone="good">Hores a menys de 8 punts del màxim, fora de l’avís. Només si és verd.</Rule>
            <Rule word="Què fer">El consell del factor que pesa (o el de «Vigila»).</Rule>
          </dl>
        </div>
      ),
    },
    {
      title: 'Consells segons l’hora',
      body: (
        <div className="grid gap-3 text-caption leading-snug text-ink">
          <p>
            Només avui. L’última fila de la targeta canvia amb l’hora. Es miren les regles en ordre i <b>mana la primera</b> que es compleix:
          </p>
          <ol className="grid gap-1.5">
            {[
              <>Des de les <b className="num">{EVENING}</b> h: prepara’t per dormir.</>,
              <>Dins del millor moment: «Ara», fes el que costa més.</>,
              <>A <b className="num">{ALERT_LEAD}</b> h o menys de l’avís: avança feina.</>,
              <>Abans del millor moment: guarda forces.</>,
              <>Millor moment passat: a poc a poc.</>,
            ].map((t, i) => (
              <li key={i} className="flex gap-2.5">
                <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-bg text-micro font-bold">{i + 1}</span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
          <p className="border-t border-line pt-3">
            «Què fer» també s’adapta: a partir de les <b className="num">{NOON}</b> h, la migdiada passa a «ves a dormir d’hora». A partir de les <b className="num">{EVENING}</b> h, l’estrès es treballa desconnectant i el moviment es deixa per a demà.
          </p>
        </div>
      ),
    },
    {
      title: 'Què vol dir cada icona',
      body: (
        <ul className="grid">
          <Legend shape={dot('var(--color-good-soft)', 'var(--color-good)', Moon)} label="Rodona: un factor teu. Verd t’ajuda; groc o vermell et pesa." />
          <Legend shape={dot('var(--color-weather-soft)', 'var(--color-weather)', CloudSun, false, 'var(--color-weather)')} label="Blava: el temps, sobre la línia de temperatura." />
          <Legend shape={dot('var(--color-danger-soft)', 'var(--color-danger)', CircleCheck, true)} label="Quadrada: el que has anotat (episodis i Com estic)." />
          <Legend shape={dot('var(--color-warn-soft)', 'var(--color-warn)', TriangleAlert)} label="Hores amb risc d’episodi (franja groga)." />
          <Legend shape={dot('var(--color-good-soft)', 'var(--color-good)', Sparkles)} label="El millor moment del dia (franja verda)." />
          <Legend shape={<span className="h-1 w-9 rounded-full" style={{ background: 'repeating-linear-gradient(90deg, var(--color-curve) 0 6px, transparent 6px 10px)' }} />} label="Punts: com has estat. Franja grisa: el que es preveu i el seu marge." />
        </ul>
      ),
    },
    {
      title: 'Què preveu i què no',
      body: (
        <div className="grid gap-3 text-caption leading-snug text-ink">
          <div className="rounded-card bg-good-soft p-3">
            <p className="mb-1.5 flex items-center gap-2 font-bold text-good">
              <CircleCheck size={20} strokeWidth={2.4} aria-hidden="true" />
              Sí que preveu
            </p>
            <p>Els dies i les hores de més fatiga, i els moments en què la calor, el fred, el son o l’estrès poden fer tornar símptomes d’abans una estona.</p>
          </div>
          <div className="rounded-card bg-bg p-3">
            <p className="mb-1.5 flex items-center gap-2 font-bold">
              <CircleX size={20} strokeWidth={2.4} aria-hidden="true" />
              No preveu
            </p>
            <p>Els brots ni com evolucionarà l’EM. Un número baix avui no vol dir que la malaltia avanci.</p>
          </div>
          <p>És una probabilitat, i es pot equivocar: un risc del 30 % vol dir que, de 10 dies com aquest, uns 7 aniran bé. Si el dia no va com deia, anota-ho i s’hi ajusta.</p>
          <p className="flex gap-2.5">
            <Stethoscope size={20} strokeWidth={2.3} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Si un símptoma dura <b>més de 24 h</b>, pot ser un brot: parla amb el teu equip clínic.
            </span>
          </p>
        </div>
      ),
    },
  ]
  const go = (i: number) => {
    if (i < 0 || i >= steps.length) return
    setDir(i > at ? 1 : -1)
    setAt(i)
  }

  return (
    <>
      <motion.button
        whileTap={TAP}
        onClick={() => {
          setAt(0)
          setOpen(true)
        }}
        aria-label="Com funciona la previsió"
        className="grid size-11 place-items-center rounded-full bg-surface text-muted shadow-soft"
      >
        <CircleHelp size={22} strokeWidth={2.2} aria-hidden="true" />
      </motion.button>
      <Sheet open={open} title={steps[at].title} onClose={() => setOpen(false)}>
        <div className="overflow-hidden">
          <motion.div
            key={at}
            initial={{ x: dir * 32, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={GLIDE}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              if (info.offset.x < -50) go(at + 1)
              else if (info.offset.x > 50) go(at - 1)
            }}
            className="min-h-[19rem] touch-pan-y"
          >
            {steps[at].body}
          </motion.div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button onClick={() => go(at - 1)} disabled={at === 0} aria-label="Anterior" className="grid size-12 shrink-0 place-items-center rounded-full bg-bg text-ink disabled:opacity-30">
            <ChevronLeft size={22} strokeWidth={2.4} aria-hidden="true" />
          </button>
          <div className="flex flex-1 items-center justify-center gap-1.5" aria-label={`Pas ${at + 1} de ${steps.length}`}>
            {steps.map((s, i) => (
              <button key={s.title} onClick={() => go(i)} aria-label={s.title} className="grid h-8 place-items-center">
                <span className={`block h-2 rounded-full transition-all ${i === at ? 'w-6 bg-primary' : 'w-2 bg-tick'}`} />
              </button>
            ))}
          </div>
          {at < steps.length - 1 ? (
            <button onClick={() => go(at + 1)} aria-label="Següent" className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-surface">
              <ChevronRight size={22} strokeWidth={2.4} aria-hidden="true" />
            </button>
          ) : (
            <button onClick={() => setOpen(false)} className="h-12 shrink-0 rounded-full bg-primary px-5 font-bold text-surface">
              Entesos
            </button>
          )}
        </div>
      </Sheet>
    </>
  )
}
