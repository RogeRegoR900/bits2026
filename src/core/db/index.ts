import Dexie, { type EntityTable } from 'dexie'
import { encryptionMiddleware } from '../crypto/middleware'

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
 * - fever:    value = 1 (febre o infecció aquell dia; el model la compta avui i demà)
 */
export type EntryKind = 'sleep' | 'activity' | 'stress' | 'fatigue' | 'fever'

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
  /** Codi WMO del cel (Open-Meteo `weather_code`); les dades d'abans o sintètiques no en tenen. */
  code?: number
}

export interface WearableDay {
  date: string
  restingHr: number
  hrv: number
  steps: number
  sleepMin: number
}

/** Categories de despesa (vegeu core/costs/categories.ts per a icones i textos). */
export type CostCategory = 'medicacio' | 'terapia' | 'transport' | 'casa' | 'material' | 'cures' | 'cuidador' | 'feina' | 'altres'

export interface Expense {
  id?: number
  date: string
  /** Import en euros. Per a 'feina' es calcula a partir de les hores. */
  amount: number
  category: CostCategory
  /** Hores (feina perduda; també cura familiar en registres antics). */
  hours?: number
  /** Feina perduda: s'ha perdut tota la jornada (`hours` en guarda la durada). */
  fullDay?: boolean
  /** Despesa que es repeteix: compta sola fins a `until` (o avui). */
  every?: 'week' | 'month'
  until?: string
  note?: string
}

/** Quant cobra la persona, per valorar la feina perduda. Un sol registre (`id: 'me'`), xifrat. */
export interface WorkPay {
  id: 'me'
  rate: number
  unit: 'hour' | 'day'
  /** Durada de la seva jornada, per passar d'hora a dia i al revés. */
  dayHours: number
}

export type AidStatus = 'preparant' | 'pendent' | 'concedit' | 'denegat'

export interface Aid {
  id?: number
  /** Clau del catàleg (core/costs/aidCatalog.ts) o 'altre'. */
  kind: string
  name: string
  /** Data de sol·licitud. Buida mentre es prepara. */
  appliedAt?: string
  /** Data de resolució. */
  resolvedAt?: string
  /** Data prevista de cobrament (o la real, si ja s'ha cobrat). */
  payAt?: string
  /** Import en euros: únic o mensual segons `period`. */
  amount: number
  period: 'once' | 'month'
  status: AidStatus
  /** Si cobreix també els mesos d'espera (retroactiu). */
  retroactive?: boolean
  /** Categories de despesa que cobreix. */
  covers: CostCategory[]
  /** Documents ja preparats (ids del catàleg). */
  docs?: string[]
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

/** Registre de cada canvi de consentiment (RGPD: poder demostrar quan i què es va acceptar). */
export interface ConsentEvent {
  id?: number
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
  consentLog: EntityTable<ConsentEvent, 'id'>
  workPay: EntityTable<WorkPay, 'id'>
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

// v4: despeses amb hores i recurrència, ajuts complets i registre de consentiments.
// Els camps no indexats es desen xifrats (vegeu core/crypto).
db.version(4)
  .stores({ consentLog: '++id, at', aids: '++id, status' })
  .upgrade(async (tx) => {
    await tx.table('expenses').toCollection().modify((e: Record<string, unknown>) => {
      if (e.category === 'adaptacions') e.category = 'casa'
    })
    await tx.table('aids').toCollection().modify((a: Record<string, unknown>) => {
      a.kind ??= 'altre'
      a.period ??= 'once'
      a.covers ??= []
    })
  })

db.version(5).stores({ workPay: 'id' })

/** Taules amb dades de salut o econòmiques: es xifren. La meteo no és personal. */
export const ENCRYPTED_TABLES = new Set(['checkins', 'episodes', 'wearable', 'expenses', 'aids', 'consents', 'plans', 'entries', 'consentLog', 'workPay'])
db.use(encryptionMiddleware(ENCRYPTED_TABLES))

export async function clearAll() {
  await Promise.all(db.tables.map((t) => t.clear()))
}
