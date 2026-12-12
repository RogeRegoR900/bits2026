import { ArrowLeft, ArrowRight, ChevronRight, CirclePlay, CloudSun, Coins, Download, ShieldCheck, SlidersHorizontal, Thermometer, TrendingUp, Watch } from 'lucide-react'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { db } from '../../core/db'
import { getPrefs, setPrefs, usePrefs } from '../../core/prefs/prefs'
import { setConsent } from '../../core/privacy/consent'
import { useInstall } from '../../core/pwa/useInstall'
import { Switch } from '../../ui/Switch'
import { CityPicker, ConditionPicker, DemoPicker, SensitivityPicker, WatchPicker } from './pickers'

/** Rutes que obren persones que no són l'usuari (l'amic amb l'enllaç, el panell públic). */
const isGuestRoute = () => (location.pathname.startsWith('/compartit') && location.hash.length > 1) || location.pathname.startsWith('/panell')

/**
 * Mostra la Benvinguda la primera vegada. Va dins de <Gate>: cal la clau per mirar la base de dades.
 * Qui ja té registres (d'abans que hi hagués Benvinguda) no l'ha de passar.
 */
export function WelcomeGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'check' | 'welcome' | 'app'>(() => (getPrefs().onboarded || isGuestRoute() ? 'app' : 'check'))
  useEffect(() => {
    if (state !== 'check') return
    Promise.all([db.checkins.count(), db.entries.count()])
      .then(([a, b]) => {
        if (a + b > 0) {
          setPrefs({ onboarded: true })
          setState('app')
        } else setState('welcome')
      })
      .catch(() => setState('welcome'))
  }, [state])
  if (state === 'check') return null
  if (state === 'welcome') return <Welcome onDone={() => setState('app')} />
  return <>{children}</>
}

type Step = 0 | 1 | 2

const primaryBtn = 'flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-body font-bold text-white shadow-soft'

function Welcome({ onDone }: { onDone: () => void }) {
  const prefs = usePrefs()
  const [step, setStep] = useState<Step>(0)
  const [dir, setDir] = useState(1)
  const [demo, setDemo] = useState(false)
  const [weather, setWeather] = useState(true)

  const go = (s: Step) => {
    setDir(s > step ? 1 : -1)
    setStep(s)
  }
  const finish = async () => {
    setPrefs({ onboarded: true })
    // El consentiment de la meteo es demana aquí: queda registrat amb data i hora.
    await setConsent('weather', weather).catch(() => {})
    onDone()
  }

  return (
    <MotionConfig reducedMotion={prefs.reduceMotion ? 'always' : 'user'}>
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-[calc(env(safe-area-inset-top)+16px)]">
        <div className="flex h-12 items-center justify-between">
          {step > 0 || demo ? (
            <button onClick={() => (demo ? setDemo(false) : go((step - 1) as Step))} aria-label="Enrere" className="grid size-12 place-items-center rounded-full bg-surface text-ink shadow-soft">
              <ArrowLeft size={22} strokeWidth={2.4} aria-hidden="true" />
            </button>
          ) : (
            <span className="size-12" />
          )}
          <div className={`flex gap-2 ${demo ? 'invisible' : ''}`} aria-label={`Pas ${step + 1} de 3`}>
            {[0, 1, 2].map((i) => (
              <motion.span key={i} animate={{ width: i === step ? 24 : 8 }} className={`h-2 rounded-full ${i <= step ? 'bg-primary' : 'bg-track'}`} />
            ))}
          </div>
          {step > 0 ? (
            <button onClick={() => (step === 2 ? finish() : go((step + 1) as Step))} className="min-h-12 rounded-full px-3 text-caption font-bold text-muted">
              Salta
            </button>
          ) : (
            <span className="size-12" />
          )}
        </div>

        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.section
            key={demo ? 'demo' : step}
            custom={dir}
            variants={{ enter: (d: number) => ({ x: 40 * d, opacity: 0 }), center: { x: 0, opacity: 1 }, exit: (d: number) => ({ x: -40 * d, opacity: 0 }) }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="flex flex-1 flex-col"
          >
            {demo ? (
              <DemoStep onLoaded={onDone} />
            ) : step === 0 ? (
              <Intro onStart={() => go(1)} onDemo={() => setDemo(true)} />
            ) : step === 1 ? (
              <>
                <div className="flex flex-1 flex-col justify-center pb-10">
                  <h1 className="text-center text-headline leading-tight">Què et va pitjor?</h1>
                  <div className="mt-6">
                    <SensitivityPicker value={prefs.sensitivity} onChange={(s) => setPrefs({ sensitivity: s })} />
                  </div>
                  <div className="mt-8 border-t border-line pt-6">
                    <ConditionPicker value={prefs.condition} onChange={(c) => setPrefs({ condition: c })} />
                  </div>
                </div>
                <button onClick={() => go(2)} className={`${primaryBtn} mt-8`}>
                  Següent
                  <ArrowRight size={22} strokeWidth={2.6} aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <h1 className="mt-6 text-center text-headline leading-tight">On vius?</h1>
                <div className="mt-5">
                  <CityPicker value={prefs.location} onPick={(l) => setPrefs({ location: l })} />
                </div>
                <h2 className="mt-6 flex items-center gap-2 text-title">
                  <Watch size={22} strokeWidth={2.4} aria-hidden="true" />
                  Rellotge
                </h2>
                <div className="mt-3">
                  <WatchPicker />
                </div>
                <div className="mt-6 flex items-center gap-3 rounded-card bg-surface py-2 pl-4 pr-2 shadow-soft">
                  <CloudSun size={22} strokeWidth={2.2} className="shrink-0 text-weather" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">Meteo de la teva ciutat</span>
                    <span className="block text-caption leading-snug text-muted">Només la ciutat, mai on ets.</span>
                  </span>
                  <Switch on={weather} onChange={setWeather} label="Meteo de la teva ciutat" />
                </div>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-caption text-muted">
                  <SlidersHorizontal size={16} strokeWidth={2.4} aria-hidden="true" />
                  Recerca i amics: quan vulguis, a Ajustos.
                </p>
                <div className="min-h-6 flex-1" />
                <div className="sticky bottom-0 -mx-5 mt-4 bg-bg px-5 pb-[calc(env(safe-area-inset-bottom)+4px)] pt-3">
                  <button onClick={finish} className={primaryBtn}>
                    Som-hi
                    <ArrowRight size={22} strokeWidth={2.6} aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </motion.section>
        </AnimatePresence>
      </main>
    </MotionConfig>
  )
}

const PROMISES = [
  { icon: TrendingUp, label: 'Com estaràs' },
  { icon: Thermometer, label: "Què t'afecta" },
  { icon: Coins, label: 'Què et costa' },
]

function Intro({ onStart, onDemo }: { onStart: () => void; onDemo: () => void }) {
  const install = useInstall()
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center pt-4 text-center">
        <motion.img
          src="/favicon.svg"
          alt=""
          className="size-36 rounded-[40px] shadow-soft"
          initial={{ scale: 0.6, rotate: -60, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 140, damping: 16 }}
        />
        <motion.h1 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="mt-6 text-display leading-none">
          Clariana
        </motion.h1>
        <div className="mt-8 grid w-full grid-cols-3 gap-2">
          {PROMISES.map((p, i) => (
            <motion.div key={p.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 + i * 0.08 }} className="flex flex-col items-center gap-2 rounded-card bg-surface px-1 py-4 shadow-soft">
              <span className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
                <p.icon size={22} strokeWidth={2.4} aria-hidden="true" />
              </span>
              <span className="text-caption font-bold leading-tight">{p.label}</span>
            </motion.div>
          ))}
        </div>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-4 flex w-full items-center gap-3 rounded-card bg-primary-soft px-4 py-3 text-left">
          <ShieldCheck size={28} strokeWidth={2.2} className="shrink-0 text-primary" aria-hidden="true" />
          <span>
            <span className="block font-bold">Al teu mòbil, xifrat</span>
            <span className="block text-caption leading-snug text-muted">No surt res sense el teu permís.</span>
          </span>
        </motion.div>
        <AnimatePresence>
          {install.canPrompt && !install.installed && (
            <motion.button
              type="button"
              onClick={install.install}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              transition={{ delay: 0.6 }}
              className="mt-2 flex min-h-16 w-full items-center gap-3 rounded-card bg-surface px-4 py-3 text-left shadow-soft"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-white">
                <Download size={22} strokeWidth={2.4} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">Instal·la l'app</span>
                <span className="block text-caption leading-snug text-muted">A la pantalla d'inici, com una més.</span>
              </span>
              <ChevronRight size={22} strokeWidth={2.4} className="shrink-0 text-muted" aria-hidden="true" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      <div className="mt-6 space-y-2">
        <button onClick={onStart} className={primaryBtn}>
          Comença
          <ArrowRight size={22} strokeWidth={2.6} aria-hidden="true" />
        </button>
        <button onClick={onDemo} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full text-body font-bold text-primary">
          <CirclePlay size={22} strokeWidth={2.4} aria-hidden="true" />
          Prova un perfil demo
        </button>
      </div>
    </>
  )
}

function DemoStep({ onLoaded }: { onLoaded: () => void }) {
  return (
    <>
      <h1 className="mt-6 text-center text-headline leading-tight">Tria una persona</h1>
      <p className="mt-1 text-center text-muted">Inventada, amb un any de dades i meteo real.</p>
      <div className="mt-6">
        <DemoPicker onLoaded={onLoaded} />
      </div>
    </>
  )
}
