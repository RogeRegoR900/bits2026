import { db, type DiaryEntry } from '../db'
import { clearSkipped } from './ask'
import { localDay, localStamp } from './day'
import { syncCheckin, syncRange } from './summary'

type NewEntry = Omit<DiaryEntry, 'id' | 'at' | 'retro'>

/**
 * Treu les anotacions d'un tipus d'aquell dia. Es llegeixen abans d'esborrar: les files van xifrades
 * i un `filter().delete()` de Dexie les miraria sense desxifrar i no en trobaria cap.
 */
async function removeKind(date: string, kind: DiaryEntry['kind']) {
  const rows = await db.entries.where('date').equals(date).toArray()
  await db.entries.bulkDelete(rows.filter((x) => x.kind === kind).map((x) => x.id))
}

/** Afegeix una anotació al dia indicat. Si el dia ja ha passat, es marca com a retroactiva. */
export async function addEntry(e: NewEntry) {
  const isToday = e.date === localDay()
  if (e.kind === 'sleep') {
    // una sola anotació de son per dia: la nova substitueix l'anterior
    await removeKind(e.date, 'sleep')
  }
  await db.entries.add({ ...e, at: isToday ? localStamp() : `${e.date}T12:00`, ...(isToday ? {} : { retro: true }) })
  await syncCheckin(e.date)
}

/** Corregeix un dia passat: el valor nou substitueix el que hi havia d'aquell tipus. */
export async function replaceEntry(e: NewEntry) {
  await removeKind(e.date, e.kind)
  // Zero minuts d'activitat és no tenir-ne cap d'anotada.
  if (e.kind === 'activity' && !e.minutes) await syncCheckin(e.date)
  else await addEntry(e)
}

export async function deleteEntry(id: number) {
  const e = await db.entries.get(id)
  if (!e) return
  if (e.kind === 'fatigue' && e.date === localDay()) clearSkipped()
  await db.entries.delete(id)
  await syncCheckin(e.date)
}

/** Esborra un «Com estic» sencer: la fatiga i l'estrès que es van dir alhora. El son i l'activitat del dia es queden. */
export async function deleteState(id: number) {
  const e = await db.entries.get(id)
  if (!e) return
  const twins = (await db.entries.where('date').equals(e.date).toArray()).filter((x) => x.kind === 'stress' && x.extra === 'moment' && Math.abs(Date.parse(x.at) - Date.parse(e.at)) <= 60_000)
  await db.entries.bulkDelete(twins.map((x) => x.id!))
  await deleteEntry(id)
}

/** Dos registres del mateix tipus separats 10 minuts o menys són el mateix episodi. */
export const SAME_EPISODE_MINUTES = 10

const episodeStart = (date: string, startedMinutesAgo = 0) => (date === localDay() ? localStamp(new Date(Date.now() - startedMinutesAgo * 60_000)) : `${date}T12:00`)

/** Episodis que ja hi ha al voltant de l'hora d'inici d'un registre nou (del més antic al més nou). */
export function recentEpisodes(date: string, startedMinutesAgo?: number) {
  const at = Date.parse(episodeStart(date, startedMinutesAgo))
  const margin = SAME_EPISODE_MINUTES * 60_000
  return db.episodes
    .where('start')
    .between(localStamp(new Date(at - margin)), localStamp(new Date(at + margin)), true, true)
    .toArray()
}

/**
 * Símptoma o brot. `type` = 'brot' o el nom del símptoma. Queda "en curs" fins que la persona diu que ha passat.
 * No es repeteix: si ja n'hi ha un del mateix tipus a 10 minuts o menys, s'actualitza (p. ex. ha pujat la intensitat).
 */
export async function addEpisode(opts: { type: string; intensity: number; date: string; startedMinutesAgo?: number; note?: string }) {
  const isToday = opts.date === localDay()
  const same = (await recentEpisodes(opts.date, opts.startedMinutesAgo)).filter((e) => e.type === opts.type).at(-1)
  const start = same?.start ?? episodeStart(opts.date, opts.startedMinutesAgo)
  if (same) await db.episodes.update(same.id!, { intensity: opts.intensity, note: opts.note || same.note, ongoing: isToday, end: undefined })
  else await db.episodes.add({ start, type: opts.type, intensity: opts.intensity, note: opts.note || undefined, ongoing: isToday })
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
  if (e.start.startsWith(localDay())) clearSkipped()
  await db.episodes.delete(id)
  await syncRange(e.start.slice(0, 10), localDay())
}
