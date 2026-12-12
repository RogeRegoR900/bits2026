import { CircleCheck, Coins, Plus, Zap, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTargetScale } from '../core/prefs/prefs'
import { useQuick } from './QuickContext'

type Key = 'estic' | 'episodi' | 'despesa'

/** Accessos del +, d'esquerra a dreta: Com estic queda a la dreta, a prop del polze. */
const ITEMS: { key: Key; label: string; icon: LucideIcon; bg: string; fg: string }[] = [
  { key: 'despesa', label: 'Despesa', icon: Coins, bg: 'var(--color-surface)', fg: 'var(--color-ink)' },
  { key: 'episodi', label: 'Episodi', icon: Zap, bg: 'var(--color-danger-soft)', fg: 'var(--color-danger)' },
  { key: 'estic', label: 'Com estic', icon: CircleCheck, bg: 'var(--color-primary)', fg: '#fff' },
]

/** Tres accessos en arc: 150°, 90° i 30°. Els ajuts es demanen des de Costos. Amb «Botons grans» tot creix (k). */
const pos = (i: number, k: number) => {
  const a = ((150 - i * 60) * Math.PI) / 180
  const R = 138 * k
  return { x: Math.cos(a) * R, y: -Math.sin(a) * R - 14 * k }
}

/** Botó + central dins del seu semicercle. En obrir-lo surten els tres accessos en arc i el + gira fins a ×. */
export function RadialMenu() {
  const [open, setOpen] = useState(false)
  const quick = useQuick()
  const k = useTargetScale()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [open])

  const choose = (key: Key) => {
    setOpen(false)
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
            className="fixed inset-0 -z-10 bg-ink/45"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* El cercle del color del fons fa el "semicercle retallat" de la barra. */}
      <div style={{ bottom: `calc(${40 * k}px + env(safe-area-inset-bottom))`, width: 90 * k, height: 90 * k }} className="absolute left-1/2 grid -translate-x-1/2 place-items-center rounded-full bg-bg">
        <AnimatePresence>
          {open &&
            ITEMS.map((it, i) => {
              const p = pos(i, k)
              const Icon = it.icon
              return (
                <motion.button
                  key={it.key}
                  onClick={() => choose(it.key)}
                  className="absolute left-1/2 top-1/2 flex flex-col items-center gap-1.5 text-caption font-bold text-white"
                  style={{ width: 84 * k, marginLeft: -42 * k, marginTop: -30 * k, zIndex: ITEMS.length - i }}
                  initial={{ x: 0, y: 0, opacity: 0, scale: 0.3 }}
                  animate={{ x: p.x, y: p.y, opacity: 1, scale: 1 }}
                  exit={{ x: 0, y: 0, opacity: 0, scale: 0.3, transition: { duration: 0.15 } }}
                  transition={{ type: 'spring', stiffness: 460, damping: 28, delay: i * 0.035 }}
                >
                  <span className="grid place-items-center rounded-full shadow-[0_6px_16px_rgb(0_0_0/0.18)]" style={{ width: 60 * k, height: 60 * k, background: it.bg, color: it.fg }}>
                    <Icon size={Math.round(28 * k)} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  {it.label}
                </motion.button>
              )
            })}
        </AnimatePresence>
        <motion.button
          aria-label={open ? 'Tanca' : 'Afegeix'}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          whileTap={{ scale: 0.92 }}
          style={{ width: 70 * k, height: 70 * k }}
          className="relative grid place-items-center rounded-full bg-primary text-white shadow-[0_8px_20px_rgb(47_122_79/0.35)]"
        >
          <motion.span animate={{ rotate: open ? 45 : 0 }} transition={{ type: 'spring', stiffness: 320, damping: 20 }} className="grid">
            <Plus size={Math.round(28 * k)} strokeWidth={2.6} aria-hidden="true" />
          </motion.span>
        </motion.button>
      </div>
    </>
  )
}
