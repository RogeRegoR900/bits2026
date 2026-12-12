import { Briefcase, CarTaxiFront, Ellipsis, HandHeart, HeartHandshake, House, PersonWheelchair, Pill, Users, type LucideIcon } from 'lucide-react'
import type { CostCategory, WorkPay } from '../db'

export interface CategoryInfo {
  key: CostCategory
  label: string
  icon: LucideIcon
  /** Es registra en hores i es converteix a euros (cura informal, feina perduda). */
  hours?: boolean
  /** Color de la categoria als gràfics (sempre amb icona al costat). */
  color: string
}

/** Nou categories en una graella de 3 × 3: una sola tria, amb icona. */
export const CATEGORIES: CategoryInfo[] = [
  { key: 'medicacio', label: 'Medicació', icon: Pill, color: '#2f7a4f' },
  { key: 'terapia', label: 'Teràpia', icon: HandHeart, color: '#3d6fb6' },
  { key: 'transport', label: 'Transport', icon: CarTaxiFront, color: '#c77d14' },
  { key: 'cures', label: 'Cura familiar', icon: HeartHandshake, hours: true, color: '#b3261e' },
  { key: 'cuidador', label: 'Cuidador', icon: Users, color: '#8e4fb3' },
  { key: 'casa', label: 'Casa', icon: House, color: '#5f7d2a' },
  { key: 'material', label: 'Material', icon: PersonWheelchair, color: '#1f8a8a' },
  { key: 'feina', label: 'Feina perduda', icon: Briefcase, hours: true, color: '#6b5a4f' },
  { key: 'altres', label: 'Altres', icon: Ellipsis, color: '#7a8a80' },
]

export const categoryByKey = Object.fromEntries(CATEGORIES.map((c) => [c.key, c])) as Record<CostCategory, CategoryInfo>

/** Sou brut mitjà per hora a Catalunya (ordre de magnitud): només s'usa si la persona no ha posat el seu. */
export const WORK_RATE = 16
export const DAY_HOURS = 8

/** Valor d'una hora i d'una jornada de feina perduda. */
export function workValue(pay?: WorkPay) {
  const dayHours = pay?.dayHours ?? DAY_HOURS
  const rate = pay?.rate ?? WORK_RATE
  const perDay = pay?.unit === 'day'
  return { dayHours, hour: perDay ? rate / dayHours : rate, day: perDay ? rate : rate * dayHours }
}

export const eur = (n: number, decimals = 0) =>
  n.toLocaleString('ca', { style: 'currency', currency: 'EUR', maximumFractionDigits: decimals, minimumFractionDigits: decimals })
