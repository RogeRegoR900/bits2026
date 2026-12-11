/** Nivell 1-5 dibuixat amb barres que creixen. El color acompanya, però el nombre de barres ja ho diu tot. */
export function LevelBars({ level, className = '' }: { level: number; className?: string }) {
  const color = level >= 4 ? 'var(--color-danger)' : level === 3 ? 'var(--color-warn-ring)' : 'var(--color-good)'
  return (
    <span className={`inline-flex h-7 items-end gap-1 ${className}`} aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="w-2 rounded-full" style={{ height: `${30 + i * 14}%`, background: i <= level ? color : 'var(--color-track)' }} />
      ))}
    </span>
  )
}
