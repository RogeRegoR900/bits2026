import { CalendarCheck, Plus, Share, SlidersHorizontal, Target } from 'lucide-react'

/** Els llocs de l'app que el tutorial assenyala. */
export type Spot = 'settings' | 'tabs' | 'share' | 'number' | 'chart' | 'layers' | 'card' | 'affects' | 'forecast' | 'plus' | 'diary'

/** Un mòbil en petit amb l'app, amb el lloc on és la funció marcat. Decoratiu: el camí ja ho diu el text. */
export function MiniMap({ spot }: { spot: Spot }) {
  const c = (s: Spot, base = 'bg-track text-muted') => (s === spot ? 'bg-primary text-surface ring-2 ring-primary ring-offset-1 ring-offset-bg' : base)
  return (
    <span aria-hidden="true" className="flex h-36 w-20 shrink-0 flex-col gap-1 rounded-inner border-2 border-muted bg-bg p-1">
      <span className="flex items-center gap-1">
        <span className={`grid size-4 place-items-center rounded-full ${c('settings')}`}>
          <SlidersHorizontal size={10} />
        </span>
        <span className={`h-3 flex-1 rounded-full ${c('tabs')}`} />
        <span className={`grid size-4 place-items-center rounded-full ${c('share')}`}>
          <Share size={10} />
        </span>
      </span>
      <span className={`mx-auto h-4 w-9 rounded-t-full ${c('number')}`} />
      <span className={`h-8 rounded ${c('chart')}`} />
      <span className={`h-2 rounded-full ${c('layers')}`} />
      <span className={`h-5 rounded ${c('card')}`} />
      <span className={`h-4 rounded ${c('affects')}`} />
      <span className="mt-auto flex items-center justify-between px-0.5">
        <span className={`grid size-4 place-items-center rounded-full ${c('forecast')}`}>
          <Target size={10} />
        </span>
        <span className={`grid size-6 place-items-center rounded-full ${c('plus')}`}>
          <Plus size={14} strokeWidth={3} />
        </span>
        <span className={`grid size-4 place-items-center rounded-full ${c('diary')}`}>
          <CalendarCheck size={10} />
        </span>
      </span>
    </span>
  )
}
