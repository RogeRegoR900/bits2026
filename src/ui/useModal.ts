import { useEffect, useRef, type RefObject } from 'react'

/**
 * Deixa inert (ni focus ni lector de pantalla) tot el que no és `el`: els seus germans i els dels
 * seus pares, tret dels vels (`data-scrim`), que s'han de poder tocar per tancar. Retorna com desfer-ho.
 */
export function inertOutside(el: HTMLElement) {
  const done: HTMLElement[] = []
  for (let n = el; n !== document.body && n.parentElement; n = n.parentElement) {
    for (const s of n.parentElement.children) {
      if (s === n || !(s instanceof HTMLElement) || s.inert || s.hasAttribute('data-scrim')) continue
      s.inert = true
      done.push(s)
    }
  }
  return () => done.forEach((s) => (s.inert = false))
}

/**
 * Comportament d'un panell modal: en obrir-se rep el focus i la resta queda inert; Escape el tanca; en
 * tancar-se el focus torna al botó que l'havia obert. `wrap` ha de penjar directament de <body>.
 */
export function useModal(open: boolean, wrap: RefObject<HTMLElement | null>, first: RefObject<HTMLElement | null>, onClose: () => void) {
  // En una ref: si no, cada vegada que el pare es repinta el focus saltaria.
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    if (!open || !wrap.current) return
    const opener = document.activeElement as HTMLElement | null
    const restore = inertOutside(wrap.current)
    // Si té un altre panell a sobre (i per això és inert), Escape només tanca el de dalt.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !wrap.current?.inert && close.current()
    addEventListener('keydown', onKey)
    first.current?.focus({ preventScroll: true })
    return () => {
      removeEventListener('keydown', onKey)
      restore()
      if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true })
    }
  }, [open, wrap, first])
}
