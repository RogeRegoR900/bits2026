import { db, type DiaryEntry } from '../db'
import { localDay, localStamp } from './day'
import { syncCheckin, syncRange } from './summary'

type NewEntry = Omit<DiaryEntry, 'id' | 'at' | 'retro'>

/** Afegeix una anotació al dia indicat. Si el dia ja ha passat, es marca com a retroactiva. */
export async function addEntry(e: NewEntry) {
  const isToday = e.date === localDay()
  if (e.kind === 'sleep') {
    // una sola anotació de son per dia: la nova substitueix l'anterior
    await db.entries.where('date').equals(e.date).filter((x) => x.kind === 'sleep').delete()
  }
  await db.entries.add({ ...e, at: isToday ? localStamp() : `${e.date}T12:00`, ...(isToday ? {} : { retro: true }) })
  await syncCheckin(e.date)
}

export async function deleteEntry(id: number) {
  const e = await db.entries.get(id)
  if (!e) return
  await db.entries.delete(id)
  await syncCheckin(e.date)
}

/** Símptoma o brot. `type` = 'brot' o el nom del símptoma. Queda "en curs" fins que la persona diu que ha passat. */
export async function addEpisode(opts: { type: string; intensity: number; date: string; startedMinutesAgo?: number; note?: string }) {
  const isToday = opts.date === localDay()
  const start = isToday ? localStamp(new Date(Date.now() - (opts.startedMinutesAgo ?? 0) * 60_000)) : `${opts.date}T12:00`
  await db.episodes.add({ start, type: opts.type, intensity: opts.intensity, note: opts.note || undefined, ongoing: isToday })
  await syncRange(start.slice(0, 10), localDay())
}

export async function endEpisode(id: number) {
  const e = await db.episodes.get(id)
  if (!e) return
  await db.episodes.update(id, { end: localStamp(), ongoing: false })
  await syncRange(e.start.slice(0, 10), localDay())
}

export async function deleteEpisode(id: number) {
  const e = await db.episodes.get(id)
  if (!e) return
  await db.episodes.delete(id)
  await syncRange(e.start.slice(0, 10), localDay())
}
