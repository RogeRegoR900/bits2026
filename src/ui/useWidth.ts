import { useEffect, useRef, useState } from 'react'

/** Amplada real d'un element: els gràfics es dibuixen a mida (el text no s'encongeix al mòbil). */
export function useWidth<T extends HTMLElement>(fallback = 340) {
  const ref = useRef<T>(null)
  const [w, setW] = useState(fallback)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}
