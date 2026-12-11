import { Bed, CloudLightning, PersonStanding, Snowflake, ThermometerSun, Waves } from 'lucide-react'

/** Icones de 16 px de les escales "Et convé". */
const p = { size: 16, strokeWidth: 2.2, 'aria-hidden': true } as const
export const Cold = () => <Snowflake {...p} />
export const Heat = () => <ThermometerSun {...p} />
export const StressIcon = () => <CloudLightning {...p} />
export const Calm = () => <Waves {...p} />
export const Walk = () => <PersonStanding {...p} />
export const Rest = () => <Bed {...p} />
