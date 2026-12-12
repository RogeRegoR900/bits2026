import { CloudSun, PencilLine, Shapes, TrendingUp, type LucideIcon } from 'lucide-react'
import { useState } from 'react'

/**
 * Capes del gràfic: botons en una línia sota el gràfic. Es recorda la tria en aquest dispositiu.
 * «Factors» són els personals (son, estrès...); «Clima» (clau `temp`, per les tries desades) és el temps i els factors del temps.
 */
export type LayerKey = 'forecast' | 'records' | 'icons' | 'temp'
export type Layers = Record<LayerKey, boolean>

export const LAYERS: { key: LayerKey; label: string; icon: LucideIcon }[] = [
  { key: 'forecast', label: 'Previsió', icon: TrendingUp },
  { key: 'records', label: 'Registres', icon: PencilLine },
  { key: 'icons', label: 'Factors', icon: Shapes },
  { key: 'temp', label: 'Clima', icon: CloudSun },
]
export const DEFAULT_LAYERS: Layers = { forecast: true, records: true, icons: true, temp: true }

const KEY = 'clariana:layers'
export function useLayers() {
  const [layers, set] = useState<Layers>(() => {
    try {
      return { ...DEFAULT_LAYERS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    } catch {
      return DEFAULT_LAYERS
    }
  })
  const toggle = (k: LayerKey) =>
    set((l) => {
      const next = { ...l, [k]: !l[k] }
      localStorage.setItem(KEY, JSON.stringify(next))
      return next
    })
  return [layers, toggle] as const
}
