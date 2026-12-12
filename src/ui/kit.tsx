import { Check, ChevronDown, ChevronRight, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router'
import { GLIDE } from './motion'

/*
 * Peces comunes de Clariana (12/12). Totes les pantalles les fan servir perquè l'app parli un
 * sol llenguatge: mateixes mides, mateixos radis, mateixos llocs per a cada cosa.
 *
 *  - Targeta: rounded-card, bg-surface, shadow-soft. Dins, peces amb rounded-inner.
 *  - Fila: 64 px d'alt (creix si el text no hi cap), icona de 48 a l'esquerra, títol + detall, control a la dreta.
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
export function Group({ title, aside, children, footer }: { title?: string; /** A la dreta del títol (p. ex. «Desat»). */ aside?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <section>
      {title && aside ? (
        <div className="flex items-center justify-between gap-3">
          <h2 className={SECTION_TITLE}>{title}</h2>
          {aside}
        </div>
      ) : (
        title && <h2 className={SECTION_TITLE}>{title}</h2>
      )}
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
  oneLine,
}: {
  icon: LucideIcon
  title: string
  sub?: string
  /** El detall en una sola línia (es retalla si no hi cap). */
  oneLine?: boolean
  trailing?: ReactNode
  onClick?: () => void
  to?: string
  tone?: 'danger'
}) {
  const body = (
    <>
      <IconBubble icon={icon} tone={tone === 'danger' ? 'danger' : 'primary'} />
      <span className="min-w-0 flex-1 text-left">
        <span className={`block text-body leading-snug font-bold [overflow-wrap:anywhere] ${tone === 'danger' ? 'text-danger' : 'text-ink'}`}>{title}</span>
        {sub && <span className={`block text-caption text-muted ${oneLine ? 'truncate' : ''}`}>{sub}</span>}
      </span>
      {trailing}
      {(onClick || to) && !trailing && <ChevronRight size={22} strokeWidth={2.4} className="shrink-0 text-muted" aria-hidden="true" />}
    </>
  )
  const cls = 'flex min-h-16 w-full items-center gap-[min(0.75rem,12px)] py-2'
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

/**
 * Desplegable dins d'un grup: una fila amb el valor triat a la dreta; en tocar-la s'obre la llista
 * just a sota (sense full ni finestra nova) i en triar es torna a tancar.
 */
export function Dropdown<T extends string>({ icon, title, value, options, onChange }: { icon: LucideIcon; title: string; value: T; options: { key: T; label: string; style?: CSSProperties; icon?: ReactNode; /** Per a què serveix, entre parèntesis a la dreta. */ hint?: string }[]; onChange: (v: T) => void }) {
  const [open, setOpen] = useState(false)
  const current = options.find((o) => o.key === value) ?? options[0]
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex min-h-16 w-full items-center gap-3 py-2 text-left">
        <IconBubble icon={icon} />
        {/* Si el títol i el valor no caben de costat (text gran, lletra ampla), el valor baixa a sota. */}
        <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="text-body font-bold text-ink [overflow-wrap:anywhere]">{title}</span>
          <span className="flex min-w-0 max-w-full items-center gap-2 text-body font-bold text-primary" style={current.style}>
            {current.icon}
            <span className="[overflow-wrap:anywhere]">{current.label}</span>
          </span>
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="shrink-0 text-muted">
          <ChevronDown size={22} strokeWidth={2.4} aria-hidden="true" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul role="listbox" aria-label={title} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            {options.map((o) => {
              const on = o.key === value
              return (
                <li key={o.key} role="option" aria-selected={on}>
                  <button
                    type="button"
                    onClick={() => (onChange(o.key), setOpen(false))}
                    className={`mb-2 flex min-h-14 w-full items-center gap-3 rounded-inner px-4 text-left text-title font-bold ${on ? 'bg-primary-soft text-ink' : 'bg-bg text-ink'}`}
                    style={o.style}
                  >
                    {o.icon}
                    <span className="flex-1">{o.label}</span>
                    {o.hint && <span className="shrink-0 font-sans text-caption font-normal text-muted">({o.hint})</span>}
                    {on && <Check size={22} strokeWidth={3} className="shrink-0 text-primary" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Control segmentat: columnes iguals, cadascuna amb icona i nom. Una sola manera de triar entre poques opcions. */
export function Segmented<T extends string>({ value, options, onChange, label, cols, compact }: { value: T; options: { key: T; label: string; icon?: ReactNode; font?: string }[]; onChange: (v: T) => void; label: string; cols?: number; /** Una sola línia de 48 px, amb la icona al costat del nom. */ compact?: boolean }) {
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
            className={`relative flex items-center justify-center rounded-seg px-1 text-caption font-bold ${compact ? 'min-h-12 gap-1.5' : 'min-h-16 flex-col gap-1'} ${on ? 'text-ink' : 'text-muted'}`}
          >
            {on && <motion.span layoutId={`seg-${label}`} className="absolute inset-0 rounded-seg bg-surface shadow-soft" transition={GLIDE} />}
            {o.icon && <span className="relative grid h-7 place-items-center">{o.icon}</span>}
            <span className="relative line-clamp-2 max-w-full text-center leading-tight [overflow-wrap:anywhere]" style={o.font ? { fontFamily: o.font } : undefined}>{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * Com `Fit`, però per a un grup: tots els textos marcats amb `data-fit` dins de `ref` agafen la mateixa mida,
 * la que fa cabre el més llarg. Així botons iguals tenen la lletra igual.
 */
export function useFitGroup<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    const fit = () => {
      const els = [...box.querySelectorAll<HTMLElement>('[data-fit]')]
      els.forEach((el) => (el.style.fontSize = ''))
      // Només el contingut: el padding no s'encongeix amb la lletra.
      const pad = (el: HTMLElement) => parseFloat(getComputedStyle(el).paddingLeft) + parseFloat(getComputedStyle(el).paddingRight)
      const k = Math.min(1, ...els.map((el) => (el.clientWidth - pad(el)) / Math.max(1, el.scrollWidth - pad(el))))
      if (k >= 1 || !els.length) return
      const px = Math.max(0.7, k * 0.96) * parseFloat(getComputedStyle(els[0]).fontSize)
      els.forEach((el) => (el.style.fontSize = `${px}px`))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    const mo = new MutationObserver(fit)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-font', 'style'] })
    document.fonts?.ready.then(fit)
    return () => (ro.disconnect(), mo.disconnect())
  })
  return ref
}

/**
 * Text d'una línia que s'encongeix (fins al 70 %, i després passa a dues línies) si no hi cap, en lloc de tallar-se. Serveix per a
 * xifres i etiquetes curtes en caixes d'alçada fixa, amb qualsevol lletra (OpenDyslexic és molt ampla).
 */
export function Fit({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let width = -1
    const fit = (force = false) => {
      if (!force && el.clientWidth === width) return
      width = el.clientWidth
      Object.assign(el.style, { fontSize: '', whiteSpace: '', display: '', WebkitLineClamp: '', WebkitBoxOrient: '' })
      const k = el.clientWidth / el.scrollWidth
      if (k >= 1) return
      el.style.fontSize = `${Math.max(0.7, k * 0.98) * parseFloat(getComputedStyle(el).fontSize)}px`
      // Ni al 70 % no hi cap (lletra ampla i text gran): dues línies abans que tallar-lo.
      if (el.scrollWidth > el.clientWidth) Object.assign(el.style, { whiteSpace: 'normal', display: '-webkit-box', WebkitLineClamp: '2', WebkitBoxOrient: 'vertical' })
    }
    fit(true)
    const ro = new ResizeObserver(() => fit())
    ro.observe(el)
    // Canvi de lletra o de mida a Ajustos, o lletra que acaba de carregar.
    const mo = new MutationObserver(() => fit(true))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-font', 'style'] })
    document.fonts?.ready.then(() => fit(true))
    return () => (ro.disconnect(), mo.disconnect())
  })
  return (
    <span ref={ref} className={`block truncate ${className}`}>
      {children}
    </span>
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
      <Fit className="num mt-1 text-headline text-ink">{value}</Fit>
      <Fit className="text-caption text-muted">{label}</Fit>
    </>
  )
  const cls = `${CARD} block min-h-[7.25rem] min-w-0 p-4`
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
    primary: 'bg-primary text-surface',
    secondary: 'border-2 border-primary bg-surface text-primary',
    danger: 'bg-danger text-surface',
    quiet: 'bg-bg text-ink',
  }[kind]
  return (
    <button type={type} disabled={disabled} onClick={onClick} className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-full px-5 text-title font-bold disabled:border-transparent disabled:bg-track disabled:text-muted ${c}`}>
      {Icon && <Icon size={22} strokeWidth={2.4} aria-hidden="true" />}
      {children}
    </button>
  )
}
