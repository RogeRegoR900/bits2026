import { CircleCheck, Coins, Plus, Zap, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useTargetScale } from '../core/prefs/prefs'
import { inertOutside } from '../ui/useModal'
import { useQuick } from './QuickContext'
import { TAP_ROUND } from '../ui/motion'

type Key = 'estic' | 'episodi' | 'despesa'

/** Accessos del +, d'esquerra a dreta. */
const ITEMS: { key: Key; label: string; icon: LucideIcon; bg: string; fg: string }[] = [
  { key: 'estic', label: 'Com estic', icon: CircleCheck, bg: 'var(--color-primary)', fg: 'var(--color-surface)' },
  { key: 'episodi', label: 'Episodi', icon: Zap, bg: 'var(--color-danger-soft)', fg: 'var(--color-danger)' },
  { key: 'despesa', label: 'Despesa', icon: Coins, bg: 'var(--color-surface)', fg: 'var(--color-ink)' },
]

/** Botó + (amb k = 1): dins la barra de 84 px, en sobresurt 24 i deixa lloc per al nom a sota. */
const SIZE = 72
const CENTER = 84 + 24 - SIZE / 2

/** Tres accessos en arc: 150°, 90° i 30°. Els ajuts es demanen des de Costos. Amb «Botons grans» tot creix (k). */
const pos = (i: number, k: number) => {
  const a = ((150 - i * 60) * Math.PI) / 180
  const R = 138 * k
  return { x: Math.cos(a) * R, y: -Math.sin(a) * R - 27 * k }
}

/** Botó + central, dins la barra i sobresortint-ne, amb el nom a sota. En obrir-lo surten els tres accessos en arc i el + gira fins a ×. */
export function RadialMenu() {
  const [open, setOpen] = useState(false)
  const quick = useQuick()
  const k = useTargetScale()
  const circle = useRef<HTMLDivElement>(null)
  const plus = useRef<HTMLButtonElement>(null)

  /** Tanca i deixa el focus al +, d'on s'ha obert. */
  const close = () => {
    setOpen(false)
    plus.current?.focus({ preventScroll: true })
  }

  // Obert, només es pot arribar al + i als tres accessos (i al vel, per tancar).
  useEffect(() => {
    if (!open || !circle.current) return
    const restore = inertOutside(circle.current)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      plus.current?.focus({ preventScroll: true })
    }
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('keydown', onKey)
      restore()
    }
  }, [open])

  const choose = (key: Key) => {
    // El focus passa al + abans d'obrir el full: en tancar-lo, hi torna.
    close()
    if (key === 'estic') quick.open({ kind: 'hub' })
    if (key === 'episodi') quick.open({ kind: 'symptom' })
    if (key === 'despesa') quick.open({ kind: 'expense' })
  }

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.button
            key="scrim"
            aria-label="Tanca el menú"
            tabIndex={-1}
            data-scrim
            className="fixed inset-0 -z-10 bg-scrim/60 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          />
        )}
      </AnimatePresence>

      <div ref={circle} style={{ bottom: `calc(${(CENTER - SIZE / 2) * k}px + env(safe-area-inset-bottom))`, width: SIZE * k, height: SIZE * k }} className="absolute left-1/2 -translate-x-1/2">
        {/* Primer al DOM: amb el teclat, del + es passa als accessos. */}
        <motion.button
          ref={plus}
          data-tour="plus"
          aria-label={open ? 'Tanca' : 'Afegeix'}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          whileTap={TAP_ROUND}
          className="relative grid size-full place-items-center rounded-full bg-primary text-surface shadow-lift"
        >
          <motion.span animate={{ rotate: open ? 45 : 0 }} transition={{ type: 'spring', stiffness: 320, damping: 20 }} className="grid">
            <Plus size={Math.round(33 * k)} strokeWidth={2.6} aria-hidden="true" />
          </motion.span>
          <span aria-hidden="true" className="absolute top-full mt-0.5 text-micro font-bold text-primary">
            {open ? 'Tanca' : 'Afegeix'}
          </span>
        </motion.button>
        <AnimatePresence>
          {open &&
            ITEMS.map((it, i) => {
              const p = pos(i, k)
              const Icon = it.icon
              // Surten de sota la pantalla: pugen de pressa i s'obren cap al costat una mica més a poc a poc (trajectòria en corba).
              const below = { x: p.x * 0.3, y: 130 * k, opacity: 0, scale: 0.6 }
              const delay = i * 0.07
              return (
                <motion.button
                  key={it.key}
                  data-tour="quick"
                  data-quick={it.key}
                  onClick={() => choose(it.key)}
                  className="absolute left-1/2 top-1/2 flex flex-col items-center gap-1.5 text-caption font-bold text-white"
                  style={{ width: 84 * k, marginLeft: -42 * k, marginTop: -30 * k, zIndex: ITEMS.length - i }}
                  initial={below}
                  animate={{ x: p.x, y: p.y, opacity: 1, scale: 1 }}
                  exit={{ ...below, transition: { duration: 0.24, ease: 'easeIn', delay: (ITEMS.length - 1 - i) * 0.03 } }}
                  transition={{
                    y: { type: 'spring', stiffness: 260, damping: 24, delay },
                    x: { type: 'spring', stiffness: 150, damping: 20, delay },
                    scale: { type: 'spring', stiffness: 260, damping: 22, delay },
                    opacity: { duration: 0.18, delay },
                  }}
                >
                  <span className="grid place-items-center rounded-full shadow-lift" style={{ width: 60 * k, height: 60 * k, background: it.bg, color: it.fg }}>
                    <Icon size={Math.round(28 * k)} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  {it.label}
                </motion.button>
              )
            })}
        </AnimatePresence>
      </div>
    </>
  )
}
