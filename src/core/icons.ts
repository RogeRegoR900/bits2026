import { createLucideIcon } from 'lucide-react'

/** Cara cansada (ulls tancats i badall) per a la fatiga. Mateix traç que les icones de lucide. */
export const Tired = createLucideIcon('tired', [
  ['circle', { cx: '12', cy: '12', r: '10', key: 'face' }],
  ['path', { d: 'M6.5 10c1 1.3 3 1.3 4 0', key: 'eye-left' }],
  ['path', { d: 'M13.5 10c1 1.3 3 1.3 4 0', key: 'eye-right' }],
  ['ellipse', { cx: '12', cy: '16.2', rx: '2', ry: '2.3', key: 'yawn' }],
])

/** Línia de tensió (puntes irregulars) per a l'estrès: que no sembli el temps. */
export const Stressed = createLucideIcon('stressed', [['path', { d: 'M2 12h3l2-6 3 13 3-15 3 12 2-4h4', key: 'line' }]])
