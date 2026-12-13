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
  /** El pas passa amb el menú del + obert: s'obre en entrar i es tanca en passar a un pas que no el necessita. */
  menu?: boolean
  /** A més de la frase, el selector de mida del text. */
  textSize?: boolean
  /** A sobre, en petit, el full que obre el botó il·luminat. */
  preview?: 'hub' | 'symptom' | 'expense'
}

// Amb el nom de sota («Afegeix»), que surt del botó.
const PLUS = '[data-tour="plus"], [data-tour="plus"] > span'
const size: Step = { title: 'Ho llegeixes bé?', text: 'Tria la mida de la lletra.', textSize: true }

// Pronòstic
const forecast: Step = { path: '/', target: '[data-tour="forecast"]', title: 'El Pronòstic', text: 'Aquí veus com et trobaràs. Toca’l.', tap: true }
const days: Step = { path: '/', target: 'header [role="tablist"]', title: 'Avui, Demà, Setmana', text: 'Toca el dia que vulguis veure.' }
const affects: Step = {
  path: '/',
  target: '[data-tour="affects"]',
  title: 'Què m’afecta',
  text: 'El son, la calor, l’estrès… El verd t’ajuda; el groc i el vermell et pesen. Com més llarga la barra, més compta. Toca’n una i t’explica per què.',
}
const share: Step = { path: '/', target: 'header button[aria-label="Compartir"]', title: 'Compartir', text: 'Un enllaç perquè la família sàpiga com estàs. Tu tries què veuen i fins quan.' }

// Botó +
const plus: Step = { path: '/', target: PLUS, title: 'El botó +', text: 'Aquí s’apunta tot. Toca’l.', tap: true }
const menu = (key: 'estic' | 'episodi' | 'despesa', title: string, text: string, preview: Step['preview']): Step => ({ target: `[data-quick="${key}"]`, title, text, menu: true, preview })
const estic = menu('estic', 'Com estic', 'La fatiga, l’estat i els minuts que t’has mogut. Fes-ho quan vulguis. Les hores que has dormit, només un cop al dia: la primera vegada.', 'hub')
const episodi = menu('episodi', 'Episodi', 'Quan notes un símptoma: tries quin, com és de fort i quan ha començat. Si dura més de 24 h, pot ser un brot: parla amb el teu equip clínic.', 'symptom')
const despesa = menu('despesa', 'Despesa', 'Quan pagues alguna cosa per l’esclerosi, o perds hores de feina: tries què és, quant i quin dia.', 'expense')

// Diari
const diary: Step = { path: '/', target: '[data-tour="diary"]', title: 'El Diari', text: 'Aquí hi ha el que ja ha passat. Toca’l.', tap: true }
const calendar: Step = {
  path: '/diari',
  target: '[data-tour="calendar"]',
  title: 'El calendari',
  text: 'Cada cercle és un dia: ple i verd, bo; groc, regular; vermell, difícil. El punt és un episodi. Toca un dia per veure’l. Canvia de mes amb les fletxes o lliscant.',
}
const totals: Step = { path: '/diari', target: '[data-tour="totals"]', title: 'El teu resum', text: 'Els dies seguits que has anotat i el que has gastat aquest mes.' }
const report: Step = { path: '/diari', target: '[data-tour="report"]', title: 'Per al metge', text: 'Abans de la visita, toca aquí i tindràs l’informe fet. El pots desar en PDF.' }

// Costos
const costs: Step = { path: '/diari', target: 'header [data-tab="costos"]', title: 'Els Costos', text: 'El que et costa la malaltia, i els ajuts. Toca’l.', tap: true }
const advanced: Step = { path: '/costos', target: '[data-tour="advanced"]', title: 'El que has avançat', text: 'El que has pagat de la teva butxaca mentre esperaves l’ajut.' }
const back: Step = { path: '/costos', target: '[data-tour="money"]', title: 'El que ha tornat', text: 'En verd, el que t’han tornat. En vermell, el que encara no.' }
const add: Step = { path: '/costos', target: '[data-tour="add"]', title: 'Apunta-ho', text: '«Despesa», el que pagues. «Ajut», el que demanes: l’app compta els dies que fa que esperes.' }
const aids: Step = { path: '/costos', target: '[data-tour="catalog"]', title: 'Ajuts que pots demanar', text: 'Llisca per veure’ls. Toca’n un: què és, quins papers calen i on es demana.' }

const settings: Step = { path: '/', target: 'header a[aria-label="Ajustos"]', title: 'Ajustos', text: 'Lletra, avisos i privadesa. Aquí pots repetir aquest tutorial.' }

export const MAIN_TOUR: Step[] = [
  size,
  forecast,
  days,
  { path: '/', target: '[data-tour="number"]', title: 'Com estàs', text: 'De 0 a 100. Com més alt, millor.' },
  { path: '/', target: '[data-tour="chart"]', title: 'El dia, hora a hora', text: 'La franja del final és el que s’espera. Passa-hi el dit per mirar una hora.' },
  { path: '/', target: '[data-tour="card"]', title: 'Què has de fer', text: 'Mira aquesta targeta cada matí. En tocar-la t’explica per què.' },
  affects,
  share,
  plus,
  estic,
  episodi,
  despesa,
  diary,
  calendar,
  totals,
  report,
  costs,
  advanced,
  back,
  add,
  aids,
  settings,
]

/** «Com es fa?»: les preguntes d'Ajustos → App → Tutorial, cadascuna amb el seu recorregut curt. */
export const QUESTIONS: { q: string; steps: Step[] }[] = [
  { q: 'Com dic com estic?', steps: [plus, estic] },
  { q: 'Com apunto un símptoma?', steps: [plus, episodi] },
  { q: 'Com apunto una despesa?', steps: [plus, despesa] },
  { q: 'Què m’afecta?', steps: [affects] },
  { q: 'Com veig demà i la setmana?', steps: [days] },
  { q: 'Com ensenyo a algú com estic?', steps: [share] },
  { q: 'Com llegeixo el calendari?', steps: [diary, calendar] },
  { q: 'On és l’informe per al metge?', steps: [diary, report] },
  { q: 'On veig els costos i els ajuts?', steps: [diary, costs, advanced, back, add, aids] },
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
