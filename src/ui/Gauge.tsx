import { motion } from 'motion/react'
import { bandOf, type Band } from '../core/predictor'

export const BAND_COLOR: Record<Band, string> = {
  good: 'var(--color-good)',
  warn: 'var(--color-warn-ring)',
  bad: 'var(--color-danger)',
}
export const BAND_INK: Record<Band, string> = {
  good: 'var(--color-good)',
  warn: 'var(--color-warn)',
  bad: 'var(--color-danger)',
}

/** Número de benestar sobre 100 dins d'un semicercle que s'omple fins al valor (Pronòstic i enllaç per a amics). */
export function Gauge({ score, small = false }: { score: number; small?: boolean }) {
  const band = bandOf(score)
  const r = 64
  const len = Math.PI * r
  return (
    <div className={`relative mx-auto ${small ? 'h-[46px] w-[86px]' : 'h-[92px] w-[172px]'}`} role="img" aria-label={`Benestar ${score} de 100`}>
      <svg viewBox="0 0 172 92" className="absolute inset-0 size-full" aria-hidden="true">
        <path d={`M${86 - r} 84 A${r} ${r} 0 0 1 ${86 + r} 84`} fill="none" stroke="var(--color-track)" strokeWidth="12" strokeLinecap="round" />
        <motion.path
          d={`M${86 - r} 84 A${r} ${r} 0 0 1 ${86 + r} 84`}
          fill="none"
          stroke={BAND_COLOR[band]}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={len}
          initial={{ strokeDashoffset: len }}
          animate={{ strokeDashoffset: len * (1 - score / 100) }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />
      </svg>
      <motion.span
        key={score}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className={`num absolute inset-x-0 bottom-0 text-center leading-none ${small ? 'text-headline' : 'text-[52px]'}`}
        style={{ color: BAND_INK[band] }}
      >
        {score}
      </motion.span>
    </div>
  )
}
