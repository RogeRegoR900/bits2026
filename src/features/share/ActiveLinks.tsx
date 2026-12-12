import { CalendarCheck, Link2, Pencil, Radio, Shapes } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import type { ActiveLink } from '../../core/share/activeLinks'
import { untilShort, viewText } from './labels'

/** Els enllaços que encara funcionen: cadascun es pot tornar a compartir o editar (i, des d'allà, aturar). */
export function ActiveLinks({ links, onEdit, onShare }: { links: ActiveLink[]; onEdit: (l: ActiveLink) => void; onShare: (l: ActiveLink) => void }) {
  const btn = 'grid size-12 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft'
  return (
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
              <button onClick={() => onShare(l)} aria-label={`Comparteix l’enllaç ${name}`} className={btn}>
                <Link2 size={22} strokeWidth={2.4} aria-hidden="true" />
              </button>
              <button onClick={() => onEdit(l)} aria-label={`Edita l’enllaç ${name}`} className={btn}>
                <Pencil size={22} strokeWidth={2.4} aria-hidden="true" />
              </button>
            </motion.li>
          )
        })}
      </AnimatePresence>
    </ul>
  )
}
