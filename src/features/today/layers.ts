import { CircleDot, Shapes, Sparkles, Sun, Thermometer, TrendingUp, type LucideIcon } from 'lucide-react'
import { useState } from 'react'

/** Capes del gràfic (docs/disseny.md): totes es poden activar i desactivar des d'un sol full. */
export type LayerKey = 'forecast' | 'records' | 'icons' | 'best' | 'temp' | 'daynight'
export type Layers = Record<LayerKey, boolean>

export const LAYERS: { key: LayerKey; label: string; icon: LucideIcon }[] = [
  { key: 'forecast', label: 'Previsió', icon: TrendingUp },
  { key: 'records', label: 'Registres', icon: CircleDot },
  { key: 'icons', label: 'Factors', icon: Shapes },
  { key: 'best', label: 'Millor moment', icon: Sparkles },
  { key: 'temp', label: 'Temperatura', icon: Thermometer },
  { key: 'daynight', label: 'Dia i nit', icon: Sun },
]
export const DEFAULT_LAYERS: Layers = { forecast: true, records: true, icons: true, best: true, temp: false, daynight: true }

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
