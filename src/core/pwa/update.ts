/*
 * Actualitzacions de l'app. El service worker es registra en mode autoUpdate (main.tsx): quan
 * troba una versió nova la instal·la i la pàgina es recarrega sola. Aquí hi ha el que cal per
 * fer-ho a mà des d'Ajustos.
 */

declare const __APP_BUILD__: string

/** Data i commit de la versió que s'està executant, p. ex. "12/12 18:40 · 682f372". */
export const APP_BUILD = typeof __APP_BUILD__ === 'string' ? __APP_BUILD__ : 'dev'

let registration: ServiceWorkerRegistration | undefined
export function setRegistration(r: ServiceWorkerRegistration | undefined) {
  registration = r
}

export type UpdateResult = 'updating' | 'latest' | 'offline'

/** Busca una versió nova. Si n'hi ha, el service worker l'instal·la i la pàgina es recarrega sola. */
export async function checkForUpdate(): Promise<UpdateResult> {
  if (!navigator.onLine) return 'offline'
  const reg = registration ?? (await navigator.serviceWorker?.getRegistration())
  if (!reg) return 'latest'
  await reg.update()
  if (reg.installing || reg.waiting) {
    // Per si el service worker nou no recarrega la pàgina tot sol.
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
    setTimeout(() => location.reload(), 8000)
    return 'updating'
  }
  return 'latest'
}

/**
 * Esborra la còpia de l'app guardada al mòbil i la torna a baixar. Les dades (IndexedDB) i els
 * ajustos (localStorage) no es toquen: només els fitxers de l'app.
 */
export async function forceReload() {
  const regs = (await navigator.serviceWorker?.getRegistrations()) ?? []
  await Promise.all(regs.map((r) => r.unregister()))
  if ('caches' in window) {
    const keys = await caches.keys()
    await Promise.all(keys.map((k) => caches.delete(k)))
  }
  location.reload()
}
