import { factorByKey } from '../../core/catalog'
import { localDay } from '../../core/diary/day'
import type { HourEnergy } from '../../core/predictor'
import { HOUR_FROM, type SharedDay, type SharedLink } from '../../core/share/link'
import type { ShownFactor } from '../today/forecast'
import { FRIEND_OK, FRIEND_WHY } from './friendText'

/** Del dia compartit (compacte) a les peces que fa servir el gràfic del Pronòstic. */
export const curveOf = (d: SharedDay): HourEnergy[] => d.e.map((v, i) => ({ hour: HOUR_FROM + i, energy: v / 100 }))

export const factorsOf = (d: SharedDay): ShownFactor[] =>
  (d.f ?? [])
    .filter(([k]) => factorByKey[k])
    .map(([key, status, hour]) => ({
      key,
      status,
      hour,
      label: factorByKey[key].label,
      why: status === 'ok' ? FRIEND_OK : FRIEND_WHY[key],
      todo: '',
    }))

/**
 * Els dies que es veuen ara. Un dia concret: sempre aquell dia. El dia a dia: des d'avui (de qui obre
 * l'enllaç), tants com s'han compartit.
 */
export const visibleDays = (s: SharedLink, today = localDay()) => (s.m === 'd' ? s.days.slice(0, 1) : s.days.filter((d) => d.d >= today).slice(0, s.s))

/** L'últim dia que porta l'enllaç: després, el dia a dia ja no té previsió. */
export const lastCarried = (s: SharedLink) => s.days[s.days.length - 1]?.d
