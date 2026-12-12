import { CircleDot, Shapes, Thermometer, TrendingUp, type LucideIcon } from 'lucide-react'

/** Capes del gràfic. Al Pronòstic són fixes; l'enllaç per a amics en pot activar i desactivar algunes. */
export type LayerKey = 'forecast' | 'records' | 'icons' | 'temp'
export type Layers = Record<LayerKey, boolean>

export const LAYERS: { key: LayerKey; label: string; icon: LucideIcon }[] = [
  { key: 'forecast', label: 'Previsió', icon: TrendingUp },
  { key: 'records', label: 'Registres', icon: CircleDot },
  { key: 'icons', label: 'Factors', icon: Shapes },
  { key: 'temp', label: 'Temperatura', icon: Thermometer },
]
export const DEFAULT_LAYERS: Layers = { forecast: true, records: true, icons: true, temp: false }
