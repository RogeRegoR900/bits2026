import { Flame as FlameIcon } from 'lucide-react'
import { motion } from 'motion/react'

/** Foc de la ratxa, pla i sense degradats. Encès = avui ja has anotat alguna cosa. */
export function Flame({ lit, size = 28 }: { lit: boolean; size?: number }) {
  return (
    <motion.span
      className="grid"
      animate={lit ? { scale: [1, 1.08, 1], rotate: [0, -3, 3, 0] } : { scale: 1 }}
      transition={lit ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } : undefined}
      aria-hidden="true"
    >
      <FlameIcon size={size} strokeWidth={2.2} fill={lit ? 'var(--color-warn-ring)' : 'none'} color={lit ? 'var(--color-warn)' : 'var(--color-muted)'} />
    </motion.span>
  )
}
