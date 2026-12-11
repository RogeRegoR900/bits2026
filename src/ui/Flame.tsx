import { motion, useReducedMotion } from 'motion/react'
import { usePrefs } from '../core/prefs/prefs'

/** Fueguito de la ratxa. Encès = avui ja has anotat; apagat = encara no (o ratxa a 0). */
export function Flame({ lit, size = 64 }: { lit: boolean; size?: number }) {
  const prefsReduce = usePrefs().reduceMotion
  const osReduce = useReducedMotion()
  const reduce = prefsReduce || osReduce
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      animate={lit && !reduce ? { scale: [1, 1.06, 1], rotate: [0, -2, 2, 0] } : { scale: 1 }}
      transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
    >
      <defs>
        <linearGradient id="flame-out" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ea580c" />
          <stop offset="1" stopColor="#fbbf24" />
        </linearGradient>
        <linearGradient id="flame-in" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="1" stopColor="#fffbeb" />
        </linearGradient>
      </defs>
      <path
        d="M32 4c2 10 14 16 14 32a14 14 0 0 1-28 0c0-6 3-10 6-13 0 5 2 7 4 8-1-9 1-19 4-27z"
        fill={lit ? 'url(#flame-out)' : 'none'}
        stroke={lit ? 'none' : 'currentColor'}
        strokeWidth="3"
        strokeLinejoin="round"
        opacity={lit ? 1 : 0.45}
      />
      <path d="M32 30c1 5 7 8 7 15a7 7 0 0 1-14 0c0-3 2-5 3-6 0 2 1 3 2 3-1-4 0-8 2-12z" fill={lit ? 'url(#flame-in)' : 'none'} stroke={lit ? 'none' : 'currentColor'} strokeWidth="2" opacity={lit ? 1 : 0.45} />
    </motion.svg>
  )
}
