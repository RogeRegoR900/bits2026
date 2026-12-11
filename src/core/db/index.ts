import Dexie, { type EntityTable } from 'dexie'

/** Escales 0-10 llevat que s'indiqui. Dates en ISO (YYYY-MM-DD) o timestamps ISO. */
export interface Checkin {
  date: string
  fatigue: number
  sleepHours: number
  stress: number
  activity: number
  mood: number
  symptoms: string[]
}

export interface Episode {
  id?: number
  start: string
  end?: string
  type: string
  intensity: number // 1-5
  note?: string
}

export interface WeatherHour {
  hour: string
  temp: number
  humidity: number
  pressure: number
}

export interface WearableDay {
  date: string
  restingHr: number
  hrv: number
  steps: number
  sleepMin: number
}

export interface Expense {
  id?: number
  date: string
  amount: number
  category: 'medicacio' | 'terapia' | 'transport' | 'adaptacions' | 'cures' | 'altres'
  note?: string
}

export interface Aid {
  id?: number
  name: string
  appliedAt: string
  resolvedAt?: string
  amount: number
  status: 'pendent' | 'concedit' | 'denegat'
}

export interface Plan {
  id?: number
  date: string
  title: string
  /** Esforç físic/mental 1 (lleu) - 3 (exigent). */
  effort: 1 | 2 | 3
  /** Hora preferida (0-23) o res si és flexible. */
  hour?: number
  flexible: boolean
  done?: boolean
}

export type ConsentPurpose = 'friends' | 'doctor' | 'research' | 'weather' | 'wearable'

export interface Consent {
  purpose: ConsentPurpose
  granted: boolean
  at: string
}

export const db = new Dexie('dema-millor') as Dexie & {
  checkins: EntityTable<Checkin, 'date'>
  episodes: EntityTable<Episode, 'id'>
  weather: EntityTable<WeatherHour, 'hour'>
  wearable: EntityTable<WearableDay, 'date'>
  expenses: EntityTable<Expense, 'id'>
  aids: EntityTable<Aid, 'id'>
  consents: EntityTable<Consent, 'purpose'>
  plans: EntityTable<Plan, 'id'>
}

db.version(1).stores({
  checkins: 'date',
  episodes: '++id, start',
  weather: 'hour',
  wearable: 'date',
  expenses: '++id, date, category',
  aids: '++id, appliedAt, status',
  consents: 'purpose',
})

db.version(2).stores({ plans: '++id, date' })

export async function clearAll() {
  await Promise.all(db.tables.map((t) => t.clear()))
}
