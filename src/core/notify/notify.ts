import type { NotifyPrefs } from '../prefs/prefs'

/**
 * Avisos del sistema. Mentre l'app és oberta (o en segon pla), un rellotge intern mira cada
 * minut si toca algun avís i el mostra amb el service worker. Amb l'app tancada no n'arriba cap:
 * caldria Web Push amb un servidor (feina futura, vegeu docs/disseny.md).
 */

export type NotifyKind = Exclude<keyof NotifyPrefs, 'quiet' | 'enabled'>

export interface NotifyMessage {
  title: string
  body: string
  /** Ruta que s'obre en tocar l'avís. */
  url: string
}

/** Exemple de cada avís: el que es veu a Ajustos i el que surt amb «Prova-la». */
export const EXAMPLES: Record<NotifyKind, NotifyMessage> = {
  morning: { title: 'Bon dia', body: 'Avui el millor moment és de 9 a 13 h.', url: '/' },
  ahead: { title: "D’aquí a 2 h, calor", body: 'Arribarà a 29 °C cap a les 16 h. Busca un lloc fresc.', url: '/' },
  hardTomorrow: { title: 'Demà pot ser un dia difícil', body: 'Benestar previst: 38. Deixa per a un altre dia el que pugui esperar.', url: '/' },
  evening: { title: 'Com ha anat el dia?', body: 'Tres tocs i ja està.', url: '/diari' },
  checkin: { title: 'Com estàs?', body: 'Fa més de 2 h que no ho dius. Com més ho anotes, millor t’entén la previsió.', url: '/' },
  streak: { title: '6 dies seguits', body: 'Anota avui i no perdis la ratxa.', url: '/diari' },
  aids: { title: 'Ajut: termini superat', body: "Fa més de 180 dies que vas demanar l’ajut. Ja pots reclamar.", url: '/costos' },
}

export const permission = (): NotificationPermission | 'unsupported' => ('Notification' in window ? Notification.permission : 'unsupported')

export async function askPermission() {
  if (!('Notification' in window)) return 'unsupported' as const
  if (Notification.permission !== 'default') return Notification.permission
  return Notification.requestPermission()
}

/** Mostra un avís de sistema amb la icona de l'app. Fa servir el service worker si n'hi ha (necessari a Android). */
export async function show(kind: NotifyKind, m: NotifyMessage) {
  if (permission() !== 'granted') return false
  const options: NotificationOptions & { data: unknown } = { body: m.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: kind, data: { url: m.url }, lang: 'ca' }
  const reg = 'serviceWorker' in navigator ? await Promise.race([navigator.serviceWorker.ready, new Promise<null>((r) => setTimeout(() => r(null), 1500))]) : null
  if (reg) await reg.showNotification(m.title, options)
  else {
    // Sense service worker (p. ex. en desenvolupament): avís directe de la pàgina.
    const n = new Notification(m.title, options)
    n.onclick = () => {
      focus()
      location.assign(m.url)
    }
  }
  return true
}

export function inQuiet(hour: number, [from, to]: [number, number]) {
  if (from === to) return false
  return from < to ? hour >= from && hour < to : hour >= from || hour < to
}

/** Com a molt un avís de cada tipus al dia: es recorda el dia de l'últim a localStorage. */
const SENT = 'clariana:notify-sent'
const sentLog = (): Partial<Record<NotifyKind, string>> => {
  try {
    return JSON.parse(localStorage.getItem(SENT) ?? '{}')
  } catch {
    return {}
  }
}
export const sentToday = (kind: NotifyKind, day: string) => sentLog()[kind] === day
export const markSent = (kind: NotifyKind, day: string) => localStorage.setItem(SENT, JSON.stringify({ ...sentLog(), [kind]: day }))
export const forgetSent = () => localStorage.removeItem(SENT)
