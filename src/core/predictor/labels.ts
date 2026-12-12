import type { FeatureKey } from './types'

export const FEATURE_LABELS: Record<FeatureKey, { label: string; unit: string }> = {
  tempMax: { label: 'Calor (temperatura màxima)', unit: '°C' },
  coldMin: { label: 'Fred (graus per sota de 12 °C a la mínima)', unit: '°C' },
  firstCold: { label: 'Primers freds (baixada respecte les dues setmanes anteriors)', unit: '°C' },
  daylight: { label: 'Hores de llum', unit: 'h' },
  tempDelta24h: { label: 'Canvi brusc de temperatura', unit: '°C' },
  humidity: { label: 'Humitat', unit: '%' },
  pressureDrop24h: { label: 'Baixada de pressió', unit: 'hPa' },
  sleepHours: { label: 'Son', unit: 'h' },
  stress: { label: 'Estrès o ànim', unit: '/10' },
  activity: { label: 'Activitat física', unit: '/10' },
  fatigue3d: { label: 'Fatiga dels últims 3 dies', unit: '/10' },
  daysSinceRelapse: { label: "Dies des de l’últim brot", unit: 'dies' },
  restingHrDelta: { label: 'Pols en repòs (vs. habitual)', unit: 'bpm' },
  fever: { label: 'Febre o infecció', unit: '' },
}
