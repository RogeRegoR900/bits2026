import { useEffect } from 'react'
import { getPrefs, setPrefs } from '../prefs/prefs'

/** Ubicació del mòbil arrodonida a 2 decimals (~1 km): prou per a la meteo, mai on ets exactament. */
export function locateRounded(): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('unsupported'))
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const r = (x: number) => Math.round(x * 100) / 100
        resolve({ lat: r(p.coords.latitude), lon: r(p.coords.longitude) })
      },
      reject,
      { maximumAge: 600_000, timeout: 10_000 },
    )
  })
}

export const MY_AREA = 'La meva zona'

/** Activa o desactiva la ubicació del mòbil. Si el mòbil no dona permís, es queda apagada. */
export async function setAutoLocation(on: boolean) {
  if (!on) return setPrefs({ locationAuto: false }), true
  try {
    const { lat, lon } = await locateRounded()
    setPrefs({ locationAuto: true, location: { lat, lon, name: MY_AREA } })
    return true
  } catch {
    setPrefs({ locationAuto: false })
    return false
  }
}

/** Amb la ubicació activada, cada cop que s'obre l'app es torna a mirar on ets (sense preguntar res). */
export function AutoLocation() {
  useEffect(() => {
    if (getPrefs().locationAuto) locateRounded().then(({ lat, lon }) => setPrefs({ location: { lat, lon, name: MY_AREA } }), () => {})
  }, [])
  return null
}
