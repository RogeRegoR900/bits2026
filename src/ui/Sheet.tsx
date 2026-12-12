import { X } from 'lucide-react'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { stopSpeaking } from '../core/speech/speech'
import { Fit } from './kit'
import { ReadAloudButton } from './ReadAloud'
import { SHEET } from './motion'
import { landscapeFrame, useLandscape } from './landscape'
import { useModal } from './useModal'

/** Full inferior (amb el gràfic a pantalla completa, una targeta gran dins de la vista horitzontal): es tanca amb un toc fora, Escape, el botó o arrossegant la capçalera cap avall. Les animacions segueixen el MotionConfig de l'app. */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const drag = useDragControls()
  const land = useLandscape()

  useModal(open, wrapRef, closeRef, onClose)
  useEffect(() => {
    if (open) return () => stopSpeaking()
  }, [open])
  // Si el contingut canvia (títol nou) i el botó que tenia el focus desapareix, es torna a dins.
  useEffect(() => {
    if (open && !dialogRef.current?.contains(document.activeElement)) closeRef.current?.focus({ preventScroll: true })
  }, [open, title])

  // A <body>: així la resta de l'app pot quedar inert mentre el full és obert.
  return createPortal(
    <AnimatePresence>
      {open && (
        <div ref={wrapRef} className="fixed inset-0 z-50 flex items-end justify-center">
          <motion.button aria-label="Tanca" tabIndex={-1} className="absolute inset-0 bg-scrim/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <div className={land ? 'pointer-events-none flex items-center justify-center p-3' : 'contents'} style={land ? landscapeFrame(land) : undefined}>
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={land ? 'pointer-events-auto relative max-h-full w-full max-w-3xl overflow-y-auto rounded-[28px] bg-surface p-5 shadow-nav [&_.sticky]:static' : 'relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[28px] bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-nav'}
            initial={land ? { opacity: 0, scale: 0.94 } : { y: '100%' }}
            animate={land ? { opacity: 1, scale: 1 } : { y: 0 }}
            exit={land ? { opacity: 0, scale: 0.94 } : { y: '100%' }}
            transition={SHEET}
            drag={land ? false : 'y'}
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 1 }}
            onDragEnd={(_, i) => (i.offset.y > 120 || i.velocity.y > 600) && onClose()}
          >
            {/* Zona d'arrossegar: la nansa i tota l'amplada de dalt. En horitzontal no s'arrossega. */}
            {!land && (
              <div onPointerDown={(e) => drag.start(e)} className="-mx-5 -mt-5 cursor-grab touch-none pb-3 pt-3 active:cursor-grabbing" aria-hidden="true">
                <div className="mx-auto h-1.5 w-10 rounded-full bg-track" />
              </div>
            )}
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 onPointerDown={(e) => !land && drag.start(e)} className={`min-w-0 flex-1 text-headline ${land ? '' : 'touch-none'}`}>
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
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
