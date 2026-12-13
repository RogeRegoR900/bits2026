const pad = (n: number) => String(n).padStart(2, '0')

/** Dia LOCAL (YYYY-MM-DD). `isoDay` dóna el dia en UTC i entre mitjanit i les 2 h desplaça el registre al dia anterior. */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Instant local sense zona (YYYY-MM-DDTHH:mm), el mateix format que les dades sintètiques. */
export const localStamp = (d = new Date()) => `${localDay(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`

export const hoursSince = (stamp: string, now = new Date()) => (now.getTime() - Date.parse(stamp)) / 3_600_000

/** Quant fa o quant ha durat: minuts per sota d'una hora (acabat d'anotar no és «fa 1 h»). */
export function lastedText(hrs: number) {
  if (hrs >= 36) return `${Math.round(hrs / 24)} dies`
  const min = Math.max(1, Math.round(hrs * 60))
  return min < 60 ? `${min} min` : `${Math.round(hrs)} h`
}

export function dayName(date: string, today = localDay()) {
  const diff = Math.round((Date.parse(today + 'T12:00') - Date.parse(date + 'T12:00')) / 86_400_000)
  if (diff === 0) return 'Avui'
  if (diff === 1) return 'Ahir'
  if (diff === 2) return "Abans d’ahir"
  return date
}

export const timeOf = (stamp: string) => stamp.slice(11, 16)
