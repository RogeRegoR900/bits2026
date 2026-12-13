import { CircleHelp, SlidersHorizontal } from 'lucide-react'
import { motion, MotionConfig } from 'motion/react'
import { usePrefs } from '../../core/prefs/prefs'
import { TAP } from '../../ui/motion'

/** Després de la Benvinguda: la persona decideix si el vol veure ara. */
export function TutorialOffer({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  const { name, reduceMotion } = usePrefs()
  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-[calc(env(safe-area-inset-top)+16px)]">
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 16 }} className="grid size-36 place-items-center rounded-full bg-primary-soft text-primary">
            <CircleHelp size={72} strokeWidth={1.8} aria-hidden="true" />
          </motion.span>
          <h1 className="mt-6 text-headline leading-tight [overflow-wrap:anywhere]">{name.trim() ? `${name.trim()}, vols aprendre com funciona?` : 'Vols aprendre com funciona?'}</h1>
          <p className="mt-3 text-body text-muted">T’ho ensenyo a la mateixa app. Són un parell de minuts.</p>
          <p className="mt-2 flex items-center gap-2 text-body text-muted">
            <SlidersHorizontal size={22} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />
            Sempre el trobaràs a Ajustos.
          </p>
        </div>
        <div className="mt-6 space-y-2">
          <motion.button whileTap={TAP} onClick={onYes} className="flex min-h-14 w-full items-center justify-center rounded-full bg-primary px-6 text-title font-bold text-surface shadow-soft">
            Sí, ensenya-m’ho
          </motion.button>
          <button onClick={onNo} className="flex min-h-14 w-full items-center justify-center rounded-full text-body font-bold text-primary">
            Ara no
          </button>
        </div>
      </main>
    </MotionConfig>
  )
}
