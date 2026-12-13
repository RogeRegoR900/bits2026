import { useSyncExternalStore } from 'react'

/*
 * El tutorial és un recorregut per l'app de debò: cada pas il·lumina una cosa de la pantalla i en diu
 * una frase. Si canvia un botó, cal revisar el seu `target` (selector CSS).
 */

export interface Step {
  /** Pantalla on és el que s'ensenya. Sense `path`, es queda on és. */
  path?: string
  /** Selector del que s'il·lumina (si en són diversos, el rectangle que els abraça). Sense, la targeta va al mig. */
  target?: string
  title: string
  text: string
  /** La persona ha de tocar el que s'il·lumina per seguir. */
  tap?: boolean
  /** En deixar el pas, es tanca el menú del +. */
  closeMenu?: boolean
  /** A més de la frase, el selector de mida del text. */
  textSize?: boolean
}

// Amb el nom de sota («Afegeix»), que surt del botó.
const PLUS = '[data-tour="plus"], [data-tour="plus"] > span'
const size: Step = { title: 'Ho llegeixes bé?', text: 'Tria la mida de la lletra.', textSize: true }
const plus: Step = { path: '/', target: PLUS, title: 'El botó +', text: 'Aquí s’apunta tot. Toca’l.', tap: true }
const menu = (target: string, title: string, text: string): Step => ({ target, title, text, closeMenu: true })
const diary: Step = { path: '/', target: '[data-tour="diary"]', title: 'El Diari', text: 'Aquí hi ha el que ja ha passat. Toca’l.', tap: true }
const settings: Step = { path: '/', target: 'header a[aria-label="Ajustos"]', title: 'Ajustos', text: 'Lletra, avisos i privadesa. Aquí pots repetir aquest tutorial.' }

export const MAIN_TOUR: Step[] = [
  size,
  { path: '/', target: '[data-tour="number"]', title: 'Com estàs', text: 'De 0 a 100. Com més alt, millor.' },
  { path: '/', target: '[data-tour="chart"]', title: 'El dia, hora a hora', text: 'La franja del final és el que s’espera. Passa-hi el dit per mirar una hora.' },
  { path: '/', target: '[data-tour="card"]', title: 'Què has de fer', text: 'Mira aquesta targeta cada matí. En tocar-la t’explica per què.' },
  plus,
  menu('[data-tour="quick"]', 'Tres botons', '«Com estic», cada dia. «Episodi», si notes un símptoma. «Despesa», si pagues alguna cosa.'),
  diary,
  { path: '/diari', target: '[data-tour="report"]', title: 'Per al metge', text: 'Abans de la visita, toca aquí i tindràs l’informe fet.' },
  settings,
]

/** «Com es fa?»: les preguntes d'Ajustos → App → Tutorial, cadascuna amb el seu recorregut curt. */
export const QUESTIONS: { q: string; steps: Step[] }[] = [
  { q: 'Com dic com estic?', steps: [plus, menu('[data-quick="estic"]', 'Com estic', 'Toca aquest botó. Són deu segons.')] },
  { q: 'Com apunto un símptoma?', steps: [plus, menu('[data-quick="episodi"]', 'Episodi', 'Toca aquest botó. Si dura més de 24 h, parla amb el teu equip clínic.')] },
  { q: 'Com apunto una despesa?', steps: [plus, menu('[data-quick="despesa"]', 'Despesa', 'Toca aquest botó cada vegada que paguis alguna cosa per l’esclerosi.')] },
  { q: 'Com veig demà i la setmana?', steps: [{ path: '/', target: 'header [role="tablist"]', title: 'Avui, Demà, Setmana', text: 'Toca el dia que vulguis veure.' }] },
  { q: 'Com ensenyo a algú com estic?', steps: [{ path: '/', target: 'header button[aria-label="Compartir"]', title: 'Compartir', text: 'Crea un enllaç per a la família. Tu tries què veuen i fins quan.' }] },
  { q: 'On és l’informe per al metge?', steps: [diary, { path: '/diari', target: '[data-tour="report"]', title: 'Informe detallat', text: 'Toca aquí. El pots desar en PDF.' }] },
  { q: 'On veig els costos i els ajuts?', steps: [diary, { path: '/diari', target: 'header [role="tablist"]', title: 'Costos', text: 'A «Costos» hi ha el que has pagat i els ajuts que pots demanar.' }] },
  { q: 'Com faig la lletra més gran?', steps: [size] },
]

let current: Step[] | null = null
const listeners = new Set<() => void>()
const set = (steps: Step[] | null) => {
  current = steps
  listeners.forEach((l) => l())
}

export const startTour = (steps: Step[] = MAIN_TOUR) => set(steps)
export const endTour = () => set(null)
export const useTour = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    () => current,
  )
