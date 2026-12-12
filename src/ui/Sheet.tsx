import { X } from 'lucide-react'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { stopSpeaking } from '../core/speech/speech'
import { Fit } from './kit'
import { ReadAloudButton } from './ReadAloud'

/** Full inferior: es tanca amb un toc fora, Escape, el botó o arrossegant la capçalera cap avall. Les animacions segueixen el MotionConfig de l'app. */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const drag = useDragControls()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', onKey)
    closeRef.current?.focus()
    return () => (removeEventListener('keydown', onKey), stopSpeaking())
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <motion.button aria-label="Tanca" tabIndex={-1} className="absolute inset-0 bg-scrim/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[28px] bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-nav"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            drag="y"
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 1 }}
            onDragEnd={(_, i) => (i.offset.y > 120 || i.velocity.y > 600) && onClose()}
          >
            {/* Zona d'arrossegar: la nansa i tota l'amplada de dalt. */}
            <div onPointerDown={(e) => drag.start(e)} className="-mx-5 -mt-5 cursor-grab touch-none pb-3 pt-3 active:cursor-grabbing" aria-hidden="true">
              <div className="mx-auto h-1.5 w-10 rounded-full bg-track" />
            </div>
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 onPointerDown={(e) => drag.start(e)} className="min-w-0 flex-1 touch-none text-headline">
                <Fit>{title}</Fit>
              </h2>
              <ReadAloudButton flat />
              <button ref={closeRef} onClick={onClose} className="grid size-12 shrink-0 place-items-center rounded-full bg-bg text-ink" aria-label="Tanca">
                <X size={22} strokeWidth={2.4} aria-hidden="true" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
