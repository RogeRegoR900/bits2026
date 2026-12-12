import { motion } from 'motion/react'

/** Interruptor de debò (no una casella): 56 × 32 px dins d'una zona tàctil de 48 px. */
export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="grid min-h-12 min-w-14 shrink-0 place-items-center disabled:opacity-40"
    >
      <span className={`flex h-8 w-14 items-center rounded-full p-1 transition-colors ${on ? 'justify-end bg-primary' : 'justify-start bg-track'}`}>
        <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 36 }} className="size-6 rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.25)]" />
      </span>
    </button>
  )
}
