import { LockKeyhole } from 'lucide-react'
import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { loadKey, unlock } from '../core/crypto/keys'
import { PinPad } from '../ui/PinPad'

/**
 * Porta d'entrada: sense la clau de dades no es pot llegir res. Sense PIN s'obre sola;
 * amb PIN, es demana. Tres intents fallits seguits fan esperar 30 s.
 */
/** Pàgines públiques que no llegeixen dades del dispositiu: un amic que hi entri no ha de veure el PIN. */
const PUBLIC = ['/compartit', '/panell']

export function Gate({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(() => loadKey() || PUBLIC.some((p) => location.pathname.startsWith(p)))
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  if (open) return <>{children}</>
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-6 px-6">
      <motion.span initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="grid size-20 place-items-center rounded-full bg-primary-soft text-primary">
        <LockKeyhole size={36} strokeWidth={2.2} aria-hidden="true" />
      </motion.span>
      <h1 className="text-headline">Clariana</h1>
      <PinPad
        error={error}
        errorText="PIN incorrecte. Torna-ho a provar."
        busy={busy}
        onComplete={async (pin) => {
          setBusy(true)
          const ok = await unlock(pin)
          setBusy(false)
          if (ok) setOpen(true)
          else setError(true)
        }}
        onTyping={() => setError(false)}
      />
    </main>
  )
}
