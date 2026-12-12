import { motion } from 'motion/react'
import { useState } from 'react'
import { NumPad } from './NumPad'

/** PIN de 4 xifres: quatre punts que s'omplen i el teclat gran. Tremola si és incorrecte. */
export function PinPad({ onComplete, onTyping, error, busy }: { onComplete: (pin: string) => void; onTyping?: () => void; error?: boolean; busy?: boolean }) {
  const [pin, setPin] = useState('')
  return (
    <div className="w-full">
      <motion.div className="mb-6 flex justify-center gap-4" animate={error ? { x: [0, -12, 12, -8, 8, 0] } : { x: 0 }} transition={{ duration: 0.4 }} aria-live="polite" aria-label={`${pin.length} de 4 xifres`}>
        {[0, 1, 2, 3].map((i) => (
          <motion.span
            key={i}
            animate={{ scale: pin.length === i + 1 ? [1, 1.3, 1] : 1 }}
            className={`size-5 rounded-full border-2 ${error ? 'border-danger bg-danger' : i < pin.length ? 'border-primary bg-primary' : 'border-line'}`}
          />
        ))}
      </motion.div>
      <div className={busy ? 'pointer-events-none opacity-50' : ''}>
        <NumPad
          value={pin}
          decimals={false}
          onChange={(v) => {
            if (v.length > 4) return
            onTyping?.()
            setPin(v)
            if (v.length === 4) {
              onComplete(v)
              setTimeout(() => setPin(''), 350)
            }
          }}
        />
      </div>
    </div>
  )
}
