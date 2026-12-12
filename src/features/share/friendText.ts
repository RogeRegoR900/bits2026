import type { FactorKey } from '../../core/catalog'
import type { FactorStatus } from '../../core/share/link'

/** Textos per a qui rep l'enllaç: en tercera persona, curts i sense alarmar. */
export const FRIEND_SAY: Record<FactorStatus, string> = {
  ok: 'li va bé',
  warn: 'compte',
  risk: 'li pesa',
}

export const FRIEND_WHY: Record<FactorKey, string> = {
  heat: 'La calor li pot fer pujar el cansament una estona. Quan el cos es refreda, passa.',
  cold: 'El fred li pot fer més rígids els músculs.',
  firstCold: 'Els primers freds de la temporada li poden treure energia.',
  tempChange: 'Un canvi brusc de temperatura li pot treure energia.',
  humidity: 'Amb molta humitat, el dia se li pot fer més pesat.',
  pressure: 'Quan baixa la pressió de l’aire, a algunes persones els costa més.',
  daylight: 'Amb poques hores de llum, l’energia s’acaba abans.',
  sleep: 'Com ha dormit compta molt en l’energia del dia.',
  stress: 'L’estrès dels últims dies fa que el cos es recuperi més a poc a poc.',
  activity: 'L’esforç dels últims dies es pot notar avui.',
  heartRate: 'El seu cos va més carregat que de costum.',
  accumulatedFatigue: 'El cansament dels últims dies s’acumula.',
  recentRelapse: 'Fa poc que ha tingut un brot: els dies següents poden ser més fluixos.',
  fever: 'La febre pot empitjorar els símptomes una estona.',
}

export const FRIEND_OK = 'Avui això li juga a favor.'
