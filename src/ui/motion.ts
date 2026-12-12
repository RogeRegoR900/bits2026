/*
 * Moviment comú: un sol tacte a tota l'app. Les animacions úniques (menú del +, barres, sol de
 * la benvinguda) tenen la seva corba; tota la resta surt d'aquí.
 */

/** Toc en una peça ampla (botons, targetes, pastilles). */
export const TAP = { scale: 0.97 }
/** Toc en una peça rodona o petita (icones, números). */
export const TAP_ROUND = { scale: 0.92 }

/** Pastilla que llisca, pàgines de costat i interruptors: ràpid i sense rebot. */
export const GLIDE = { type: 'spring', stiffness: 420, damping: 36 } as const
/** Fulls que pugen des de baix. */
export const SHEET = { type: 'spring', stiffness: 320, damping: 30 } as const
/** Cosa que apareix: un rebot petit. */
export const POP = { type: 'spring', stiffness: 400, damping: 20 } as const
