import { CloudLightning, Moon, PersonStanding, type LucideIcon } from 'lucide-react'
import { Tired } from '../../core/icons'

export type SheetKind = 'hub' | 'sleep' | 'activity' | 'stress' | 'fatigue' | 'symptom' | 'relapse' | 'expense' | 'aid' | 'aidEdit'
export interface SheetState {
  kind: SheetKind
  /** Per a estrès i fatiga: anotació d'un moment o resum de tot el dia (abans d'anar a dormir). */
  scope?: 'moment' | 'dia'
  /** Per a 'aid': ajut del catàleg ja triat. Per a 'aidEdit': id de l'ajut. */
  aidKind?: string
  id?: number
}

/** Les quatre anotacions de "Com estic", amb la seva icona. */
export const HUB: { state: SheetState; icon: LucideIcon; title: string; hint: string }[] = [
  { state: { kind: 'sleep' }, icon: Moon, title: 'Son', hint: 'Quan et lleves' },
  { state: { kind: 'fatigue' }, icon: Tired, title: 'Fatiga', hint: 'Com et trobes' },
  { state: { kind: 'stress' }, icon: CloudLightning, title: 'Estrès', hint: 'Ara o del dia' },
  { state: { kind: 'activity' }, icon: PersonStanding, title: 'Activitat', hint: 'Què has fet' },
]
