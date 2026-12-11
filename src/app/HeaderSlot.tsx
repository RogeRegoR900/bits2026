import { createContext, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Espai central de la capçalera (entre Configuració i Compartir). Cada pantalla hi posa el que vol. */
export const HeaderSlotCtx = createContext<HTMLElement | null>(null)

export function HeaderCenter({ children }: { children: ReactNode }) {
  const el = useContext(HeaderSlotCtx)
  return el ? createPortal(children, el) : null
}
