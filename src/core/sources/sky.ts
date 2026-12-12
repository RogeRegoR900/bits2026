import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Moon, Sun, type LucideIcon } from 'lucide-react'
import type { WeatherHour } from '../db'

/**
 * Com és el cel a una hora: icona i nom. Amb el codi WMO d'Open-Meteo si n'hi ha; si no
 * (dades d'abans o sintètiques), una aproximació amb la humitat i la pressió.
 */
export function skyOf(h: WeatherHour): { icon: LucideIcon; label: string } {
  const hour = Number(h.hour.slice(11, 13))
  const night = hour < 8 || hour >= 20
  const code = h.code ?? (h.pressure < 1003 && h.humidity > 85 ? 61 : h.humidity > 88 ? 3 : h.humidity > 75 ? 2 : 0)
  if (code >= 95) return { icon: CloudLightning, label: 'Tempesta' }
  if (code >= 71 && code <= 86 && code !== 80 && code !== 81 && code !== 82) return { icon: CloudSnow, label: 'Neu' }
  if (code >= 61) return { icon: CloudRain, label: 'Pluja' }
  if (code >= 51) return { icon: CloudDrizzle, label: 'Plugim' }
  if (code >= 45) return { icon: CloudFog, label: 'Boira' }
  if (code === 3) return { icon: Cloud, label: 'Ennuvolat' }
  if (code >= 1) return { icon: night ? CloudMoon : CloudSun, label: 'Mig ennuvolat' }
  return { icon: night ? Moon : Sun, label: night ? 'Serè' : 'Assolellat' }
}
