import { motion } from 'motion/react'
import { useState } from 'react'
import { NumPad } from './NumPad'

/** PIN de 4 xifres: quatre punts que s'omplen i el teclat gran. Si és incorrecte, tremola i ho diu amb paraules. */
export function PinPad({ onComplete, onTyping, error, errorText, busy }: { onComplete: (pin: string) => void; onTyping?: () => void; error?: boolean; errorText: string; busy?: boolean }) {
  const [pin, setPin] = useState('')
  return (
    <div className="w-full">
      <motion.div className="flex justify-center gap-4" animate={error ? { x: [0, -12, 12, -8, 8, 0] } : { x: 0 }} transition={{ duration: 0.4 }}>
        {[0, 1, 2, 3].map((i) => (
          <motion.span
            key={i}
            animate={{ scale: pin.length === i + 1 ? [1, 1.3, 1] : 1 }}
            className={`size-5 rounded-full border-2 ${error ? 'border-danger bg-danger' : i < pin.length ? 'border-primary bg-primary' : 'border-line'}`}
          />
        ))}
      </motion.div>
      <p className="sr-only" role="status">{`${pin.length} de 4 xifres`}</p>
      {/* L'error no pot ser només color i moviment. L'espai es reserva perquè el teclat no salti. */}
      <p className="my-2 min-h-11 text-center text-caption font-bold text-danger" role="alert">
        {error ? errorText : ''}
      </p>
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
