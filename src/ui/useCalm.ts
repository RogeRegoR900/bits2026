import { useReducedMotion } from 'motion/react'
import { usePrefs } from '../core/prefs/prefs'

/** «Menys animacions» (a l'app o al sistema): les animacions decoratives no es mostren. */
export function useCalm() {
  const os = useReducedMotion()
  const { reduceMotion } = usePrefs()
  return reduceMotion || !!os
}
