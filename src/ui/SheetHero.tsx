import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/**
 * Capçalera comuna dels fulls de detall (factor, «Com estic», episodi): la mateixa icona que al gràfic
 * (rodona si és un factor, quadrada si és un registre teu), què és, quan i, a la dreta, el número.
 */
export function SheetHero({ icon: Icon, round, bg, fg, edge, card, title, sub, value, children }: {
  icon: LucideIcon
  round: boolean
  bg: string
  fg: string
  edge?: string
  card: string
  title: ReactNode
  sub?: ReactNode
  value?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="grid gap-3 rounded-card p-4" style={{ background: card }}>
      <div className="flex items-center gap-4">
        <span className={`grid size-16 shrink-0 place-items-center border-[3px] ${round ? 'rounded-full' : 'rounded-[18px]'}`} style={{ background: bg, color: fg, borderColor: edge ?? bg }}>
          <Icon size={30} strokeWidth={2.2} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-bold leading-tight" style={{ color: fg }}>{title}</span>
          {sub && <span className="mt-0.5 block text-caption text-muted">{sub}</span>}
        </span>
        {value !== undefined && <span className="num shrink-0 text-headline leading-none" style={{ color: fg }}>{value}</span>}
      </div>
      {children}
    </div>
  )
}
