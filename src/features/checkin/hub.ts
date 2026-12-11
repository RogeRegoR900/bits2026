import { BatteryLow, CloudLightning, Moon, PersonStanding, type LucideIcon } from 'lucide-react'

export type SheetKind = 'hub' | 'sleep' | 'activity' | 'stress' | 'fatigue' | 'symptom' | 'relapse'
export interface SheetState {
  kind: SheetKind
  /** Per a estrès i fatiga: anotació d'un moment o resum de tot el dia (abans d'anar a dormir). */
  scope?: 'moment' | 'dia'
}

/** Les quatre anotacions de "Com estic", amb la seva icona. */
export const HUB: { state: SheetState; icon: LucideIcon; title: string; hint: string }[] = [
  { state: { kind: 'sleep' }, icon: Moon, title: 'Son', hint: 'Quan et lleves' },
  { state: { kind: 'fatigue' }, icon: BatteryLow, title: 'Fatiga', hint: 'Com et trobes' },
  { state: { kind: 'stress' }, icon: CloudLightning, title: 'Estrès', hint: 'Ara o del dia' },
  { state: { kind: 'activity' }, icon: PersonStanding, title: 'Activitat', hint: 'Què has fet' },
]
