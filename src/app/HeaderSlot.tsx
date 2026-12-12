import { createContext, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Espais de la capçalera: el central (selector de cada pantalla) i el de la dreta (Compartir, només on té sentit). */
export const HeaderSlotCtx = createContext<{ center: HTMLElement | null; right: HTMLElement | null }>({ center: null, right: null })

/** Botó rodó de la capçalera. */
export const HEADER_BTN = 'grid size-12 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft'

export function HeaderCenter({ children }: { children: ReactNode }) {
  const el = useContext(HeaderSlotCtx).center
  return el ? createPortal(children, el) : null
}

export function HeaderRight({ children }: { children: ReactNode }) {
  const el = useContext(HeaderSlotCtx).right
  return el ? createPortal(children, el) : null
}
