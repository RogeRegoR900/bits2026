import { Delete } from 'lucide-react'
import { motion } from 'motion/react'
import { TAP_ROUND } from './motion'

/**
 * Teclat numèric gran (tecles de 56 px): més ràpid i fiable que el teclat del mòbil
 * per a persones amb tremolor. `value` és un text ("12,5") per poder escriure la coma.
 */
export function NumPad({ value, onChange, decimals = true, max = 99999, compact }: { value: string; onChange: (v: string) => void; decimals?: boolean; max?: number; compact?: boolean }) {
  const press = (k: string) => {
    if (k === 'del') return onChange(value.slice(0, -1))
    if (k === ',') {
      if (!decimals || value.includes(',')) return
      return onChange((value || '0') + ',')
    }
    const next = value === '0' ? k : value + k
    const [, dec] = next.split(',')
    if (dec && dec.length > 2) return
    if (parseAmount(next) > max) return
    onChange(next)
  }
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', decimals ? ',' : '', '0', 'del']
  return (
    <div className="grid grid-cols-3 gap-2" role="group" aria-label="Teclat numèric">
      {keys.map((k, i) =>
        k === '' ? (
          <span key={i} />
        ) : (
          <motion.button
            key={k}
            type="button"
            whileTap={TAP_ROUND}
            onClick={() => press(k)}
            aria-label={k === 'del' ? 'Esborra' : k === ',' ? 'Coma' : k}
            className={`num grid place-items-center rounded-inner bg-bg text-headline text-ink ${compact ? 'h-12' : 'h-14'}`}
          >
            {k === 'del' ? <Delete size={22} strokeWidth={2.2} aria-hidden="true" /> : k}
          </motion.button>
        ),
      )}
    </div>
  )
}

export const parseAmount = (v: string) => Number((v || '0').replace(',', '.')) || 0
export const formatInput = (v: string) => (v ? v : '0')
