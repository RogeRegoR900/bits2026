import { useSyncExternalStore } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/*
 * Chrome dispara `beforeinstallprompt` una sola vegada, just en carregar la pàgina.
 * Si l'escoltéssim només quan es munta una pantalla (Ajustos, Benvinguda) el perdríem,
 * així que el capturem en importar aquest mòdul (des de main.tsx) i el guardem aquí.
 */
let deferred: BeforeInstallPromptEvent | null = null
let installed = typeof window !== 'undefined' && matchMedia('(display-mode: standalone)').matches
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    emit()
  })
  addEventListener('appinstalled', () => {
    installed = true
    deferred = null
    emit()
  })
}

let snapshot = { installed, canPrompt: !!deferred }
const getSnapshot = () => {
  if (snapshot.installed !== installed || snapshot.canPrompt !== !!deferred) snapshot = { installed, canPrompt: !!deferred }
  return snapshot
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Obre el diàleg natiu d'instal·lació de Chrome/Edge/Android. Retorna true si l'han acceptat. */
export async function promptInstall(): Promise<boolean> {
  const e = deferred
  if (!e) return false
  await e.prompt()
  const { outcome } = await e.userChoice
  // L'esdeveniment només es pot fer servir una vegada.
  deferred = null
  if (outcome === 'accepted') installed = true
  emit()
  return outcome === 'accepted'
}

/** Estat d'instal·lació. A iOS no hi ha diàleg: cal "Afegeix a la pantalla d'inici". */
export function useInstall() {
  const s = useSyncExternalStore(subscribe, getSnapshot)
  return {
    installed: s.installed,
    canPrompt: s.canPrompt,
    isIos: /iphone|ipad|ipod/i.test(navigator.userAgent),
    install: promptInstall,
  }
}
