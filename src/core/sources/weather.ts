import { db, type WeatherHour } from '../db'

export const DEFAULT_LOCATION = { lat: 41.39, lon: 2.17, name: 'Barcelona' }

/** Open-Meteo: previsió + 7 dies enrere, sense clau d'API. */
export async function fetchWeather(lat = DEFAULT_LOCATION.lat, lon = DEFAULT_LOCATION.lon, signal?: AbortSignal) {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    hourly: 'temperature_2m,relative_humidity_2m,surface_pressure,weather_code',
    past_days: '7',
    forecast_days: '14', // la vista Setmana es pot moure a la setmana que ve
    timezone: 'auto',
  }).toString()
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`)
  const j = await res.json()
  const hours: WeatherHour[] = j.hourly.time.map((t: string, i: number) => ({
    hour: t,
    temp: j.hourly.temperature_2m[i],
    humidity: j.hourly.relative_humidity_2m[i],
    pressure: j.hourly.surface_pressure[i],
    code: j.hourly.weather_code?.[i] ?? undefined,
  }))
  signal?.throwIfAborted()
  await db.weather.bulkPut(hours)
  return hours
}
