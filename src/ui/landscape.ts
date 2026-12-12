import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react'

/** Vista horitzontal a pantalla completa: mida en píxels i si cal girar-la (mòbil dret). */
export interface Landscape {
  w: number
  h: number
  rotated: boolean
}

let current: Landscape | null = null
const listeners = new Set<() => void>()
const set = (v: Landscape | null) => {
  current = v
  listeners.forEach((f) => f())
}
const measure = (): Landscape => {
  const { innerWidth: a, innerHeight: b } = window
  return { w: Math.max(a, b), h: Math.min(a, b), rotated: b > a }
}

/** La vista horitzontal oberta ara (null si no n'hi ha): els fulls s'hi posen a dins en lloc de sortir drets. */
export const useLandscape = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => listeners.delete(f)
    },
    () => current,
  )

/** Obre una vista horitzontal mentre el component és a la pantalla. */
export function useOpenLandscape() {
  const [view, setView] = useState(measure)
  useEffect(() => {
    const resize = () => setView(measure())
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  useEffect(() => {
    set(view)
    return () => set(null)
  }, [view])
  return view
}

/** Marc de la mida de la vista, girat si cal. */
export const landscapeFrame = ({ w, h, rotated }: Landscape): CSSProperties => ({
  position: 'absolute', left: 0, top: 0, width: w, height: h, transformOrigin: 'top left',
  transform: rotated ? `translateX(${h}px) rotate(90deg)` : undefined,
})
