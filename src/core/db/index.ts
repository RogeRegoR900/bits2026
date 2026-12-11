import Dexie, { type EntityTable } from 'dexie'

/** Escales 0-10 llevat que s'indiqui. Dates en ISO (YYYY-MM-DD) o timestamps ISO. */
export interface Checkin {
  date: string
  fatigue: number
  sleepHours: number
  stress: number
  activity: number
  /** Opcional: el diari no el demana (només el pacient sintètic l'omple). */
  mood?: number
  symptoms: string[]
  /** true si s'ha calculat a partir de les anotacions del diari (no d'un registre manual). */
  derived?: boolean
}

/**
 * Anotació feta durant el dia (el "diari"). El `Checkin` del dia es deriva d'aquestes
 * anotacions (vegeu core/diary/summary.ts), així el predictor no canvia.
 *
 * - sleep:    value = hores dormides; extra = 'descansat' | 'normal' | 'cansat'
 * - activity: value = intensitat 1-4 (suau, normal, intens, "m'he passat"); minutes; extra = tipus
 * - stress:   value = 0-10 (5 nivells: 1,3,5,7,9); extra = 'moment' | 'dia'
 * - fatigue:  value = 0-10 (5 nivells: 1,3,5,7,9); extra = 'moment' | 'dia'
 */
export type EntryKind = 'sleep' | 'activity' | 'stress' | 'fatigue'

export interface DiaryEntry {
  id?: number
  /** Dia local (YYYY-MM-DD) al qual pertany l'anotació. */
  date: string
  /** Instant real de l'anotació (ISO). */
  at: string
  kind: EntryKind
  value: number
  minutes?: number
  extra?: string
  /** Si s'ha escrit després del dia (registre retroactiu): dada menys fiable per a recerca. */
  retro?: boolean
}

export interface Episode {
  id?: number
  start: string
  end?: string
  type: string
  intensity: number // 1-5
  note?: string
  /** Anotat al diari i encara no acabat: es mostra "en curs" i alerta si passa de 24 h. */
  ongoing?: boolean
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
  entries: EntityTable<DiaryEntry, 'id'>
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

db.version(3).stores({ entries: '++id, date, kind' })

export async function clearAll() {
  await Promise.all(db.tables.map((t) => t.clear()))
}
