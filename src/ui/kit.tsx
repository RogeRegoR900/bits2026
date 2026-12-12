import { ChevronRight, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

/*
 * Peces comunes de Clariana (12/12). Totes les pantalles les fan servir perquè l'app parli un
 * sol llenguatge: mateixes mides, mateixos radis, mateixos llocs per a cada cosa.
 *
 *  - Targeta: rounded-card, bg-surface, shadow-soft. Dins, peces amb rounded-inner.
 *  - Fila: 64 px d'alt, icona de 48 a l'esquerra, títol + una línia de detall, control a la dreta.
 *  - Icones: 16 (dins de text), 22 (per defecte), 28 (destacades).
 *  - Text: micro · caption · body · title · headline · display (vegeu index.css).
 *  - Tocs: 48 px; acció principal, 56 px.
 */

export const CARD = 'rounded-card bg-surface shadow-soft'
/** Títol de secció: el mateix a totes les pantalles. */
export const SECTION_TITLE = 'mb-2 px-1 text-title font-bold text-ink'

/** Bombolla d'icona de 48 px. */
export function IconBubble({ icon: Icon, tone = 'primary' }: { icon: LucideIcon; tone?: 'primary' | 'danger' | 'muted' }) {
  const c = tone === 'danger' ? 'bg-danger-soft text-danger' : tone === 'muted' ? 'bg-bg text-muted' : 'bg-primary-soft text-primary'
  return (
    <span className={`grid size-12 shrink-0 place-items-center rounded-full ${c}`}>
      <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
    </span>
  )
}

/** Grup amb títol petit a sobre i una targeta amb files separades per una línia. */
export function Group({ title, children, footer }: { title?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section>
      {title && <h2 className={SECTION_TITLE}>{title}</h2>}
      <div className={`${CARD} divide-y divide-line px-4`}>{children}</div>
      {footer && <p className="mt-2 px-1 text-caption text-muted">{footer}</p>}
    </section>
  )
}

/**
 * Fila d'ajust: sempre 64 px, el títol en una línia i el detall en una altra (es retallen si no
 * hi caben), i el control a la dreta. Amb `onClick` o `to` tota la fila és un botó amb fletxa.
 */
export function Row({
  icon,
  title,
  sub,
  trailing,
  onClick,
  to,
  tone,
}: {
  icon: LucideIcon
  title: string
  sub?: string
  trailing?: ReactNode
  onClick?: () => void
  to?: string
  tone?: 'danger'
}) {
  const body = (
    <>
      <IconBubble icon={icon} tone={tone === 'danger' ? 'danger' : 'primary'} />
      <span className="min-w-0 flex-1 text-left">
        <span className={`block truncate text-body font-bold ${tone === 'danger' ? 'text-danger' : 'text-ink'}`}>{title}</span>
        {sub && <span className="block truncate text-caption text-muted">{sub}</span>}
      </span>
      {trailing}
      {(onClick || to) && !trailing && <ChevronRight size={22} strokeWidth={2.4} className="shrink-0 text-muted" aria-hidden="true" />}
    </>
  )
  const cls = 'flex min-h-16 w-full items-center gap-3 py-2'
  if (to)
    return (
      <Link to={to} className={cls}>
        {body}
      </Link>
    )
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cls}>
        {body}
      </button>
    )
  return <div className={cls}>{body}</div>
}

/** Control segmentat: columnes iguals, cadascuna amb icona i nom. Una sola manera de triar entre poques opcions. */
export function Segmented<T extends string>({ value, options, onChange, label, cols }: { value: T; options: { key: T; label: string; icon?: ReactNode; font?: string }[]; onChange: (v: T) => void; label: string; cols?: number }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-1 rounded-card bg-track p-1" style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const on = o.key === value
        return (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.key)}
            className={`relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-[20px] px-1 text-caption font-bold ${on ? 'text-ink' : 'text-muted'}`}
          >
            {on && <motion.span layoutId={`seg-${label}`} className="absolute inset-0 rounded-[20px] bg-surface shadow-soft" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
            {o.icon && <span className="relative grid h-7 place-items-center">{o.icon}</span>}
            <span className="relative max-w-full truncate leading-tight" style={o.font ? { fontFamily: o.font } : undefined}>{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * Targeta de xifra: alçada fixa, icona a dalt, xifra gran i una línia de nom. El que vingui de més
 * (una diferència, una fletxa) va a la cantonada de dalt a la dreta, mai sota el text.
 */
export function StatTile({ icon, value, label, corner, to }: { icon: LucideIcon | ReactNode; value: ReactNode; label: string; corner?: ReactNode; to?: string }) {
  const Icon = typeof icon === 'function' || (typeof icon === 'object' && icon !== null && 'render' in icon) ? (icon as LucideIcon) : null
  const body = (
    <>
      <span className="flex h-7 items-center justify-between">
        {Icon ? <Icon size={22} strokeWidth={2.2} className="text-primary" aria-hidden="true" /> : (icon as ReactNode)}
        {corner ?? (to && <ChevronRight size={22} strokeWidth={2.4} className="text-muted" aria-hidden="true" />)}
      </span>
      <span className="num mt-1 block truncate text-headline text-ink">{value}</span>
      <span className="block truncate text-caption text-muted">{label}</span>
    </>
  )
  const cls = `${CARD} block h-[7.25rem] min-w-0 p-4`
  return to ? (
    <Link to={to} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

/** Botó principal (56 px, ple) i secundari (56 px, vora). */
export function Button({ children, onClick, kind = 'primary', icon: Icon, disabled, type = 'button' }: { children: ReactNode; onClick?: () => void; kind?: 'primary' | 'secondary' | 'danger' | 'quiet'; icon?: LucideIcon; disabled?: boolean; type?: 'button' | 'submit' }) {
  const c = {
    primary: 'bg-primary text-white',
    secondary: 'border-2 border-primary bg-surface text-primary',
    danger: 'bg-danger text-white',
    quiet: 'bg-bg text-ink',
  }[kind]
  return (
    <button type={type} disabled={disabled} onClick={onClick} className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-full px-5 text-body font-bold disabled:opacity-40 ${c}`}>
      {Icon && <Icon size={22} strokeWidth={2.4} aria-hidden="true" />}
      {children}
    </button>
  )
}
