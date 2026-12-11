/**
 * Hora local (decimal) de la sortida i la posta del sol. Fórmula astronòmica aproximada (NOAA),
 * prou precisa (±5 min) per pintar el dia i la nit al gràfic sense demanar res a cap servidor.
 */
export function sunTimes(date: string, lat: number, lon: number) {
  const d = new Date(date + 'T12:00')
  const start = new Date(d.getFullYear(), 0, 0)
  const doy = Math.round((d.getTime() - start.getTime()) / 86_400_000)
  const g = ((2 * Math.PI) / 365) * (doy - 1)
  const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
  const rad = (lat * Math.PI) / 180
  const cosH = (Math.cos((90.833 * Math.PI) / 180) - Math.sin(rad) * Math.sin(decl)) / (Math.cos(rad) * Math.cos(decl))
  const ha = (Math.acos(Math.max(-1, Math.min(1, cosH))) * 180) / Math.PI
  const tz = -d.getTimezoneOffset() // minuts
  const noon = 720 - 4 * lon - eqTime + tz
  return { sunrise: (noon - 4 * ha) / 60, sunset: (noon + 4 * ha) / 60 }
}
