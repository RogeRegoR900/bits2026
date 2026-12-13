import { useEffect } from 'react'
import { usePrefs } from '../prefs/prefs'
import { fetchWeather } from './weather'

/** Actualitza la meteo en obrir l'app si hi ha consentiment. Sense connexió, es fa servir la cache. */
export function useWeatherSync() {
  const { consents, location } = usePrefs()
  useEffect(() => {
    if (!consents.weather) return
    // En canviar de lloc s'atura la petició anterior: si arribés tard, taparia la meteo nova amb la vella.
    const ctrl = new AbortController()
    const load = () => fetchWeather(location.lat, location.lon, ctrl.signal).catch(() => {})
    load()
    // Si no hi havia connexió en activar-la, es torna a provar quan torni.
    addEventListener('online', load)
    return () => {
      ctrl.abort()
      removeEventListener('online', load)
    }
  }, [consents.weather, location.lat, location.lon])
}
