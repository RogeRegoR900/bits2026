import { ArrowLeft, Pointer, Square, Volume2, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'
import { setPrefs, usePrefs, type TextSize } from '../../core/prefs/prefs'
import { hasVoices, speak, stopSpeaking } from '../../core/speech/speech'
import { Segmented } from '../../ui/kit'
import { QuickPreview } from '../checkin/QuickSheets'
import { TAP, TAP_ROUND } from '../../ui/motion'
import { useCalm } from '../../ui/useCalm'
import { endTour, useTour, type Step } from './tour'

type Box = { top: number; left: number; width: number; height: number }

const PAD = 8
const GAP = 14

/** Rectangle que abraça tot el que respon al selector, amb una mica de marge. */
function measure(selector: string): Box | null {
  const boxes = [...document.querySelectorAll(selector)].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height)
  if (!boxes.length) return null
  const top = Math.max(4, Math.min(...boxes.map((r) => r.top)) - PAD)
  const left = Math.max(4, Math.min(...boxes.map((r) => r.left)) - PAD)
  const bottom = Math.min(innerHeight - 4, Math.max(...boxes.map((r) => r.bottom)) + PAD)
  const right = Math.min(innerWidth - 4, Math.max(...boxes.map((r) => r.right)) + PAD)
  return { top: Math.round(top), left: Math.round(left), width: Math.round(right - left), height: Math.round(bottom - top) }
}

/** Segueix el que s'il·lumina: les pantalles entren amb animació i els botons del + pugen des de baix. */
function useBox(selector?: string) {
  const [box, setBox] = useState<Box | null>(null)
  useEffect(() => {
    let frame = 0
    let found = false
    const tick = () => {
      const next = selector ? measure(selector) : null
      if (next && !found) {
        found = true
        // El primer cop, es porta a la vista (els botons de baix i de dalt ja hi són sempre).
        const el = document.querySelector(selector!)!
        if (!el.closest('nav, header')) el.scrollIntoView({ block: 'center' })
      }
      setBox((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next))
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [selector])
  return box
}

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
      aria-label={on ? 'Atura' : 'Escolta-ho'}
      className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-soft text-primary"
    >
      {on ? <Square size={18} fill="currentColor" aria-hidden="true" /> : <Volume2 size={22} strokeWidth={2.4} aria-hidden="true" />}
    </button>
  )
}

const SIZES: { key: TextSize; label: string; px: number }[] = [
  { key: 'S', label: 'Petita', px: 16 },
  { key: 'M', label: 'Mitjana', px: 20 },
  { key: 'L', label: 'Gran', px: 25 },
]

/** El full que s'obrirà, en petit, a l'espai que queda sobre la targeta. Si no n'hi ha prou, no surt. */
function Preview({ kind, bottom }: { kind: NonNullable<Step['preview']>; bottom: number }) {
  const area = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [{ space, full }, setSize] = useState({ space: 0, full: 0 })
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => setSize({ space: area.current!.clientHeight, full: content.current?.offsetHeight ?? 0 }))
    ro.observe(area.current!)
    if (content.current) ro.observe(content.current)
    return () => ro.disconnect()
  }, [space >= 140]) // eslint-disable-line react-hooks/exhaustive-deps
  const width = Math.min(innerWidth, 390)
  // Es fa tan petit com cal perquè hi càpiga sencer, però no tant que no es llegeixi: la resta queda tallada.
  const fit = full ? space / (full + 40) : 1
  const scale = Math.min(0.72, (innerWidth - 48) / width, Math.max(0.55, fit))
  return (
    <div ref={area} aria-hidden="true" inert className="pointer-events-none absolute inset-x-0 flex items-end justify-center" style={{ top: 'max(12px, env(safe-area-inset-top))', bottom }}>
      {space >= 140 && (
        <div className="overflow-hidden rounded-card bg-surface shadow-lift" style={{ width: width * scale, height: Math.min(space, full ? (full + 40) * scale : space) }}>
          <div className="origin-top-left overflow-hidden p-5 text-ink" style={{ width, maxHeight: space / scale, transform: `scale(${scale})` }}>
            <div ref={content} className="flow-root">
              <QuickPreview kind={kind} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function StepView({ step, at, total, go }: { step: Step; at: number; total: number; go: (to: number) => void }) {
  const { textSize } = usePrefs()
  const calm = useCalm()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const box = useBox(step.target)
  const card = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const [height, setHeight] = useState(220)
  const last = at === total - 1

  useEffect(() => {
    if (step.path && pathname !== step.path) navigate(step.path)
    // Només en entrar al pas: un toc pot canviar de pantalla abans de passar al següent.
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => next.current?.focus({ preventScroll: true }), [])

  // Tornant enrere a un botó del +, el menú ja és tancat: es torna a obrir.
  useEffect(() => {
    if (!step.menu) return
    const t = setTimeout(() => document.querySelector<HTMLButtonElement>('[data-tour="plus"][aria-expanded="false"]')?.click())
    return () => clearTimeout(t)
  }, [step])

  // En un pas de «toca», el toc fa la seva feina a l'app i el recorregut avança.
  useEffect(() => {
    if (!step.tap || !step.target) return
    const on = (e: MouseEvent) => {
      if ((e.target as Element).closest(step.target!)) setTimeout(() => go(at + 1), 0)
    }
    document.addEventListener('click', on)
    return () => document.removeEventListener('click', on)
  }, [step, at, go])

  useLayoutEffect(() => {
    const el = card.current!
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // La targeta va sota del que s'il·lumina; si no hi cap, a sobre; i si tampoc, a baix de tot.
  let top = Math.max(16, (innerHeight - height) / 2)
  if (box) {
    const below = box.top + box.height + GAP
    const above = box.top - GAP - height
    top = below + height <= innerHeight - 12 ? below : above >= 12 ? above : innerHeight - height - 12
  }

  const main = () => {
    const el = step.tap && step.target ? document.querySelector<HTMLElement>(step.target) : null
    if (el) el.click()
    else go(at + 1)
  }

  const glide = calm ? '' : 'transition-[top,left,width,height] duration-300 ease-out'
  return (
    <>
      {box ? (
        <>
          {/* Fora del forat no es pot tocar res; dins, només si cal tocar-ho. */}
          <div className="pointer-events-auto absolute inset-x-0 top-0" style={{ height: box.top }} />
          <div className="pointer-events-auto absolute inset-x-0 bottom-0" style={{ top: box.top + box.height }} />
          <div className="pointer-events-auto absolute left-0" style={{ top: box.top, height: box.height, width: box.left }} />
          <div className="pointer-events-auto absolute right-0" style={{ top: box.top, height: box.height, left: box.left + box.width }} />
          {!step.tap && <div className="pointer-events-auto absolute" style={box} />}
          <div aria-hidden="true" className={`pointer-events-none absolute rounded-card border-4 border-surface shadow-[0_0_0_200vmax_rgb(10_24_16/0.72)] ${glide}`} style={box}>
            {step.tap && <motion.span className="absolute -inset-2.5 rounded-card border-4 border-surface" animate={calm ? undefined : { scale: [1, 1.07, 1], opacity: [1, 0.3, 1] }} transition={{ duration: 1.3, repeat: Infinity }} />}
          </div>
        </>
      ) : (
        <div className="pointer-events-auto absolute inset-0 bg-[rgb(10_24_16/0.72)]" />
      )}

      {step.preview && box && <Preview kind={step.preview} bottom={innerHeight - top + 10} />}

      <div
        ref={card}
        className={`pointer-events-auto absolute inset-x-3 mx-auto max-h-[calc(100dvh-24px)] max-w-sm overflow-y-auto rounded-card bg-surface p-4 shadow-lift ${calm ? '' : 'transition-[top] duration-300 ease-out'}`}
        style={{ top }}
      >
        <div className="flex items-center gap-3">
          <div className="flex min-w-0 flex-1 gap-1" role="img" aria-label={`Pas ${at + 1} de ${total}`}>
            {total > 1 && Array.from({ length: total }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i <= at ? 'bg-primary' : 'bg-track'}`} />)}
          </div>
          <button type="button" onClick={() => go(total)} aria-label="Tanca el tutorial" className="grid size-12 shrink-0 place-items-center rounded-full bg-bg text-ink">
            <X size={22} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
        <div aria-live="polite">
          <h2 className="mt-1 text-headline leading-tight">{step.title}</h2>
          <p className="mt-1 text-body leading-snug">{step.text}</p>
        </div>
        {step.textSize && (
          <div className="mt-3">
            <Segmented
              label="Mida del text"
              value={textSize}
              onChange={(s) => setPrefs({ textSize: s })}
              options={SIZES.map((s) => ({ key: s.key, label: s.label, icon: <span className="block font-bold leading-none" style={{ fontSize: s.px }} aria-hidden="true">Aa</span> }))}
            />
          </div>
        )}
        <div className="mt-3 flex items-center gap-2">
          {at > 0 && (
            <motion.button type="button" whileTap={TAP_ROUND} onClick={() => go(at - 1)} aria-label="Enrere" className="grid size-14 shrink-0 place-items-center rounded-full bg-bg text-ink">
              <ArrowLeft size={22} strokeWidth={2.4} aria-hidden="true" />
            </motion.button>
          )}
          <Listen text={`${step.title}. ${step.text}`} />
          <motion.button
            ref={next}
            type="button"
            whileTap={TAP}
            onClick={main}
            className={`flex min-h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-full border-2 border-primary px-4 text-title font-bold ${step.tap ? 'bg-surface text-primary' : 'bg-primary text-surface'}`}
          >
            {step.tap && <Pointer size={22} strokeWidth={2.4} className="shrink-0" aria-hidden="true" />}
            {step.tap ? 'Toca’l' : last ? 'Fet' : 'Següent'}
          </motion.button>
        </div>
      </div>
    </>
  )
}

function Running({ steps }: { steps: Step[] }) {
  const [at, setAt] = useState(0)
  const go = useCallback(
    (to: number) => {
      stopSpeaking()
      // En sortir dels passos dels tres botons, es tanca el menú del +.
      if (steps[at].menu && !steps[to]?.menu) document.querySelector<HTMLButtonElement>('[data-tour="plus"][aria-expanded="true"]')?.click()
      if (to >= steps.length) endTour()
      else setAt(Math.max(0, to))
    },
    [steps, at],
  )
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && go(steps.length)
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [go, steps])
  return createPortal(
    // `data-scrim`: el menú del + deixa inert la resta de l'app, però no el tutorial.
    <div data-scrim role="dialog" aria-label="Tutorial" className="pointer-events-none fixed inset-0 z-[60]">
      <StepView key={at} step={steps[at]} at={at} total={steps.length} go={go} />
    </div>,
    document.body,
  )
}

/** Va dins del Layout: necessita el router per canviar de pantalla. */
export function Tour() {
  const steps = useTour()
  return steps ? <Running key={steps[0].title + steps.length} steps={steps} /> : null
}
