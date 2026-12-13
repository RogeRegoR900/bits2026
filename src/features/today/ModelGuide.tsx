import { CalendarDays, ChevronLeft, ChevronRight, CircleCheck, CircleHelp, CloudSun, Lock, PencilLine, Moon, Sparkles, Stethoscope, TriangleAlert, Watch, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { factorByKey } from '../../core/catalog'
import { ALERT_FROM, FEATURES, type FeatureKey, type OpenWeights } from '../../core/predictor'
import { ALERT_LEAD, EVENING, NOON, WATCH_FROM } from './forecast'
import { Sheet } from '../../ui/Sheet'
import { featureLabel, FEATURE_FACTOR, shownWeight } from '../report/reportData'
import { GLIDE, TAP } from '../../ui/motion'

/**
 * «Com funciona la previsió»: un carrusel curt (7 passos) que s'obre amb el botó «?» del costat del número.
 * El segon pas surt de les dades de la persona: què ha après el model d'ella i com és la majoria.
 */

function Source({ icon: Icon, title, items }: { icon: LucideIcon; title: string; items: string }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-bg text-ink">
        <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block font-bold text-ink">{title}</span>
        <span className="block text-caption text-muted">{items}</span>
      </span>
    </li>
  )
}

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

export function ModelGuide({ personal, population, days }: { personal: OpenWeights; population: OpenWeights; days: number }) {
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
      title: 'D’on surten les dades',
      body: (
        <>
          <ul className="divide-y divide-line">
            <Source icon={CircleCheck} title="El que anotes" items="Com estàs, episodis, son i estrès" />
            <Source icon={Watch} title="El rellotge" items="Hores de son, pols en repòs i passos" />
            <Source icon={CloudSun} title="El temps de la teva ciutat" items="Temperatura, humitat, pressió i canvis bruscos" />
          </ul>
          <p className="mt-3 flex items-center gap-2 text-caption text-muted">
            <Lock size={16} strokeWidth={2.4} className="shrink-0" aria-hidden="true" />
            Tot es calcula i es guarda xifrat al teu mòbil.
          </p>
        </>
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
      title: 'Com calcula cada hora',
      body: (
        <ol className="grid gap-2.5 text-caption leading-snug text-ink">
          {[
            { icon: CalendarDays, t: 'El dia', d: 'Amb els teus pesos, la probabilitat que sigui un mal dia.' },
            { icon: CloudSun, t: 'El temps de cada hora', d: 'El fred del matí, la calor del migdia o la humitat del vespre pugen o baixen aquella hora.' },
            { icon: Moon, t: 'Quan es nota cada cosa', d: 'El son curt pesa més al matí; l’estrès i el cansament, a la tarda.' },
            { icon: PencilLine, t: 'El que passa avui', d: 'Cada «Com estic» i cada episodi corregeixen la corba des d’aquell moment.' },
          ].map((s, i) => (
            <li key={s.t} className="flex gap-3">
              <span className="num grid size-7 shrink-0 place-items-center rounded-full bg-bg text-micro font-bold text-ink">{i + 1}</span>
              <span>
                <b className="flex items-center gap-1.5">
                  <s.icon size={16} strokeWidth={2.4} className="text-muted" aria-hidden="true" />
                  {s.t}
                </b>
                {s.d}
              </span>
            </li>
          ))}
        </ol>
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
              Mitjana de 9 a 21 h. <b className="num">65</b> o més, «Bon dia»; de <b className="num">40</b> a 64, «Amb calma»; menys, «Dia difícil».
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
      title: 'Què no fa',
      body: (
        <div className="grid gap-3 text-caption leading-snug text-ink">
          <p>Preveu els dies de més fatiga i els pseudobrots, quan la calor, el fred, el son o l’estrès fan tornar símptomes d’abans. <b>No preveu brots.</b></p>
          <p className="flex gap-2.5 rounded-card bg-bg p-3">
            <Stethoscope size={20} strokeWidth={2.3} className="mt-0.5 shrink-0 text-ink" aria-hidden="true" />
            Si un símptoma dura més de 24 h, pot ser un brot: parla amb el teu equip clínic.
          </p>
          <p className="text-muted">És una regressió logística de pesos oberts: cada número de la pantalla es pot explicar, i l’informe del metge ensenya els pesos.</p>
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
