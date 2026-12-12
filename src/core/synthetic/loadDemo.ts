import { setPrefs, getPrefs } from '../prefs/prefs'
import { generateDemo } from './generate'
import { profileById } from './profiles'

/** Carrega un perfil demo: preferències (ciutat, malaltia, rellotge) + un any de dades. */
export async function loadDemo(id: string) {
  const p = profileById(id)
  if (!p) throw new Error(`Perfil desconegut: ${id}`)
  setPrefs({
    name: p.name,
    condition: p.condition,
    sensitivity: p.sensitivity,
    location: p.city,
    locationAuto: false,
    wearable: p.wearable,
    consents: { ...getPrefs().consents, weather: true, wearable: !!p.wearable },
    onboarded: true,
    demo: p.id,
  })
  return generateDemo(p, { careRate: getPrefs().careRate })
}
