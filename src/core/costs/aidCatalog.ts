import { Accessibility, BadgeEuro, GraduationCap, HandCoins, HeartHandshake, House, IdCard, Landmark, Sparkles, type LucideIcon } from 'lucide-react'
import type { Aid, CostCategory } from '../db'

/**
 * Catàleg d'ajuts i beques (Catalunya). Enllaços a la fitxa oficial del tràmit.
 * Terminis: només posem el legal quan el tenim amb font (docs/repte.md); la resta, buit.
 * Revisat el 12/12/2026: els enllaços de tramits.gencat.cat són els de la fitxa vigent.
 */

export interface AidDoc {
  id: string
  label: string
}

export interface AidInfo {
  kind: string
  name: string
  /** Nom curt per a pastilles i llistes. */
  short: string
  icon: LucideIcon
  /** Què és, en una frase. */
  what: string
  /** Per a qui. */
  who: string
  period: Aid['period']
  covers: CostCategory[]
  /** Termini legal de resolució (dies), si en tenim font. */
  legalDays?: number
  /** Espera real mitjana coneguda (dies) i font. */
  realDays?: { days: number; source: string }
  /** Import orientatiu (per mes o únic), si se sap. */
  typical?: number
  docs: AidDoc[]
  url: string
  /** Només per a una malaltia (p. ex. el grau III+ de l'ELA). */
  only?: 'EM' | 'ELA'
  beca?: boolean
}

const DNI = { id: 'dni', label: 'DNI o NIE' }
const TSI = { id: 'tsi', label: 'Targeta sanitària' }
const INFORMES = { id: 'informes', label: 'Informes mèdics recents' }
const EMPADRONAMENT = { id: 'padro', label: 'Certificat d’empadronament' }
const RENDA = { id: 'renda', label: 'Declaració de la renda' }
const BANC = { id: 'banc', label: 'Número de compte bancari' }
const PRESSUPOST = { id: 'pressupost', label: 'Pressupost o factura' }
const GRAU = { id: 'grau', label: 'Resolució del grau de discapacitat' }

export const AID_CATALOG: AidInfo[] = [
  {
    kind: 'discapacitat',
    name: 'Reconeixement del grau de discapacitat',
    short: 'Grau de discapacitat',
    icon: IdCard,
    what: 'És la porta d’entrada a gairebé tots els altres ajuts. A partir del 33 %, et donen la targeta.',
    who: 'Qualsevol persona amb una malaltia que li limiti el dia a dia.',
    period: 'once',
    covers: [],
    docs: [DNI, TSI, INFORMES],
    url: 'https://tramits.gencat.cat/ca/tramits/tramits-temes/Reconeixement-o-revisio-del-grau-de-la-discapacitat',
  },
  {
    kind: 'dependencia',
    name: 'Prestació per dependència',
    short: 'Dependència',
    icon: HeartHandshake,
    what: 'Diners cada mes per a qui et cuida a casa, o un servei (ajuda a domicili, centre de dia).',
    who: 'Persones que necessiten ajuda d’una altra per a les tasques del dia a dia.',
    period: 'month',
    covers: ['cures', 'cuidador'],
    legalDays: 180,
    realDays: { days: 261, source: 'Observatori Estatal de la Dependència, 2026' },
    typical: 290,
    docs: [DNI, TSI, INFORMES, EMPADRONAMENT, RENDA, BANC],
    url: 'https://tramits.gencat.cat/ca/tramits/tramits-temes/Reconeixement-de-la-situacio-de-dependencia',
  },
  {
    kind: 'ela-grau3',
    name: 'Grau III+ de dependència per a l’ELA',
    short: 'Grau III+ (ELA)',
    icon: Sparkles,
    what: 'Complement per a cures de 24 hores. Des del març del 2026, fins a 4.929,5 € al mes.',
    who: 'Persones amb ELA en dependència extrema.',
    period: 'month',
    covers: ['cures', 'cuidador'],
    typical: 4929.5,
    docs: [DNI, TSI, INFORMES, BANC],
    url: 'https://tramits.gencat.cat/ca/tramits/tramits-temes/Reconeixement-de-la-situacio-de-dependencia',
    only: 'ELA',
  },
  {
    kind: 'pua',
    name: 'Ajuts d’atenció social a persones amb discapacitat (PUA)',
    short: 'Ajut PUA',
    icon: Accessibility,
    what: 'Paga una part de cadires de rodes, grues, adaptacions del cotxe o de casa.',
    who: 'Persones amb el grau de discapacitat reconegut.',
    period: 'once',
    covers: ['material', 'casa', 'transport'],
    docs: [DNI, GRAU, PRESSUPOST, RENDA, BANC],
    url: 'https://tramits.gencat.cat/ca/tramits/tramits-temes/Prestacio-datencio-social-a-les-persones-amb-discapacitat-PUA',
  },
  {
    kind: 'habitatge',
    name: 'Subvencions per adaptar l’interior de l’habitatge',
    short: 'Adaptar casa',
    icon: House,
    what: 'Ajuda per a obres: canviar la banyera per una dutxa, rampes, portes més amples.',
    who: 'Persones amb discapacitat o dependència, o de més de 70 anys.',
    period: 'once',
    covers: ['casa'],
    docs: [DNI, GRAU, PRESSUPOST, EMPADRONAMENT],
    url: 'https://tramits.gencat.cat/ca/tramits/tramits-temes/Subvencions_arranjament_interior',
  },
  {
    kind: 'targeta',
    name: 'Targeta acreditativa de la discapacitat',
    short: 'Targeta',
    icon: BadgeEuro,
    what: 'Descomptes en transport, museus i impostos. Arriba sola amb el grau del 33 %.',
    who: 'Persones amb un grau de discapacitat del 33 % o més.',
    period: 'once',
    covers: ['transport'],
    docs: [DNI, GRAU],
    url: 'https://tramits.gencat.cat/ca/tramits/tramits-temes/Targeta-acreditativa-de-la-discapacitat',
  },
  {
    kind: 'incapacitat',
    name: 'Incapacitat permanent',
    short: 'Incapacitat',
    icon: Landmark,
    what: 'Pensió de la Seguretat Social si la malaltia no et deixa fer la teva feina.',
    who: 'Persones que han treballat i cotitzat.',
    period: 'month',
    covers: ['feina'],
    docs: [DNI, INFORMES, BANC],
    url: 'https://sede.seg-social.gob.es',
  },
  {
    kind: 'matricula',
    name: 'Matrícula gratuïta a la universitat',
    short: 'Beca universitat',
    icon: GraduationCap,
    what: 'Les universitats catalanes no cobren la matrícula amb un grau del 33 % o més.',
    who: 'Estudiants amb el grau de discapacitat reconegut.',
    period: 'once',
    covers: ['altres'],
    docs: [DNI, GRAU],
    url: 'https://universitats.gencat.cat',
    beca: true,
  },
  {
    kind: 'entitat',
    name: 'Ajuts d’entitats (FEM i altres)',
    short: 'Entitats',
    icon: HandCoins,
    what: 'Fisioteràpia, rehabilitació i atenció psicològica a preu reduït.',
    who: 'Persones amb EM i les seves famílies.',
    period: 'month',
    covers: ['terapia'],
    docs: [DNI, INFORMES],
    url: 'https://www.fem.es',
    beca: true,
  },
]

export const aidInfo = (kind: string): AidInfo | undefined => AID_CATALOG.find((a) => a.kind === kind)
