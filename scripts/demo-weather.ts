// Desa la meteo real de cada perfil demo (tres anys + previsió) a public/demo-weather/<perfil>.json.
// L'app la fa servir si Open-Meteo no respon (p. ex. sense xarxa a la presentació): npx tsx scripts/demo-weather.ts
import { mkdirSync, writeFileSync } from 'node:fs'
import { PROFILES } from '../src/core/synthetic/profiles'
import { realWeather } from '../src/core/synthetic/generate'
import { addDays } from '../src/core/predictor/features'

const today = new Date().toISOString().slice(0, 10)
mkdirSync('public/demo-weather', { recursive: true })
for (const p of PROFILES) {
  const hours = await realWeather(p.city.lat, p.city.lon, addDays(today, -3 * 365 - 7), today)
  const out = {
    city: p.city.name,
    hour: hours.map((h) => h.hour),
    temp: hours.map((h) => h.temp),
    humidity: hours.map((h) => h.humidity),
    pressure: hours.map((h) => Math.round(h.pressure * 10) / 10),
    code: hours.map((h) => h.code ?? null),
  }
  writeFileSync(`public/demo-weather/${p.id}.json`, JSON.stringify(out))
  console.log(p.id, hours.length, hours[0].hour, hours.at(-1)!.hour)
  await new Promise((r) => setTimeout(r, 1500))
}
