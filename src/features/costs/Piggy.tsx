import { motion, useReducedMotion } from 'motion/react'
import { useId } from 'react'

/**
 * Guardiola: dins hi ha tot el que has pagat. La part verda és el que ja t'han tornat els ajuts;
 * la part coral, el que encara no t'han tornat. Les monedes cauen per la ranura en obrir la pantalla
 * (i cada cop que canvia la xifra, amb `drop`).
 */
export function Piggy({ total, recovered, drop }: { total: number; recovered: number; drop: number }) {
  const id = useId().replace(/:/g, '')
  const reduce = useReducedMotion()
  const r = total > 0 ? Math.min(1, recovered / total) : 0
  // L'interior va de y=46 (dalt) a y=150 (baix): 104 px d'alçada.
  const fillTop = 54
  const H = 150 - fillTop
  const greenH = H * r
  return (
    <svg viewBox="0 0 220 170" className="h-auto w-full max-w-[240px]" role="img" aria-label={`Guardiola: ${Math.round(r * 100)} % recuperat`}>
      <defs>
        <clipPath id={`body-${id}`}>
          <path d="M40 98c0-34 30-58 72-58 30 0 54 12 66 30h10c6 0 10 4 10 10v20c0 6-4 10-10 10h-9c-5 14-15 25-29 32v14H133v-9c-7 1-14 2-21 2s-14-1-21-2v9H74v-15C52 132 40 116 40 98Z" />
        </clipPath>
      </defs>
      {/* cos (fons) */}
      <path d="M40 98c0-34 30-58 72-58 30 0 54 12 66 30h10c6 0 10 4 10 10v20c0 6-4 10-10 10h-9c-5 14-15 25-29 32v14H133v-9c-7 1-14 2-21 2s-14-1-21-2v9H74v-15C52 132 40 116 40 98Z" fill="var(--color-surface)" />
      <g clipPath={`url(#body-${id})`}>
        <motion.rect
          x="30"
          width="180"
          fill="var(--color-danger-soft)"
          initial={reduce ? false : { y: 160, height: 0 }}
          animate={{ y: fillTop, height: H + 20 }}
          transition={{ duration: 1, ease: 'easeOut' }}
        />
        <motion.rect
          x="30"
          width="180"
          fill="var(--color-good-soft)"
          initial={reduce ? false : { y: 160, height: 0 }}
          animate={{ y: 150 - greenH, height: greenH + 20 }}
          transition={{ duration: 1, delay: 0.4, ease: 'easeOut' }}
        />
        {/* línia de nivell */}
        <motion.line x1="30" x2="210" stroke="var(--color-good)" strokeWidth="2" strokeDasharray="4 4" initial={false} animate={{ y1: 150 - greenH, y2: 150 - greenH }} opacity={r > 0.02 && r < 0.98 ? 0.7 : 0} />
      </g>
      {/* contorn */}
      <path
        d="M40 98c0-34 30-58 72-58 30 0 54 12 66 30h10c6 0 10 4 10 10v20c0 6-4 10-10 10h-9c-5 14-15 25-29 32v14H133v-9c-7 1-14 2-21 2s-14-1-21-2v9H74v-15C52 132 40 116 40 98Z"
        fill="none"
        stroke="var(--color-ink)"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      {/* orella, ull, cua, ranura */}
      <path d="M86 46 92 24l18 20" fill="var(--color-surface)" stroke="var(--color-ink)" strokeWidth="5" strokeLinejoin="round" />
      <circle cx="160" cy="78" r="5" fill="var(--color-ink)" />
      <path d="M40 92c-10 0-16-6-14-13 2-6 10-5 10 1" fill="none" stroke="var(--color-ink)" strokeWidth="5" strokeLinecap="round" />
      <rect x="98" y="36" width="34" height="9" rx="4.5" fill="var(--color-ink)" />
      {/* monedes que cauen */}
      {!reduce &&
        [0, 1, 2, 3].map((i) => (
          <motion.g key={`${drop}-${i}`} initial={{ y: -60, opacity: 0 }} animate={{ y: [-60, 30], opacity: [0, 1, 1, 0] }} transition={{ duration: 0.7, delay: 0.25 + i * 0.22, ease: 'easeIn' }}>
            <ellipse cx="115" cy="10" rx="12" ry="12" fill="#ffb347" stroke="#c77d14" strokeWidth="3" />
            <path d="M115 4v12" stroke="#c77d14" strokeWidth="3" strokeLinecap="round" />
          </motion.g>
        ))}
    </svg>
  )
}
