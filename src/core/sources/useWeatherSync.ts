import { useEffect } from 'react'
import { usePrefs } from '../prefs/prefs'
import { fetchWeather } from './weather'

/** Actualitza la meteo en obrir l'app si hi ha consentiment. Sense connexió, es fa servir la cache. */
export function useWeatherSync() {
  const { consents, location } = usePrefs()
  useEffect(() => {
    if (!consents.weather) return
    fetchWeather(location.lat, location.lon).catch(() => {})
  }, [consents.weather, location.lat, location.lon])
}
