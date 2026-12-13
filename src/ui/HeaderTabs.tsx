import { motion } from 'motion/react'
import { GLIDE } from './motion'

/** Selector de la capçalera (Avui · Demà · Setmana, Diari · Costos): la mateixa pastilla que llisca. */
export function HeaderTabs<T extends string>({ label, tabs, value, onPick }: { label: string; tabs: { key: T; label: string }[]; value: T; onPick: (v: T) => void }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-0.5 rounded-card bg-track p-1">
      {tabs.map((t) => {
        const on = t.key === value
        return (
          <button key={t.key} role="tab" data-tab={t.key} aria-selected={on} onClick={() => onPick(t.key)} className={`relative min-h-10 rounded-card px-3 text-caption font-bold ${on ? 'text-ink' : 'text-muted'}`}>
            {on && <motion.span layoutId={`tab-${label}`} className="absolute inset-0 rounded-seg bg-surface shadow-soft" transition={GLIDE} />}
            <span className="relative whitespace-nowrap">{t.label}</span>
          </button>
        )
      })}
    </div>
  )
}
