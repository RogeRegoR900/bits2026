/**
 * Catàleg únic de símptomes i factors: icona (lucide-react), etiqueta i recomanació.
 * Fonts i xifres a docs/model.md. Qualsevol pantalla ha de treure d'aquí icones i textos.
 */
import {
  ArrowDownUp,
  BicepsFlexed,
  Brain,
  CalendarClock,
  Droplets,
  EyeOff,
  Footprints,
  Frown,
  Gauge,
  Hand,
  HeartPulse,
  Hourglass,
  Moon,
  PersonStanding,
  Snowflake,
  Sunset,
  Thermometer,
  ThermometerSnowflake,
  ThermometerSun,
  Bandage,
  type LucideIcon,
} from 'lucide-react'
import { Tired, Stressed } from './icons'

export type SymptomKey =
  | 'fatigue'
  | 'weakness'
  | 'gait'
  | 'cognition'
  | 'vision'
  | 'pain'
  | 'tingling'
  | 'mood'

export interface Symptom {
  key: SymptomKey
  label: string
  icon: LucideIcon
}

/** Ordenats per freqüència a la literatura (vegeu docs/model.md). */
export const SYMPTOMS: Symptom[] = [
  { key: 'fatigue', label: 'Fatiga', icon: Tired },
  { key: 'weakness', label: 'Debilitat', icon: BicepsFlexed },
  { key: 'gait', label: 'Caminar i equilibri', icon: Footprints },
  { key: 'cognition', label: 'Boira mental', icon: Brain },
  { key: 'vision', label: 'Visió', icon: EyeOff },
  { key: 'pain', label: 'Dolor i rigidesa', icon: Bandage },
  { key: 'tingling', label: 'Formigueig', icon: Hand },
  { key: 'mood', label: 'Ànim', icon: Frown },
]

export type FactorKey =
  | 'heat'
  | 'cold'
  | 'firstCold'
  | 'tempChange'
  | 'humidity'
  | 'pressure'
  | 'daylight'
  | 'sleep'
  | 'stress'
  | 'activity'
  | 'heartRate'
  | 'accumulatedFatigue'
  | 'recentRelapse'
  | 'fever'

export interface Factor {
  key: FactorKey
  label: string
  icon: LucideIcon
  /** Frase breu de prevenció quan el factor juga en contra. */
  tip: string
  /** Qualitat de l'evidència per a aquest factor: guia la mida del pes inicial. */
  evidence: 'alta' | 'mitjana' | 'baixa'
}

export const FACTORS: Factor[] = [
  { key: 'heat', label: 'Calor', icon: ThermometerSun, evidence: 'alta', tip: 'Dutxa freda, ventilador o tovallola humida, i surt a primera hora.' },
  { key: 'cold', label: 'Fred', icon: Snowflake, evidence: 'mitjana', tip: 'Una capa més de roba i evita les hores més fredes.' },
  { key: 'firstCold', label: 'Primers freds', icon: ThermometerSnowflake, evidence: 'mitjana', tip: 'Treu la roba d’hivern abans que arribi el fred i abriga’t bé.' },
  { key: 'tempChange', label: 'Canvi brusc', icon: ArrowDownUp, evidence: 'mitjana', tip: 'Porta roba per capes i deixa marge a l’agenda.' },
  { key: 'humidity', label: 'Humitat', icon: Droplets, evidence: 'baixa', tip: 'Busca llocs ventilats o amb aire condicionat.' },
  { key: 'pressure', label: 'Baixada de pressió', icon: Gauge, evidence: 'baixa', tip: 'Planifica un dia més tranquil.' },
  { key: 'daylight', label: 'Poques hores de llum', icon: Sunset, evidence: 'baixa', tip: 'Aprofita la llum del matí per sortir.' },
  { key: 'sleep', label: 'Son', icon: Moon, evidence: 'mitjana', tip: 'Una migdiada curta abans de les 15 h i mantén l’horari.' },
  { key: 'stress', label: 'Estrès o ànim', icon: Stressed, evidence: 'mitjana', tip: 'Tria una cosa de l’agenda que es pugui moure i parla amb algú de confiança.' },
  { key: 'activity', label: 'Activitat', icon: PersonStanding, evidence: 'mitjana', tip: 'Reparteix l’esforç en estones curtes amb pauses.' },
  { key: 'heartRate', label: 'Pols en repòs', icon: HeartPulse, evidence: 'mitjana', tip: 'El teu cos va més carregat: redueix l’esforç avui.' },
  { key: 'accumulatedFatigue', label: 'Cansament acumulat', icon: Hourglass, evidence: 'alta', tip: 'Reserva temps de descans abans i després dels plans.' },
  { key: 'recentRelapse', label: 'Brot recent', icon: CalendarClock, evidence: 'mitjana', tip: 'Segueix les indicacions del teu equip clínic.' },
  { key: 'fever', label: 'Febre o infecció', icon: Thermometer, evidence: 'mitjana', tip: 'Si tens febre, consulta: pot empitjorar els símptomes.' },
]

/** Factors del temps (externs): al gràfic van en blau, amb la capa Clima. La resta són personals. */
export const WEATHER_FACTORS = new Set<FactorKey>(['heat', 'cold', 'firstCold', 'tempChange', 'humidity', 'pressure', 'daylight'])

export const factorByKey = Object.fromEntries(FACTORS.map((f) => [f.key, f])) as Record<FactorKey, Factor>
export const symptomByKey = Object.fromEntries(SYMPTOMS.map((s) => [s.key, s])) as Record<SymptomKey, Symptom>
