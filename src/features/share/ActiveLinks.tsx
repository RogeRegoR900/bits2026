import { CalendarCheck, Info, Pencil, Radio, Shapes, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { stopLink, type ActiveLink } from '../../core/share/activeLinks'
import { untilShort, viewText } from './labels'

/** Els enllaços que encara funcionen: cadascun es pot editar o aturar. */
export function ActiveLinks({ links, onEdit }: { links: ActiveLink[]; onEdit: (l: ActiveLink) => void }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
        <AnimatePresence initial={false}>
          {links.map((l) => {
            const Icon = l.d ? CalendarCheck : Radio
            const name = l.label || 'Sense nom'
            return (
              <motion.li key={l.id} layout exit={{ opacity: 0, x: -24 }} className="flex items-center gap-2 rounded-card bg-bg p-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-bold text-ink">{name}</span>
                  <span className="flex items-center gap-1.5 text-caption text-muted">
                    <Icon size={16} strokeWidth={2.4} className="shrink-0" aria-hidden="true" />
                    {viewText(l.s, l.d)}
                    {l.k && <Shapes size={16} strokeWidth={2.4} className="shrink-0" aria-label="amb causes" />}
                  </span>
                  <span className="block text-caption text-muted">{untilShort(l.x)}</span>
                </span>
                <button onClick={() => onEdit(l)} aria-label={`Edita l’enllaç ${name}`} className="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft">
                  <Pencil size={22} strokeWidth={2.4} aria-hidden="true" />
                </button>
                <button onClick={() => stopLink(l.id)} aria-label={`Treu l’enllaç ${name}`} className="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-danger shadow-soft">
                  <X size={22} strokeWidth={2.8} aria-hidden="true" />
                </button>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
      {/* Sense servidor no es pot revocar de debò: cal dir-ho aquí, al costat del botó. */}
      <p className="flex gap-2 text-caption leading-snug text-muted">
        <Info size={20} strokeWidth={2.4} className="shrink-0" aria-hidden="true" />
        Si el treus, desapareix d’aquí, però qui ja el té el pot obrir fins que caduqui.
      </p>
    </div>
  )
}
