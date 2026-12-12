import { db, type DiaryEntry, type Episode } from '../db'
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

/** Corregeix un «Com estic»: la fatiga i l'estat que es van dir alhora (es manté l'hora). */
export async function updateState(id: number, o: { fatigue: number; stress: number }) {
  const e = await db.entries.get(id)
  if (!e) return
  await db.entries.update(id, { value: o.fatigue })
  const twin = (await db.entries.where('date').equals(e.date).toArray()).find((x) => x.kind === 'stress' && x.extra === 'moment' && Math.abs(Date.parse(x.at) - Date.parse(e.at)) <= 60_000)
  if (twin) await db.entries.update(twin.id!, { value: o.stress })
  else await db.entries.add({ date: e.date, at: e.at, kind: 'stress', value: o.stress, extra: 'moment', ...(e.retro ? { retro: true } : {}) })
  await syncCheckin(e.date)
}

/**
 * Un episodi amb diversos símptomes són registres que van començar alhora (10 minuts o menys).
 * Editar-lo: els símptomes que es treuen s'esborren, els nous comencen a la mateixa hora i tots comparteixen la intensitat.
 */
export async function updateEpisodeGroup(group: Episode[], o: { types: string[]; intensity: number; note?: string }) {
  const lead = group[0]
  if (!lead) return
  await db.episodes.bulkDelete(group.filter((e) => !o.types.includes(e.type)).map((e) => e.id!))
  for (const [i, type] of o.types.entries()) {
    const note = i === 0 ? o.note || undefined : undefined
    const e = group.find((x) => x.type === type)
    if (e) await db.episodes.update(e.id!, { intensity: o.intensity, note })
    else await db.episodes.add({ start: lead.start, end: lead.end, ongoing: lead.ongoing, type, intensity: o.intensity, note })
  }
  await syncRange(lead.start.slice(0, 10), localDay())
}

export async function endEpisodes(ids: number[]) {
  for (const id of ids) await endEpisode(id)
}

export async function deleteEpisodes(ids: number[]) {
  for (const id of ids) await deleteEpisode(id)
}

/** Agrupa els episodis que van començar alhora (10 minuts o menys): són un sol episodi amb diversos símptomes. */
export function groupEpisodes<T extends Pick<Episode, 'start'>>(eps: T[]): T[][] {
  const groups: T[][] = []
  for (const e of [...eps].sort((a, b) => a.start.localeCompare(b.start))) {
    const last = groups.at(-1)
    if (last && Date.parse(e.start) - Date.parse(last[0].start) <= SAME_EPISODE_MINUTES * 60_000) last.push(e)
    else groups.push([e])
  }
  return groups
}

/** Dies amb febre o infecció anotada (per al model: la febre és una regla fixa). */
export async function feverDays() {
  return (await db.entries.toArray()).filter((e) => e.kind === 'fever').map((e) => e.date)
}

/** «Tinc febre»: un toc l'anota per a aquell dia; un altre la treu. */
export async function toggleFever(date: string) {
  const had = (await db.entries.where('date').equals(date).toArray()).some((e) => e.kind === 'fever')
  if (had) await removeKind(date, 'fever')
  else await db.entries.add({ date, kind: 'fever', value: 1, at: date === localDay() ? localStamp() : `${date}T12:00`, ...(date === localDay() ? {} : { retro: true }) })
}
