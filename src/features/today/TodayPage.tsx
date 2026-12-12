import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarCheck, ChevronLeft, ChevronRight, CircleCheck, CircleHelp, Coins, Dices, History, Lightbulb, Moon, Repeat, Trash2, TriangleAlert, Trophy, X, Zap, type LucideIcon } from 'lucide-react'
import { Tired } from '../../core/icons'
import { SECTION_TITLE, StatTile } from '../../ui/kit'
import { eur } from '../../core/costs/categories'
import { expand } from '../../core/costs/hiddenCost'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useMemo, useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router'
import { HeaderCenter } from '../../app/HeaderSlot'
import { factorByKey, symptomByKey, type SymptomKey } from '../../core/catalog'
import { db, type WeatherHour } from '../../core/db'
import { lastStateAt, markSkipped, shouldAsk } from '../../core/diary/ask'
import { localDay } from '../../core/diary/day'
import { usePrefs } from '../../core/prefs/prefs'
import { addDays, bandEdges, bandOf, contributionsAt, energyAt, energyCurve, horizonMargin, nowcast, wellbeing, type EpisodePattern, type Horizon, type Nowcast, type Prediction } from '../../core/predictor'
import type { OpenWeights } from '../../core/predictor/types'
import { BAND_COLOR, Gauge } from '../../ui/Gauge'
import { Leaves } from '../../ui/Leaves'
import { Sheet } from '../../ui/Sheet'
import { releaseSaved } from '../../ui/savedDay'
import { CheckinForm } from '../checkin/CheckinForm'
import { LongSymptomAlert } from '../checkin/LongSymptomAlert'
import { deleteEpisode, deleteState, endEpisode } from '../../core/diary/actions'
import { hoursSince } from '../../core/diary/day'
import { EPISODE_INTENSITY, episodeLabel } from '../../core/diary/options'
import type { Episode } from '../../core/db'
import { ShareButton } from '../share/ShareSheet'
import { usePrediction } from '../prediction/usePrediction'
import { EnergyChart, type Mark, type Point } from './EnergyChart'
import { STATUS, WEEKDAY, WEEKDAY_LONG, bestWindow, dayOf, explainFactor, longDate, topFactors, type ShownFactor } from './forecast'
import { useLayers } from './layers'

type View = 'avui' | 'dema' | 'setmana'
const TABS: { key: View; label: string }[] = [
  { key: 'avui', label: 'Avui' },
  { key: 'dema', label: 'Demà' },
  { key: 'setmana', label: 'Setmana' },
]

function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])
  return now
}

/** Detall d'un factor: número, «Per què?» i «Què pots fer». */
function FactorSheet({ f, points, onClose }: { f?: ShownFactor; points?: number; onClose: () => void }) {
  const c = f ? STATUS[f.status] : undefined
  const Icon = f ? factorByKey[f.key].icon : undefined
  return (
    <Sheet open={!!f} title={f?.label ?? ''} onClose={onClose}>
      {f && c && Icon && (
        <div className="grid gap-3">
          <div className="flex items-center gap-4 rounded-card p-4" style={{ background: c.card }}>
            <span className="grid size-14 shrink-0 place-items-center rounded-full" style={{ background: c.bg, color: c.fg }}>
              <Icon size={28} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="flex-1 text-caption font-bold" style={{ color: c.fg }}>
              {c.say}
            </span>
            {points !== undefined && Math.abs(points) >= 0.5 && (
              <span className="num text-display" style={{ color: c.fg }}>
                {points > 0 ? '+' : '−'}
                {Math.abs(Math.round(points))}
              </span>
            )}
          </div>
          <p className="text-body leading-snug text-ink">
            <b>Per què? </b>
            {f.why}
          </p>
          <p className="flex gap-2 rounded-card bg-bg p-4 text-body leading-snug text-ink">
            <Lightbulb size={22} strokeWidth={2.2} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            {f.todo}
          </p>
        </div>
      )}
    </Sheet>
  )
}

const hourOf = (stamp: string) => Number(stamp.slice(11, 13)) + Number(stamp.slice(14, 16)) / 60

/**
 * Fitxa d'un episodi registrat (en tocar-lo al gràfic), com la dels factors: què, quan, com de fort,
 * quant ha durat i què et pesava a aquella hora.
 */
function EpisodeSheet({ e, p, w, hours, best, date, onClose }: { e?: Episode; p: Prediction; w: OpenWeights; hours: WeatherHour[]; best: string; date: string; onClose: () => void }) {
  const nav = useNavigate()
  const Icon = e ? (e.type === 'brot' ? TriangleAlert : (symptomByKey[e.type as SymptomKey]?.icon ?? TriangleAlert)) : undefined
  const at = e ? hours.find((x) => Number(x.hour.slice(11, 13)) === Math.round(hourOf(e.start)) % 24) : undefined
  const weighed = e
    ? contributionsAt(p, w, at)
        .filter((c) => c.points <= -1)
        .sort((a, b) => a.points - b.points)
        .slice(0, 3)
    : []
  const hrs = e ? (e.end ? (Date.parse(e.end) - Date.parse(e.start)) / 3_600_000 : hoursSince(e.start)) : 0
  const lasted = hrs >= 36 ? `${Math.round(hrs / 24)} dies` : `${Math.max(1, Math.round(hrs))} h`
  return (
    <Sheet open={!!e} title={e ? episodeLabel(e.type) : ''} onClose={onClose}>
      {e && Icon && (
        <div className="grid gap-3">
          <div className="flex items-center gap-4 rounded-card bg-danger-card p-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-danger-soft text-danger">
              <Icon size={28} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="flex-1 text-caption font-bold text-danger">{EPISODE_INTENSITY.find((i) => i.value === e.intensity)?.label ?? `Intensitat ${e.intensity}`}</span>
            <span className="num text-display text-danger">{e.start.slice(11, 16)}</span>
          </div>
          {e.ongoing ? (
            <div className="flex items-center gap-3 rounded-card bg-bg p-4">
              <span className="flex-1 text-body text-ink">
                <b>En curs</b>, fa {lasted}
              </span>
              <button onClick={() => endEpisode(e.id!)} className="min-h-12 rounded-full bg-primary-soft px-4 font-bold text-primary">
                Ja ha passat
              </button>
            </div>
          ) : (
            e.end && (
              <p className="text-body text-ink">
                <b>Va durar </b>
                {lasted}
              </p>
            )
          )}
          {e.note && <p className="rounded-card bg-bg p-4 text-body italic leading-snug text-ink">{e.note}</p>}
          {weighed.length > 0 && (
            <>
              <p className="text-body font-bold text-ink">A aquella hora et pesava</p>
              <ul className="grid gap-2">
                {weighed.map((c) => {
                  // Aquí només hi ha el que pesava: etiqueta en contra («Fred», no «Sense fred»).
                  const f = explainFactor(p.factors.find((x) => x.key === c.key)!, hours, best, Math.max(0.1, -c.points / 100))
                  const FIcon = factorByKey[f.key].icon
                  return (
                    <li key={c.key} className="flex min-h-12 items-center gap-3">
                      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft">
                        <FIcon size={22} strokeWidth={2.2} aria-hidden="true" />
                      </span>
                      <span className="flex-1 truncate text-caption font-semibold text-ink">{f.label}</span>
                      <span className="num grid h-8 min-w-11 place-items-center rounded-full bg-danger-soft px-2.5 text-caption text-danger">−{Math.abs(Math.round(c.points))}</span>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
          <button
            onClick={() => {
              onClose()
              nav(`/diari?dia=${date}`)
            }}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-line bg-surface font-bold text-ink"
          >
            <CalendarCheck size={22} strokeWidth={2.2} aria-hidden="true" />
            Obre el dia al Diari
          </button>
          <button onClick={() => { deleteEpisode(e.id!); onClose() }} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-danger-soft font-bold text-danger">
            <Trash2 size={22} strokeWidth={2.2} aria-hidden="true" />
            Esborra
          </button>
        </div>
      )}
    </Sheet>
  )
}

/**
 * «Què m'afecta»: cada factor, el que t'ajuda a l'esquerra (verd) i el que et pesa a la dreta (vermell).
 * Segueix l'hora que es mira al gràfic: la calor, el fred i la humitat canvien amb l'hora.
 */
/** Una fila de «Què m'afecta»: un factor del model o una cosa d'avui (episodi, «Com estic», dies semblants). */
interface Row {
  key: string
  icon: LucideIcon
  label: string
  points: number
  /** Color: verd si ajuda, groc si pesa una mica, vermell si pesa molt. Per defecte, segons els punts. */
  tone?: Tone
  onPick: () => void
}

type Tone = 'good' | 'warn' | 'bad'
/** Per a les files que no són factors del model: fins a −5 punts és «vigila» (groc). */
const toneOf = (points: number): Tone => (points >= 0 ? 'good' : points > -5 ? 'warn' : 'bad')
const TONE: Record<Tone, string> = {
  good: 'bg-good-soft text-good',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-danger-soft text-danger',
}
const TONE_OF_STATUS = { ok: 'good', warn: 'warn', risk: 'bad' } as const

function Affects({ p, w, hour, when, hours, best, extra, onPick }: { p: Prediction; w: OpenWeights; hour?: number; when: string; hours: WeatherHour[]; best: string; extra: Row[]; onPick: (f: ShownFactor, points: number) => void }) {
  const at = hour !== undefined ? hours.find((h) => Number(h.hour.slice(11, 13)) === Math.round(hour) % 24) : undefined
  const slope = p.risk * (1 - p.risk) * 100 || 1
  const model: Row[] = contributionsAt(p, w, at).map((c) => {
    // L'etiqueta i el text segueixen el signe d'aquesta hora (punts positius = t'ajuda).
    const f = explainFactor(p.factors.find((x) => x.key === c.key)!, hours, best, -c.points / slope)
    return { key: c.key, icon: factorByKey[f.key].icon, label: f.label, points: c.points, tone: TONE_OF_STATUS[f.status], onPick: () => onPick(f, c.points) }
  })
  const rows = [...extra, ...model]
    .filter((r) => Math.abs(r.points) >= 1)
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
    .slice(0, 6)
  const max = Math.max(4, ...rows.map((r) => Math.abs(r.points)))
  return (
    <section aria-labelledby="affects" className="mt-2">
      <h2 id="affects" className={SECTION_TITLE}>
        Què m’afecta {when}
      </h2>
      <ul className="grid gap-2">
        {rows.map((r) => {
          const Icon = r.icon
          const helps = r.points > 0
          const tone = TONE[r.tone ?? toneOf(r.points)]
          const bw = `${(Math.abs(r.points) / max) * 100}%`
          const n = `${helps ? '+' : '−'}${Math.abs(Math.round(r.points))}`
          return (
            <li key={r.key}>
              <button onClick={r.onPick} className="grid min-h-12 w-full grid-cols-[1fr_44px_1fr] items-center gap-2" aria-label={`${r.label}: ${n} punts`}>
                <span className="flex items-center justify-end gap-2">
                  {!helps && <span className="truncate text-caption font-semibold text-muted">{r.label}</span>}
                  {helps && (
                    <motion.span initial={{ width: 0 }} animate={{ width: bw }} className={`num flex h-8 min-w-11 items-center justify-start rounded-full px-2.5 text-caption ${tone}`}>
                      {n}
                    </motion.span>
                  )}
                </span>
                <span className="grid size-12 place-items-center rounded-full bg-surface text-ink shadow-soft">
                  <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
                </span>
                <span className="flex items-center gap-2">
                  {helps && <span className="truncate text-caption font-semibold text-muted">{r.label}</span>}
                  {!helps && (
                    <motion.span initial={{ width: 0 }} animate={{ width: bw }} className={`num flex h-8 min-w-11 items-center justify-end rounded-full px-2.5 text-caption ${tone}`}>
                      {n}
                    </motion.span>
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Fitxa senzilla per a les files que no són factors del model: punts, per què i (si cal) què pots fer. */
function InfoSheet({ info, onClose }: { info: { icon: LucideIcon; title: string; points: number; why: string; todo?: string; onDelete?: () => void } | null; onClose: () => void }) {
  const tone = toneOf(info?.points ?? 0)
  const card = { good: 'bg-good-soft', warn: 'bg-warn-card', bad: 'bg-danger-card' }[tone]
  const badge = { good: 'bg-surface text-good', warn: 'bg-warn-soft text-warn', bad: 'bg-danger-soft text-danger' }[tone]
  const num = { good: 'text-good', warn: 'text-warn', bad: 'text-danger' }[tone]
  const Icon = info?.icon
  return (
    <Sheet open={!!info} title={info?.title ?? ''} onClose={onClose}>
      {info && Icon && (
        <div className="grid gap-3">
          <div className={`flex items-center gap-4 rounded-card p-4 ${card}`}>
            <span className={`grid size-14 shrink-0 place-items-center rounded-full ${badge}`}>
              <Icon size={28} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="flex-1" />
            <span className={`num text-display ${num}`}>
              {info.points > 0 ? '+' : '−'}
              {Math.abs(Math.round(info.points))}
            </span>
          </div>
          <p className="text-body leading-snug text-ink">
            <b>Per què? </b>
            {info.why}
          </p>
          {info.todo && (
            <p className="flex gap-2 rounded-card bg-bg p-4 text-body leading-snug text-ink">
              <Lightbulb size={22} strokeWidth={2.2} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
              {info.todo}
            </p>
          )}
          {info.onDelete && (
            <button onClick={() => { info.onDelete!(); onClose() }} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-danger-soft font-bold text-danger">
              <Trash2 size={22} strokeWidth={2.3} aria-hidden="true" />
              Esborra
            </button>
          )}
        </div>
      )}
    </Sheet>
  )
}

const clock = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`
const episodeIcon = (e: Episode) => (e.type === 'brot' ? TriangleAlert : (symptomByKey[e.type as SymptomKey]?.icon ?? TriangleAlert))
type Info = NonNullable<Parameters<typeof InfoSheet>[0]['info']>

/** Un «Com estic» d'avui: anotació, hora i energia que va dir la persona. */
type Report = Point & { id: number }
/** Fitxa d'un «Com estic»: quan es va dir, quant pesa a l'hora que es mira i «Esborra». */
const checkInfo = (c: Report, points: number): Info => ({
  icon: CircleCheck,
  title: `Com estàs (${clock(c.hour)})`,
  points,
  why: `A les ${clock(c.hour)} vas anotar una fatiga de ${Math.round((1 - c.energy) * 10)} sobre 10. La previsió parteix d’aquí i, com més hores passen, menys hi pesa.`,
  onDelete: () => deleteState(c.id),
})

/**
 * Files de «Què m'afecta» que no són factors del model: dies semblants (qualsevol dia) i, avui,
 * cada episodi, el risc que es repeteixi i cada «Com estic», amb els punts a l'hora que es mira.
 */
function liveRows({ checks, live, lookAt, prediction, pattern, openEpisode, openInfo }: { checks: Report[]; live: Nowcast; lookAt?: number; prediction: Prediction; pattern: EpisodePattern; openEpisode: (id: number) => void; openInfo: (i: Info) => void }): Row[] {
  const rows: Row[] = []
  const s = prediction.similar
  if (s) {
    const points = -0.68 * (prediction.risk - s.modelRisk) * 100
    rows.push({
      key: 'similar',
      icon: History,
      label: 'Dies semblants',
      points,
      onPick: () =>
        openInfo({
          icon: History,
          title: 'Dies semblants',
          points,
          why: `Hem buscat els ${s.days} dies del teu historial que més s’assemblen a aquest (temps, son, estrès...), sobretot els recents. ${s.bad} de ${s.days} van anar malament; per això la previsió ${points < 0 ? 'baixa' : 'puja'} una mica.`,
        }),
    })
  }
  const u = prediction.uncertainty
  if (u && Math.abs(prediction.risk - u.pointRisk) >= 0.005) {
    const points = -0.68 * (prediction.risk - u.pointRisk) * 100
    rows.push({
      key: 'uncertain',
      icon: CircleHelp,
      label: 'Incertesa',
      points,
      onPick: () =>
        openInfo({
          icon: CircleHelp,
          title: 'Incertesa',
          points,
          why: `Hi ha coses d’aquest dia que encara no sabem: com dormiràs, l’estrès o el temps exacte. Com més lluny és el dia, menys se sap, i la previsió s’acosta al teu dia habitual. Si ho sabéssim tot, el risc seria d’un ${Math.round(u.pointRisk * 100)} %; comptant el que no sabem, és d’un ${Math.round(prediction.risk * 100)} %.`,
        }),
    })
  }
  if (!live) return rows
  // Sense hora triada (un altre dia), els punts són la mitjana de les hores de dia, com el benestar.
  const day = Array.from({ length: 13 }, (_, i) => 9 + i)
  const at = (part: Nowcast['parts'][number]) => (lookAt !== undefined ? part.delta(lookAt) : day.reduce((a, h) => a + part.delta(h), 0) / day.length) * 100
  for (const part of live.parts) {
    const points = at(part)
    const e = part.episode
    if (part.kind === 'episode' && e) rows.push({ key: `ep${e.id}`, icon: episodeIcon(e), label: episodeLabel(e.type), points, onPick: () => openEpisode(e.id!) })
    if (part.kind === 'repeat') {
      const pct = Math.round((live.repeatChance ?? 0) * 100)
      const why = pattern.days >= 3
        ? `Dels teus ${pattern.days} dies amb algun episodi, en ${pattern.repeats} te’n va venir un altre més tard, unes ${Math.round(pattern.gap)} h després. Comptant l’estona que ja ha passat sense que torni, la probabilitat que torni avui és d’un ${pct} %.`
        : `Encara tens pocs episodis anotats per saber el teu patró; fem servir el més habitual. La probabilitat que torni avui és d’un ${pct} %.`
      rows.push({ key: 'repeat', icon: Repeat, label: 'Que torni avui', points, onPick: () => openInfo({ icon: Repeat, title: 'Que torni avui', points, why, todo: 'Si pots, deixa les hores que vénen per a coses tranquil·les.' }) })
    }
    if (part.kind === 'unforeseen') {
      const pct = Math.round((live.unforeseenChance ?? 0) * 100)
      const peak = pattern.startHour.indexOf(Math.max(...pattern.startHour))
      const why = `Encara no sabem si tindràs algun episodi. Amb la previsió d’aquest dia i el teu historial, la probabilitat és d’un ${pct} %; els teus solen començar cap a les ${peak} h. Per això la corba baixa una mica i la franja s’eixampla cap avall.`
      rows.push({ key: 'unforeseen', icon: Dices, label: 'Imprevistos', points, onPick: () => openInfo({ icon: Dices, title: 'Imprevistos', points, why }) })
    }
    if (part.kind === 'check' && part.at !== undefined) {
      const at = part.at
      rows.push({
        key: `ck${at}`,
        icon: CircleCheck,
        label: `Com estàs (${clock(at)})`,
        points,
        onPick: () => openInfo(checkInfo(checks.find((c) => c.hour === at)!, points)),
      })
    }
  }
  return rows
}

/** Soroll determinista (mateix dia i hora → mateix valor). */
const noise = (seed: string) => {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return ((h >>> 0) % 1000) / 1000 - 0.5
}

const NO_HOURS: WeatherHour[] = []

function useDay(date: string, prediction: Prediction) {
  const hours = useLiveQuery(() => db.weather.where('hour').startsWith(date).toArray(), [date]) ?? NO_HOURS
  const curve = useMemo(() => energyCurve(prediction.risk, hours, 6, 24), [prediction.risk, hours])
  const win = bestWindow(curve)
  return { hours, curve, win, factors: topFactors(prediction, hours, win.label) }
}

/** Fins ara: un punt cada mitja hora del rellotge (simulat a la demo) i els «Com estic» de la persona. */
function usePast(date: string) {
  const entries = useLiveQuery(() => db.entries.where('date').equals(date).toArray(), [date]) ?? []
  const eps = useLiveQuery(() => db.episodes.where('start').startsWith(date).toArray(), [date]) ?? []
  const checks: Report[] = entries
    .filter((e) => e.kind === 'fatigue' && !e.retro)
    .map((e) => ({ id: e.id!, hour: Number(e.at.slice(11, 13)) + Number(e.at.slice(14, 16)) / 60, energy: 1 - e.value / 10 }))
  const episodes: Mark[] = eps.map((e) => ({
    id: e.id!,
    hour: Number(e.start.slice(11, 13)) + Number(e.start.slice(14, 16)) / 60,
    icon: episodeIcon(e),
    label: episodeLabel(e.type),
  }))
  return { checks, episodes, eps }
}

function DayView({ date, prediction, weights, pattern, horizon, isToday, showDate, onScore, enter = 1 }: { date: string; prediction: Prediction; weights: OpenWeights; pattern: EpisodePattern; horizon: Horizon; isToday: boolean; showDate: boolean; onScore: Score; /** D'on entra: 1 des de la dreta (endavant), -1 des de l'esquerra. */ enter?: number }) {
  const { hours, curve: forecast, win, factors } = useDay(date, prediction)
  const { wearable } = usePrefs()
  const [layers, toggle] = useLayers()
  const [info, setInfo] = useState<Parameters<typeof InfoSheet>[0]['info']>(null)
  const [picked, setPicked] = useState<{ f: ShownFactor; points?: number } | null>(null)
  const now = useNow()
  const h = now.getHours() + now.getMinutes() / 60
  const nowHour = isToday && h >= 6 ? h : undefined
  const lastAt = useLiveQuery(() => lastStateAt(), [])
  const lastState = lastAt ? Number(lastAt.slice(11, 13)) + Number(lastAt.slice(14, 16)) / 60 : 6
  const daysAhead = Math.round((Date.parse(date) - Date.parse(localDay(now))) / 86_400_000)
  const { checks, episodes, eps } = usePast(date)
  // Avui, la previsió es corregeix amb el que ja ha passat (episodis, «Com estic» i el teu patró).
  // Qualsevol dia, el que encara no ha passat (imprevistos) baixa les hores que vénen.
  const live = useMemo(() => nowcast(forecast, date, isToday ? eps : [], isToday ? checks : [], pattern, nowHour, prediction.risk), [isToday, forecast, date, eps, checks, pattern, nowHour, prediction.risk])
  const curve = live.curve
  // Rellotge simulat (demo): segueix la corba corregida, amb una mica de soroll.
  const measured: Point[] = []
  if (wearable && nowHour !== undefined)
    for (let t = 7; t <= nowHour; t += 0.5) measured.push({ hour: t, energy: Math.max(0.05, Math.min(0.98, energyAt(curve, t) + noise(date + t) * 0.12)) })
  const [epId, setEpId] = useState<number | null>(null)
  const [scrub, setScrub] = useState<number | null>(null)
  const score = wellbeing(curve, scrub ?? nowHour)
  const caption = scrub !== null ? `a les ${Math.floor(scrub)}:${String(Math.round((scrub % 1) * 60)).padStart(2, '0')}` : nowHour !== undefined ? 'ara' : 'de mitjana'
  useEffect(() => onScore(score, caption, scrub !== null ? () => setScrub(null) : undefined), [score, caption, scrub, onScore])
  const lookAt = scrub ?? nowHour
  const pts = contributionsAt(prediction, weights, lookAt !== undefined ? hours.find((x) => Number(x.hour.slice(11, 13)) === Math.round(lookAt) % 24) : undefined)
  const extra = liveRows({ checks, live, lookAt, prediction, pattern, openEpisode: setEpId, openInfo: setInfo })
  return (
    <motion.div initial={{ opacity: 0, x: 16 * enter }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
      {showDate && <h1 className="mb-2 text-center text-title">{longDate(date)}</h1>}
      <EnergyChart
        curve={curve}
        hours={hours}
        factors={factors}
        now={nowHour !== undefined ? { hour: nowHour, text: `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}` } : undefined}
        confidence={prediction.confidence}
        margin={(t) => {
          // Hores des d'ara, també per a demà i els altres dies: la franja continua on l'havia deixat avui.
          // L'estat es compta des de l'última vegada que l'has dit (si avui no, des de les 6 h).
          const m = horizonMargin(horizon, daysAhead * 24 + t - h, daysAhead * 24 + t - Math.min(h, lastState))
          const s = live.spread(t)
          return { up: m + s.up, down: Math.hypot(m, s.down) }
        }}
        layers={layers}
        onToggle={toggle}
        measured={measured}
        reports={isToday ? checks : undefined}
        onReport={(id) => {
          const c = checks.find((x) => x.id === id)
          const part = c && live.parts.find((x) => x.kind === 'check' && x.at === c.hour)
          if (c) setInfo(checkInfo(c, (part?.delta(lookAt ?? c.hour) ?? 0) * 100))
        }}
        episodes={episodes}
        onEpisode={setEpId}
        label={`Energia per hores, ${longDate(date)}. Millor moment ${win.label}`}
        onPick={(i) => setPicked({ f: factors[i], points: pts.find((x) => factorKeyOf(x.key) === factors[i].key)?.points })}
        scrub={scrub}
        onScrub={setScrub}
      />
      <Affects p={prediction} w={weights} hour={lookAt} when={scrub !== null ? caption : nowHour !== undefined ? 'ara' : 'aquest dia'} hours={hours} best={win.label} extra={extra} onPick={(f, points) => setPicked({ f, points })} />
      <InfoSheet info={info} onClose={() => setInfo(null)} />
      <EpisodeSheet e={eps.find((x) => x.id === epId)} p={prediction} w={weights} hours={hours} best={win.label} date={date} onClose={() => setEpId(null)} />
      <FactorSheet f={picked?.f} points={picked?.points} onClose={() => setPicked(null)} />
    </motion.div>
  )
}

/** Mapa variable del model → factor del catàleg (per trobar els punts d'un factor tocat al gràfic). */
const factorKeyOf = (k: string) =>
  ({ tempMax: 'heat', coldMin: 'cold', firstCold: 'firstCold', tempDelta24h: 'tempChange', daylight: 'daylight', humidity: 'humidity', pressureDrop24h: 'pressure', sleepHours: 'sleep', stress: 'stress', activity: 'activity', fatigue3d: 'accumulatedFatigue', daysSinceRelapse: 'recentRelapse', restingHrDelta: 'heartRate' })[k]

/**
 * Setmana de dilluns a diumenge: barres amb bigoti i color d'estat. Els dies passats es veuen
 * apagats i ratllats i obren la fitxa del Diari; els que vénen obren el dia per hores.
 */
const MONTH_SHORT = ['gen.', 'febr.', 'març', 'abr.', 'maig', 'juny', 'jul.', 'ag.', 'set.', 'oct.', 'nov.', 'des.']

function WeekView({ week, pattern, horizon, onOpen, onScore }: { week: { date: string; prediction: Prediction }[]; pattern: EpisodePattern; horizon: Horizon; onOpen: (date: string) => void; onScore: Score }) {
  const nav = useNavigate()
  const today = localDay()
  const thisMonday = addDays(today, -((dayOf(today).getDay() + 6) % 7))
  // Es llisca cap al futur fins on arriba la previsió, i es pot tornar fins a aquesta setmana (el passat és al Diari).
  const lastForecast = week[week.length - 1]?.date ?? today
  const maxOffset = Math.floor((Date.parse(lastForecast) - Date.parse(thisMonday)) / (7 * 86_400_000))
  const [offset, setOffset] = useState(0)
  const [dir, setDir] = useState(0)
  const go = (d: number) => {
    const next = Math.max(0, Math.min(maxOffset, offset + d))
    if (next === offset) return
    setDir(d)
    setOffset(next)
  }
  const monday = addDays(thisMonday, offset * 7)
  const sunday = addDays(monday, 6)
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const weather = useLiveQuery(() => db.weather.where('hour').between(monday, addDays(monday, 8)).toArray(), [monday]) ?? NO_HOURS
  const checkins = useLiveQuery(() => db.checkins.where('date').between(monday, sunday, true, true).toArray(), [monday, sunday]) ?? []
  const rows = days.map((date) => {
    const pred = week.find((w) => w.date === date)?.prediction
    const past = date < today
    const hours = weather.filter((h) => h.hour.startsWith(date))
    const score = pred ? wellbeing(nowcast(energyCurve(pred.risk, hours, 6, 24), date, [], [], pattern, undefined, pred.risk).curve) : undefined
    const real = checkins.find((c) => c.date === date)
    const pastScore = real ? Math.round(100 - real.fatigue * 8) : undefined
    const ahead = Math.max(0, (Date.parse(date) - Date.parse(today)) / 86_400_000)
    // Distància d'ara a mitja tarda d'aquell dia; avui, al mig de les hores que queden.
    const hourNow = new Date().getHours()
    const m = pred ? Math.round(horizonMargin(horizon, ahead ? ahead * 24 + 15 - hourNow : Math.max(0, 22 - hourNow) / 2) * 100) : 0
    const top = pred ? [...pred.factors].sort((a, b) => b.impact - a.impact)[0] : undefined
    const f = top && top.impact > 0.1 ? explainFactor(top, hours, '') : undefined
    const edges = score !== undefined ? bandEdges(score / 100, m / 100, m / 100) : { lo: 0, hi: 0 }
    return { date, past, score: past ? pastScore : score, edges, f }
  })
  const future = rows.filter((r) => !r.past && r.score !== undefined).map((r) => r.score!)
  const shown = future.length ? future : rows.filter((r) => r.score !== undefined).map((r) => r.score!)
  const avg = shown.length ? Math.round(shown.reduce((a, b) => a + b, 0) / shown.length) : 0
  const caption = offset === 0 ? 'aquesta setmana' : offset === 1 ? 'la setmana que ve' : offset === -1 ? 'la setmana passada' : `setmana del ${Number(monday.slice(8))}`
  useEffect(() => onScore(avg, caption), [avg, caption, onScore])
  const range = `${Number(monday.slice(8))} ${MONTH_SHORT[Number(monday.slice(5, 7)) - 1]} – ${Number(sunday.slice(8))} ${MONTH_SHORT[Number(sunday.slice(5, 7)) - 1]}`
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="mb-2 flex h-12 items-center gap-2">
        <button onClick={() => go(-1)} disabled={offset <= 0} aria-label="Setmana anterior" className="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft disabled:opacity-30">
          <ChevronLeft size={22} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <p className="num flex-1 truncate text-center text-body font-bold" aria-live="polite">
          {range}
        </p>
        <button onClick={() => go(1)} disabled={offset >= maxOffset} aria-label="Setmana següent" className="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft disabled:opacity-30">
          <ChevronRight size={22} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
      <div className="relative overflow-hidden rounded-card">
      {rows.filter((r) => r.score !== undefined).length >= 5 && rows.every((r) => r.score === undefined || bandOf(r.score) === 'good') && <Leaves key={monday} id={monday} />}
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
      <motion.div
        key={monday}
        custom={dir}
        initial={{ x: dir > 0 ? '100%' : '-100%', opacity: 0.4 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: dir > 0 ? '-100%' : '100%', opacity: 0.4 }}
        transition={{ type: 'spring', stiffness: 380, damping: 38 }}
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.25}
        onDragEnd={(_, info) => {
          if (info.offset.x < -60 || info.velocity.x < -400) go(1)
          else if (info.offset.x > 60 || info.velocity.x > 400) go(-1)
        }}
        className="grid touch-pan-y grid-cols-7 items-end gap-1 bg-surface px-2 pb-3 pt-4"
      >
        {rows.map((r, i) => {
          const s = r.score ?? 0
          const band = bandOf(s)
          const Icon = r.f ? factorByKey[r.f.key].icon : undefined
          const isToday = r.date === today
          return (
            <motion.button
              key={r.date}
              onClick={() => (r.past ? nav(`/diari?dia=${r.date}`) : onOpen(r.date))}
              whileTap={{ scale: 0.95 }}
              aria-label={`${longDate(r.date)}. ${r.past ? 'Passat' : 'Previst'}: ${r.score ?? 'sense dades'}. Obre`}
              className="flex flex-col items-center gap-1.5"
            >
              <span className="grid h-8 place-items-center">
                {Icon && !r.past && (
                  <span className="grid size-8 place-items-center rounded-full" style={{ background: STATUS[r.f!.status].bg, color: STATUS[r.f!.status].fg }}>
                    <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                )}
              </span>
              <span className="relative flex h-[150px] w-8 items-end justify-center">
                <span className="absolute inset-0 rounded-inner bg-bg" />
                {r.score !== undefined && (
                  <motion.span
                    className="relative block w-8 rounded-inner"
                    style={
                      r.past
                        ? { background: 'repeating-linear-gradient(135deg, var(--color-tick) 0 4px, transparent 4px 8px)', opacity: 0.9 }
                        : { background: BAND_COLOR[band] }
                    }
                    initial={{ height: 0 }}
                    animate={{ height: `${s}%` }}
                    transition={{ type: 'spring', stiffness: 110, damping: 16, delay: i * 0.05 }}
                  />
                )}
                {!r.past && r.score !== undefined && (
                  <span className="absolute w-[3px] rounded bg-ink" style={{ bottom: `${r.edges.lo * 100}%`, height: `${(r.edges.hi - r.edges.lo) * 100}%` }} />
                )}
              </span>
              <span className={`text-caption ${isToday ? 'font-extrabold text-ink' : r.past ? 'font-semibold text-muted' : 'font-semibold text-ink'}`}>{WEEKDAY[dayOf(r.date).getDay()]}</span>
              <span className={`num text-micro ${r.past ? 'text-muted' : 'text-ink'}`}>{r.score ?? '–'}</span>
            </motion.button>
          )
        })}
      </motion.div>
      </AnimatePresence>
      </div>
      {offset === 0 && <WeekRecap title="Aquesta setmana" monday={monday} today={today} rows={rows} />}
    </motion.div>
  )
}

/** Resum de la setmana: el que ha passat i el que has fet bé, comparat amb la setmana anterior. */
function WeekRecap({ title, monday, today, rows }: { title: string; monday: string; today: string; rows: { date: string; past: boolean; score?: number }[] }) {
  const prevMonday = addDays(monday, -7)
  const data = useLiveQuery(async () => {
    const [checkins, episodes, expenses] = await Promise.all([
      db.checkins.where('date').between(prevMonday, today, true, true).toArray(),
      db.episodes.where('start').between(prevMonday, today + 'T99', true, true).toArray(),
      db.expenses.toArray(),
    ])
    return { checkins, episodes, expenses }
  }, [prevMonday, today])
  if (!data) return null
  const thisW = data.checkins.filter((c) => c.date >= monday)
  const prevW = data.checkins.filter((c) => c.date < monday)
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
  const sleep = avg(thisW.map((c) => c.sleepHours))
  const sleepPrev = avg(prevW.map((c) => c.sleepHours))
  const eps = data.episodes.filter((e) => e.type !== 'brot' && e.start >= monday).length
  const epsPrev = data.episodes.filter((e) => e.type !== 'brot' && e.start < monday).length
  const spent = expand(data.expenses, today)
    .filter((o) => o.date >= monday)
    .reduce((a, o) => a + o.amount, 0)
  const best = rows.filter((r) => r.past && r.score !== undefined).sort((a, b) => b.score! - a.score!)[0]
  const fmt = (n: number) => n.toFixed(1).replace('.', ',')
  const delta = (d: number, unit: string, goodUp: boolean) =>
    Math.abs(d) < 0.05 ? null : (
      <span className={`num text-micro ${(d > 0) === goodUp ? 'text-good' : 'text-danger'}`}>
        {d > 0 ? '+' : '−'}
        {unit === 'h' || !Number.isInteger(d) ? fmt(Math.abs(d)) : Math.abs(d)}
        {unit}
      </span>
    )
  const fatigue = avg(thisW.map((c) => c.fatigue))
  const fatiguePrev = avg(prevW.map((c) => c.fatigue))
  return (
    <section aria-labelledby="recap" className="mt-6">
      <h2 id="recap" className={SECTION_TITLE}>
        {title}
      </h2>
      <div className="grid grid-cols-2 gap-2">
        <StatTile icon={CalendarCheck} value={`${thisW.length}/${rows.filter((r) => r.date <= today).length}`} label="dies registrats" />
        <StatTile icon={Trophy} value={best ? WEEKDAY_LONG[dayOf(best.date).getDay()] : '–'} label="el teu millor dia" />
        <StatTile icon={Moon} value={`${fmt(sleep)} h`} label="son de mitjana" corner={prevW.length ? delta(sleep - sleepPrev, 'h', true) : null} />
        <StatTile icon={Tired} value={`${fmt(fatigue)}`} label="fatiga de mitjana" corner={prevW.length ? delta(fatigue - fatiguePrev, '', false) : null} />
        <StatTile icon={Zap} value={`${eps}`} label={eps === 1 ? 'episodi' : 'episodis'} corner={delta(eps - epsPrev, '', false)} />
        <StatTile icon={Coins} value={eur(spent)} label="gastats" to="/costos" />
      </div>
    </section>
  )
}

function PeriodTabs({ view, onPick }: { view: View; onPick: (v: View) => void }) {
  return (
    <div role="tablist" aria-label="Període" className="flex gap-0.5 rounded-card bg-track p-1">
      {TABS.map((t) => {
        const on = t.key === view
        return (
          <button key={t.key} role="tab" aria-selected={on} onClick={() => onPick(t.key)} className={`relative min-h-10 rounded-card px-3 text-caption font-bold ${on ? 'text-ink' : 'text-muted'}`}>
            {on && <motion.span layoutId="period-pill" className="absolute inset-0 rounded-card bg-surface shadow-[0_1px_3px_rgb(20_48_31/0.12)]" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
            <span className="relative">{t.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/** El número de dalt: valor, què representa i, si s'ha triat una hora, com tornar a ara. */
type Score = (n: number, caption: string, reset?: () => void) => void

/**
 * Cal preguntar com estàs abans d'ensenyar la previsió? Es mira en entrar, en tornar a l'app i quan
 * canvien els registres (no mentre mires el gràfic). `undefined` mentre no se sap.
 */
function useAsk() {
  const [n, setN] = useState(0)
  const recheck = useCallback(() => setN((x) => x + 1), [])
  // Mentre es desa (i surt la ratxa) la pregunta es queda, encara que el registre ja hi sigui.
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    const on = () => document.visibilityState === 'visible' && recheck()
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [recheck])
  const ask = useLiveQuery(() => shouldAsk(), [n])
  return {
    ask: saving || ask,
    start: () => setSaving(true),
    saved,
    celebrate: () => setSaved(true),
    done: () => {
      setSaving(false)
      setSaved(false)
      releaseSaved()
    },
    skip: () => {
      markSkipped()
      recheck()
    },
  }
}

export function TodayPage() {
  const question = useAsk()
  const p = usePrediction()
  const [view, setView] = useState<View>('avui')
  const [day, setDay] = useState<string | null>(null)
  const [shown, setShown] = useState<{ n: number; caption: string; reset?: () => void } | null>(null)
  const setScore = useCallback<Score>((n, caption, reset) => setShown({ n, caption, reset }), [])
  const score = shown?.n ?? null
  // Avui → Demà → Setmana: el contingut entra pel costat cap on vas.
  const [enter, setEnter] = useState(1)
  const pick = (v: View) => {
    const i = (x: View) => TABS.findIndex((t) => t.key === x)
    setEnter(i(v) < i(view) ? -1 : 1)
    setView(v)
    setDay(null)
  }

  const header = (
    <HeaderCenter>
      <PeriodTabs view={view} onPick={pick} />
    </HeaderCenter>
  )
  if (question.ask === undefined) return header
  // Sense saber com estàs, la previsió d'avui seria vella: primer la pregunta, i amb la resposta, el gràfic.
  if (question.ask && view === 'avui' && !day)
    return (
      <>
        {header}
        <LongSymptomAlert />
        <motion.section aria-labelledby="ask" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="-mx-1 rounded-card bg-surface p-3 pt-5 shadow-soft">
          <h1 id="ask" className="text-headline">{question.saved ? 'Desat' : 'Com estàs ara?'}</h1>
          <CheckinForm date={localDay()} asked onSkip={question.skip} onSaving={question.start} onSaved={question.celebrate} onDone={question.done} />
        </motion.section>
      </>
    )
  if (!p) return header

  if (p.history === 0)
    return (
      <>
        {header}
        <div className="space-y-4 pt-3.5">
          <h1 className="text-headline leading-tight">Encara no et coneixem</h1>
          <p className="text-muted">Anota com estàs uns quants dies i aquí veuràs com et trobaràs.</p>
          <Link className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 font-bold text-white" to="/diari">
            Obre el diari
          </Link>
        </div>
      </>
    )

  const today = localDay()
  const weights = p.model.getWeights()
  const opened = day ? p.week.find((w) => w.date === day) : undefined
  const weekShown = view === 'setmana' && !opened
  const content =
    view === 'setmana' && !opened ? (
      <WeekView key="week" week={p.week} pattern={p.pattern} horizon={p.horizon} onOpen={(d) => { setEnter(1); setDay(d) }} onScore={setScore} />
    ) : opened ? (
      <DayView key={opened.date} date={opened.date} prediction={opened.prediction} weights={weights} pattern={p.pattern} horizon={p.horizon} isToday={opened.date === today} showDate={opened.date !== today && opened.date !== p.week[1].date} onScore={setScore} enter={enter} />
    ) : view === 'dema' ? (
      <DayView key="dema" date={p.week[1].date} prediction={p.tomorrow} weights={weights} pattern={p.pattern} horizon={p.horizon} isToday={false} showDate={false} onScore={setScore} enter={enter} />
    ) : (
      <DayView key="avui" date={today} prediction={p.today} weights={weights} pattern={p.pattern} horizon={p.horizon} isToday showDate={false} onScore={setScore} enter={enter} />
    )

  // Compartir s'obre amb el que s'està mirant: avui, fins demà o la setmana.
  const span = opened ? (opened.date === today ? 1 : opened.date === p.week[1].date ? 2 : 7) : view === 'avui' ? 1 : view === 'dema' ? 2 : 7

  return (
    <>
      {header}
      <ShareButton span={span} />
      <LongSymptomAlert />
      {!weekShown && <AnimatePresence>{score !== null && <Gauge score={score} />}</AnimatePresence>}
      {!weekShown && <div className="flex h-9 items-center justify-center">
        {shown?.reset ? (
          <button onClick={shown.reset} className="flex h-9 items-center gap-1.5 rounded-full bg-primary-soft px-3.5 text-caption font-bold text-primary">
            <span className="num">{shown.caption}</span>
            <X size={16} strokeWidth={2.6} aria-label="Torna a ara" />
          </button>
        ) : (
          <span className="text-caption font-semibold text-muted">{shown?.caption}</span>
        )}
      </div>}
      <div className={`${weekShown ? '' : 'mt-3'} min-w-0`}>{content}</div>
    </>
  )
}
