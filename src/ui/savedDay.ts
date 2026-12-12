import { useSyncExternalStore } from 'react'

/** El dia que s'acaba de desar: el calendari l'omple amb un rebot quan es tanca la fulla. */
let pending: string | null = null
let current: { date: string; n: number } | null = null
let n = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const markSaved = (date: string) => {
  pending = date
}

export function releaseSaved() {
  if (!pending) return
  current = { date: pending, n: ++n }
  pending = null
  emit()
  const mine = current
  setTimeout(() => {
    if (current !== mine) return
    current = null
    emit()
  }, 2500)
}

export const useSavedDay = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => current,
  )
