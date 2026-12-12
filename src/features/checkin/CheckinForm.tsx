import { useLiveQuery } from 'dexie-react-hooks'
import { Award, Check, Feather, History, Meh, Mic, Minus, Moon, PersonStanding, Plus, Square, Watch, type LucideIcon } from 'lucide-react'
import { Stressed } from '../../core/icons'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { db } from '../../core/db'
import { addEntry, replaceEntry } from '../../core/diary/actions'
import { summarize } from '../../core/diary/summary'
import { DEFAULT_SLEEP_HOURS, halfHour } from '../../core/diary/options'
import { dayName, localDay } from '../../core/diary/day'
import { loggedDays } from '../../core/diary/useDiary'
import { MILESTONES, nextMilestone, reachedMilestone, streak } from '../../core/gamification'
import { addDays } from '../../core/predictor'
import { Flame } from '../../ui/Flame'
import { markSaved } from '../../ui/savedDay'
import { useCalm } from '../../ui/useCalm'
import { usePrefs } from '../../core/prefs/prefs'
import { canListen, hasVoices, lastListenError, listen, speak, stopListening, stopSpeaking, type ListenError } from '../../core/speech/speech'
import { smartParse } from '../../core/speech/smart'
import { firstParsed, isKeep, parseFatigue, parseMinutes, parseNumber, parseStress, parseYesNo } from '../../core/speech/parse'
import { POP, TAP, TAP_ROUND } from '../../ui/motion'

/**
 * «Com estic»: el registre del dia en una sola pantalla i amb valors ja posats.
 * Son (del rellotge si n'hi ha), fatiga de l’1 al 10, estrès en 3 opcions i minuts d'activitat.
 * Si tot és com proposa l'app, n'hi ha prou amb un toc a «Desa».
 * Quan el demana el Pronòstic en lloc del gràfic (`asked`), la fatiga surt sense triar (perquè la dada sigui d'ara) i
 * es pot ometre. El son es pregunta un sol cop al dia i els minuts, al primer registre si no hi són; després,
 * només el que canvia: fatiga i estrès. (Son i activitat es poden anotar o esborrar al Diari.)
 */

export const STRESS: { value: number; label: string; icon: LucideIcon }[] = [
  { value: 2, label: 'Calma', icon: Feather },
  { value: 5, label: 'Normal', icon: Meh },
  { value: 8, label: 'Estrès o ànim baix', icon: Stressed },
]
const MINUTES = [0, 15, 30, 60, 90]

const nearest = (xs: readonly number[], v: number) => xs.reduce((b, x) => (Math.abs(x - v) < Math.abs(b - v) ? x : b))
const fmtHours = (h: number) => String(h).replace('.', ',')

/** Color de cada número de fatiga: baix t'ajuda, mitjà compte, alt atenció. */
const fatigueTone = (v: number) => (v >= 7 ? 'danger' : v >= 5 ? 'warn' : 'good')
const TONE_SOFT = { good: 'bg-good-soft text-ink', warn: 'bg-warn-soft text-ink', danger: 'bg-danger-soft text-ink' } as const
const TONE_ON = { good: 'bg-good text-surface', warn: 'bg-warn text-surface', danger: 'bg-danger text-surface' } as const

interface Defaults {
  sleep: number
  fromWatch: boolean
  fatigue: number
  stress: number
  minutes: number
  logged: { sleep?: number; fatigue?: number; stress?: number; minutes: number; state?: boolean }
}

/** Un dia passat: el resum del que es va anotar, per corregir-lo sense perdre res. */
async function loadPastDay(date: string): Promise<Defaults> {
  const [entries, last] = await Promise.all([
    db.entries.where('date').equals(date).toArray(),
    db.checkins.where('date').between(addDays(date, -14), date, true, true).last(),
  ])
  const s = summarize(date, entries, [])
  const own = last?.date === date ? last : undefined
  const stress = s.stress?.value ?? last?.stress
  // Sense anotacions soltes només hi ha la càrrega (0-10): 12 minuts d'activitat normal en són un punt.
  const minutes = s.activity.sessions ? s.activity.minutes : (own?.activity ?? 0) * 12
  return {
    sleep: s.sleep?.hours ?? own?.sleepHours ?? DEFAULT_SLEEP_HOURS,
    fromWatch: false,
    fatigue: Math.max(1, Math.round(s.fatigue?.peak ?? last?.fatigue ?? 3)),
    stress: stress === undefined ? 5 : nearest(STRESS.map((x) => x.value), stress),
    minutes: nearest(MINUTES, minutes),
    logged: { sleep: s.sleep?.hours, fatigue: s.fatigue?.peak, stress: s.stress?.value, minutes: s.activity.sessions ? minutes : -1 },
  }
}

/** Les mateixes preguntes, en passat quan s'anota un altre dia. */
const ASK = {
  now: { sleep: 'Quantes hores has dormit?', fatigue: 'Quanta fatiga tens ara?', stress: 'En quin estat estàs?', minutes: 'Quants minuts t’has mogut?' },
  past: { sleep: 'Quantes hores vas dormir?', fatigue: 'Quanta fatiga vas tenir?', stress: 'En quin estat vas estar?', minutes: 'Quants minuts et vas moure?' },
}

/** Valors proposats: el que ja s'ha anotat avui, si no el rellotge, si no l'últim dia registrat. */
async function loadDefaults(date: string): Promise<Defaults> {
  if (date !== localDay()) return loadPastDay(date)
  const [entries, last] = await Promise.all([
    db.entries.where('date').equals(date).toArray(),
    db.checkins.where('date').between(addDays(date, -14), date, true, true).last(),
  ])
  const byTime = entries.sort((a, b) => a.at.localeCompare(b.at))
  const latest = (k: string) => byTime.filter((e) => e.kind === k).at(-1)?.value
  const loggedSleep = latest('sleep')
  const minutes = byTime.filter((e) => e.kind === 'activity').reduce((s, e) => s + (e.minutes ?? 0), 0)
  const stress = latest('stress') ?? last?.stress
  return {
    sleep: loggedSleep ?? DEFAULT_SLEEP_HOURS,
    fromWatch: false,
    fatigue: Math.max(1, Math.round(latest('fatigue') ?? last?.fatigue ?? 3)),
    stress: stress === undefined ? 5 : nearest(STRESS.map((s) => s.value), stress),
    minutes: nearest(MINUTES, minutes),
    logged: { sleep: loggedSleep, minutes, state: latest('fatigue') !== undefined },
  }
}

const Q = ({ icon: Icon, children, aside }: { icon?: LucideIcon; children: ReactNode; aside?: ReactNode }) => (
  <div className="mb-2 mt-5 flex items-center gap-2">
    {Icon && <Icon size={22} strokeWidth={2.4} className="shrink-0 text-primary" aria-hidden="true" />}
    <p className="flex-1 text-caption font-bold text-ink">{children}</p>
    {aside}
  </div>
)

/** Fatiga de l’1 al 10, en dues files de 5 (també per editar un «Com estic»). */
export function FatigueGrid({ value, onChange }: { value: number | null; onChange: (v: number) => void }) {
  return (
      <div className="@container">
        <div role="radiogroup" aria-label="Fatiga de l’1 al 10" className="grid grid-cols-5 gap-2">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => {
            const on = value === v
            const tone = fatigueTone(v)
            return (
              <motion.button
                key={v}
                role="radio"
                aria-checked={on}
                aria-label={`${v} de 10`}
                onClick={() => onChange(v)}
                whileTap={TAP_ROUND}
                animate={{ scale: on ? 1.08 : 1 }}
                className={`num relative h-14 min-w-0 rounded-inner text-title transition-colors ${on ? `${TONE_ON[tone]} z-10 shadow-soft` : TONE_SOFT[tone]}`}
              >
                {v}
              </motion.button>
            )
          })}
        </div>
      </div>
  )
}

/** Calma · Normal · Estrès o ànim baix (al model, una sola variable: vegeu population-weights.json). */
export function StressPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
      <div role="radiogroup" aria-label="Estat" className="grid grid-cols-3 gap-2">
        {STRESS.map((s) => {
          const on = value === s.value
          const Icon = s.icon
          return (
            <motion.button
              key={s.value}
              role="radio"
              aria-checked={on}
              onClick={() => onChange(s.value)}
              whileTap={TAP}
              className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-card border-2 text-caption font-bold transition-colors ${on ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-muted'}`}
            >
              <Icon size={28} strokeWidth={2.1} className={on ? 'text-primary' : ''} aria-hidden="true" />
              {s.label}
            </motion.button>
          )
        })}
      </div>
  )
}

export function CheckinForm({ date, asked = false, onSkip, onSaving, onDone, onSaved }: { date: string; asked?: boolean; onSkip?: () => void; onSaving?: () => void; onDone: () => void; onSaved?: () => void }) {
  const defaults = useLiveQuery(() => loadDefaults(date), [date])
  const [done, setDone] = useState<{ before: number; after: number } | null>(null)
  if (done) return <Celebrate {...done} onDone={onDone} />
  if (!defaults) return <div className="h-[460px]" />
  // La celebració només surt si el registre fa pujar la ratxa; les altres vegades es torna a la previsió.
  return <Form date={date} d={defaults} asked={asked} onSkip={onSkip} onSaving={onSaving} onSaved={(s) => (asked && s.after === s.before ? onDone() : (setDone(s), onSaved?.()))} />
}

type Step = 'sleep' | 'fatigue' | 'stress' | 'minutes' | 'confirm'
interface Values {
  sleep: number
  fatigue: number
  stress: number
  minutes: number
}

/** Mentre es respon amb la veu, la pregunta que toca queda emmarcada. */
const Part = ({ on, children }: { on: boolean; children: ReactNode }) => (
  <div className={`-mx-3 mt-2 rounded-card p-3 outline-3 -outline-offset-3 transition-[outline-color] [&>:first-child]:mt-0 ${on ? 'outline-primary' : 'outline-transparent'}`}>{children}</div>
)

function Form({ date, d, asked, onSkip, onSaving, onSaved }: { date: string; d: Defaults; asked: boolean; onSkip?: () => void; onSaving?: () => void; onSaved: (s: { before: number; after: number }) => void }) {
  const [sleep, setSleep] = useState(d.sleep)
  const [fatigue, setFatigue] = useState<number | null>(asked ? null : d.fatigue)
  // Es decideix en obrir: si no, les preguntes desapareixerien mentre es desa.
  // Un dia passat es corregeix sencer; avui, el son i els minuts només si encara no hi són.
  const [askSleep] = useState(date !== localDay() || d.logged.sleep === undefined)
  const [askMinutes] = useState(date !== localDay() || (!d.logged.state && !d.logged.minutes))
  const [stress, setStress] = useState(d.stress)
  const [minutes, setMinutes] = useState(d.minutes)
  const [busy, setBusy] = useState(false)
  const today = localDay()
  const { voiceInput, localAI } = usePrefs()
  const [step, setStep] = useState<Step | null>(null)
  const [listening, setListening] = useState(false)
  const [voiceMsg, setVoiceMsg] = useState('')
  const run = useRef(0)

  const ask = ASK[date === today ? 'now' : 'past']

  const sleepNow = () => sleep
  const fatigueNow = () => fatigue ?? d.fatigue
  const stressNow = () => stress
  const minutesNow = () => minutes

  const stopVoice = () => {
    run.current++
    stopListening()
    stopSpeaking()
    setStep(null)
    setListening(false)
  }
  useEffect(() => () => stopVoice(), [])

  /** Conversa guiada: pregunta, escolta i omple; al final, «Ho deso?». */
  const startVoice = async () => {
    const id = ++run.current
    const alive = () => run.current === id
    const v: Values = { sleep, fatigue: fatigueNow(), stress, minutes }
    let told = fatigue !== null
    setVoiceMsg('')
    // Sense cap veu al dispositiu, les preguntes només es veuen (emmarcades).
    const talk = await hasVoices()
    const say = async (text: string, enough?: (alts: string[]) => boolean): Promise<string[] | null> => {
      if (talk) await speak(text)
      if (!alive()) return null
      setListening(true)
      try {
        return await listen(enough)
      } finally {
        if (alive()) setListening(false)
      }
    }
    const steps: { key: Exclude<Step, 'confirm'>; q: string; parse: (t: string) => number | undefined; set: (n: number) => void }[] = [
      { key: 'sleep', q: `${ask.sleep} Ara posa ${fmtHours(v.sleep)}.`, parse: (t) => { const n = parseNumber(t); return n !== undefined && n <= 14 ? Math.round(n * 2) / 2 : undefined }, set: (n) => setSleep((v.sleep = n)) },
      { key: 'fatigue', q: `${ask.fatigue} De l’1 al 10.`, parse: parseFatigue, set: (n) => { told = true; setFatigue((v.fatigue = n)) } },
      { key: 'stress', q: `${ask.stress} Calma, normal, o estrès o ànim baix?`, parse: parseStress, set: (n) => setStress((v.stress = n)) },
      { key: 'minutes', q: ask.minutes, parse: (t) => { const m = parseMinutes(t); return m === undefined ? undefined : nearest(MINUTES, m) }, set: (n) => setMinutes((v.minutes = n)) },
    ]
    try {
      for (const s of steps.filter((x) => (x.key !== 'sleep' || askSleep) && (x.key !== 'minutes' || askMinutes))) {
        setStep(s.key)
        for (let attempt = 0; attempt < 2; attempt++) {
          const heard = await say(attempt ? 'No t’he entès. Torna-ho a dir.' : s.q, (alts) => firstParsed(alts, s.parse) !== undefined)
          if (!heard) return
          // Es veu què ha sentit: si no entén, se sap si és el micro o les paraules.
          setVoiceMsg(heard.length ? `He sentit «${heard[0]}»` : `No he sentit res${lastListenError && lastListenError !== 'no-speech' ? ` (${lastListenError})` : ''}`)
          let n = firstParsed(heard, s.parse)
          if (n === undefined && heard.some(isKeep)) break
          // Les regles no l'entenen: ho prova el model del dispositiu, i el número passa pel mateix filtre.
          if (n === undefined && localAI) {
            const m = await smartParse(s.key, heard)
            if (!alive()) return
            if (m !== undefined) n = s.parse(String(m))
          }
          if (n !== undefined) {
            s.set(n)
            break
          }
        }
      }
      if (!told) {
        setStep(null)
        setVoiceMsg('Toca quanta fatiga tens.')
        return
      }
      setStep('confirm')
      const stressName = STRESS.find((x) => x.value === v.stress)?.label.toLowerCase()
      const heard = await say(`${askSleep ? `${fmtHours(v.sleep)} hores de son, ` : ''}fatiga ${v.fatigue}, ${stressName}${askMinutes ? `, ${v.minutes} minuts` : ''}. Ho deso?`, (alts) => firstParsed(alts, parseYesNo) !== undefined)
      if (!heard) return
      if (firstParsed(heard, parseYesNo)) {
        setStep(null)
        await save(v)
      } else {
        setStep(null)
        setVoiceMsg('Canvia el que vulguis i toca Desa.')
        if (talk) speak('D’acord. Canvia el que vulguis i toca Desa.')
      }
    } catch (e) {
      if (!alive()) return
      setStep(null)
      setVoiceMsg((e as ListenError) === 'no-mic' ? 'No puc fer servir el micro. Dona-hi permís al navegador.' : `Ara no et puc escoltar${lastListenError ? ` (${lastListenError})` : ''}. Prova-ho tocant.`)
    }
  }

  const save = async (vals?: Values) => {
    const { sleep, fatigue, stress, minutes } = vals ?? { sleep: sleepNow(), fatigue: fatigueNow(), stress: stressNow(), minutes: minutesNow() }
    if (busy) return
    setBusy(true)
    onSaving?.()
    const before = streak(await loggedDays())
    if (date !== today) {
      // Un dia passat es corregeix: només canvia el que s'ha tocat, i el valor nou mana.
      const day = { date, extra: 'dia' }
      if (sleep !== d.logged.sleep) await replaceEntry({ date, kind: 'sleep', value: sleep })
      if (d.logged.stress === undefined || stress !== d.stress) await replaceEntry({ ...day, kind: 'stress', value: stress })
      if (d.logged.minutes < 0 || minutes !== d.minutes) await replaceEntry({ date, kind: 'activity', value: 2, minutes, extra: 'Activitat' })
      if (d.logged.fatigue === undefined || fatigue !== d.fatigue) await replaceEntry({ ...day, kind: 'fatigue', value: fatigue })
      const after = streak(await loggedDays())
      markSaved(date)
      navigator.vibrate?.(30)
      onSaved({ before, after })
      return
    }
    if (askSleep && sleep !== d.logged.sleep) await addEntry({ date, kind: 'sleep', value: sleep, extra: d.fromWatch && sleep === d.sleep ? 'rellotge' : undefined })
    await addEntry({ date, kind: 'fatigue', value: fatigue, extra: 'moment' })
    await addEntry({ date, kind: 'stress', value: stress, extra: 'moment' })
    // Els minuts són el total del dia: només s'afegeix el que falta respecte al que ja hi ha anotat.
    if (askMinutes && minutes > d.logged.minutes) await addEntry({ date, kind: 'activity', value: 2, minutes: minutes - d.logged.minutes, extra: 'Activitat' })
    const after = streak(await loggedDays())
    markSaved(date)
    navigator.vibrate?.(30)
    onSaved({ before, after })
  }

  return (
    <div>
      {date !== today && (
        <p className="-mt-2 mb-4 inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-3 py-1.5 text-caption font-bold text-ink">
          <History size={16} strokeWidth={2.4} aria-hidden="true" />
          {dayName(date, today)}
        </p>
      )}

      {voiceInput && canListen && (
        <div className="mb-1">
          <motion.button
            whileTap={TAP}
            onClick={step ? stopVoice : startVoice}
            aria-pressed={!!step}
            className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-full text-body font-bold ${step ? 'bg-primary text-surface' : 'bg-primary-soft text-primary'}`}
          >
            {step ? <Square size={18} strokeWidth={2.6} fill="currentColor" aria-hidden="true" /> : <Mic size={22} strokeWidth={2.4} aria-hidden="true" />}
            {step ? (listening ? 'T’escolto… Toca per aturar' : 'Atura') : 'Respon amb la veu'}
            {listening && <motion.span className="size-2.5 rounded-full bg-surface" animate={{ opacity: [1, 0.2, 1] }} transition={{ repeat: Infinity, duration: 1 }} aria-hidden="true" />}
          </motion.button>
          {voiceMsg && <p className="mt-2 text-center text-caption font-bold text-muted" role="status">{voiceMsg}</p>}
        </div>
      )}

      {askSleep && <Part on={step === 'sleep'}>
      <Q
        icon={Moon}
        aside={
          d.fromWatch &&
          sleep === d.sleep && (
            <span className="flex items-center gap-1 text-micro font-bold text-muted">
              <Watch size={16} strokeWidth={2.4} aria-hidden="true" />
              Rellotge
            </span>
          )
        }
      >
        {ask.sleep}
      </Q>
      <div className="flex items-center justify-between gap-3 rounded-card bg-bg p-2">
        <motion.button whileTap={TAP_ROUND} aria-label="Mitja hora menys" onClick={() => setSleep((h) => Math.max(0, halfHour(h - 0.5)))} className="grid size-14 place-items-center rounded-full bg-surface text-ink shadow-soft">
          <Minus size={28} strokeWidth={2.6} aria-hidden="true" />
        </motion.button>
        <motion.output key={sleep} initial={{ scale: 0.85, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className="num text-display text-ink" aria-live="polite">
          {fmtHours(sleep)}
          <span className="ml-1 text-headline text-muted">h</span>
        </motion.output>
        <motion.button whileTap={TAP_ROUND} aria-label="Mitja hora més" onClick={() => setSleep((h) => Math.min(14, halfHour(h + 0.5)))} className="grid size-14 place-items-center rounded-full bg-surface text-ink shadow-soft">
          <Plus size={28} strokeWidth={2.6} aria-hidden="true" />
        </motion.button>
      </div>

      </Part>}

      <Part on={step === 'fatigue'}>
      <Q>{ask.fatigue}</Q>
      {/* Dues files de 5, de l’1 al 10. */}
      <FatigueGrid value={fatigue} onChange={setFatigue} />

      </Part>

      <Part on={step === 'stress'}>
      <Q>{ask.stress}</Q>
      <StressPicker value={stress} onChange={setStress} />

      </Part>

      {askMinutes && <Part on={step === 'minutes'}>
      <Q icon={PersonStanding}>{ask.minutes}</Q>
      <div role="radiogroup" aria-label="Minuts d’activitat avui" className="grid grid-cols-5 gap-1.5">
        {MINUTES.map((m) => {
          const on = minutes === m
          return (
            <motion.button
              key={m}
              role="radio"
              aria-checked={on}
              aria-label={`${m} minuts`}
              onClick={() => setMinutes(m)}
              whileTap={TAP_ROUND}
              className={`num min-h-12 rounded-full border-2 text-body transition-colors ${on ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-ink'}`}
            >
              {m === 90 ? '90+' : m}
            </motion.button>
          )
        })}
      </div>

      </Part>}

      <motion.button whileTap={TAP} disabled={busy || fatigue === null} onClick={() => save()} className={`${step === 'confirm' ? 'outline-3 outline-offset-4 outline-primary' : ''} mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-title font-bold text-surface disabled:opacity-60`}>
        <Check size={22} strokeWidth={2.8} aria-hidden="true" />
        Desa
      </motion.button>
      {onSkip && (
        <motion.button whileTap={{ scale: 0.97 }} onClick={onSkip} className="mt-2 min-h-12 w-full rounded-full text-body font-bold text-muted">
          Omet
        </motion.button>
      )}
    </div>
  )
}

/** Celebració en desar: el foc, la ratxa i les fites (3, 7 i 30 dies). */
function Celebrate({ before, after, onDone }: { before: number; after: number; onDone: () => void }) {
  const milestone = reachedMilestone(before, after)
  const next = nextMilestone(after)
  // El primer registre del dia encén la flama i el comptador puja de la ratxa d'abans a la nova.
  const calm = useCalm()
  const ignites = after > before && !calm
  const [lit, setLit] = useState(!ignites)
  // El botó «Desa» desapareix: el focus passa a «Fet» si hi ha una fita (si no, el full el porta al de tancar).
  const doneRef = useRef<HTMLButtonElement>(null)
  useEffect(() => doneRef.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    if (lit) return
    const t = setTimeout(() => setLit(true), 650)
    return () => clearTimeout(t)
  }, [lit])
  // Es tanca sola per estalviar un toc cada dia; una fita espera que la persona la vegi.
  const close = useRef(onDone)
  close.current = onDone
  useEffect(() => {
    if (!lit || milestone) return
    const t = setTimeout(() => close.current(), 3000)
    return () => clearTimeout(t)
  }, [lit, milestone])
  return (
    <div className="flex flex-col items-center pb-1 pt-2 text-center" role="status">
      <div className="relative grid size-36 place-items-center">
        {lit && Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2
          return (
            <motion.span
              key={i}
              aria-hidden="true"
              className={`absolute size-2.5 rounded-full ${i % 3 === 0 ? 'bg-warn-ring' : i % 3 === 1 ? 'bg-primary' : 'bg-good'}`}
              initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
              animate={{ x: Math.cos(a) * 66, y: Math.sin(a) * 66, opacity: [0, 1, 0], scale: 1 }}
              transition={{ duration: 0.9, delay: 0.15, ease: 'easeOut' }}
            />
          )
        })}
        <motion.span
          className={`grid size-24 place-items-center rounded-full transition-colors duration-300 ${lit ? 'bg-warn-soft' : 'bg-track'}`}
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{ scale: ignites && lit ? [1, 1.3, 0.92, 1] : 1, opacity: 1 }}
          transition={ignites && lit ? { duration: 0.6 } : POP}
        >
          <Flame lit={lit} size={52} />
        </motion.span>
      </div>
      <p className="num relative h-[1.1em] w-full overflow-hidden text-display leading-none text-ink">
        <AnimatePresence initial={false}>
          <motion.span
            key={lit ? after : before}
            className="absolute inset-x-0"
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '-100%', opacity: 0 }}
            transition={POP}
          >
            {lit ? after : before}
          </motion.span>
        </AnimatePresence>
      </p>
      <p className="mt-1 text-title font-bold text-muted">{after === 1 ? 'dia seguit' : 'dies seguits'}</p>

      <AnimatePresence>
        {milestone && (
          <motion.p
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ ...POP, delay: 0.5 }}
            className="mt-4 flex items-center gap-2 rounded-full bg-warn-soft px-4 py-2 font-bold text-ink"
          >
            <Award size={22} strokeWidth={2.4} className="text-warn" aria-hidden="true" />
            Fita: {milestone} dies
          </motion.p>
        )}
      </AnimatePresence>

      <div className="mt-5 flex items-center gap-3" role="img" aria-label={`Fites: ${MILESTONES.map((m) => `${m} dies${after >= m ? ' aconseguida' : ''}`).join(', ')}`}>
        {MILESTONES.map((m, i) => {
          const got = after >= m
          return (
            <motion.span
              key={m}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: m === milestone ? [1, 1.25, 1] : 1, opacity: 1 }}
              transition={{ delay: 0.3 + i * 0.08 }}
              className={`num relative grid size-14 place-items-center rounded-full border-2 text-title ${got ? 'border-warn-ring bg-warn-soft text-ink' : 'border-dashed border-line text-muted'} ${m === next ? 'border-solid border-primary' : ''}`}
            >
              {m}
              {got && (
                <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-warn text-surface">
                  <Check size={16} strokeWidth={3.4} aria-hidden="true" />
                </span>
              )}
            </motion.span>
          )
        })}
      </div>

      {milestone && (
        <motion.button ref={doneRef} whileTap={TAP} onClick={onDone} className="mt-6 min-h-14 w-full rounded-full bg-primary text-title font-bold text-surface">
          Fet
        </motion.button>
      )}
    </div>
  )
}
