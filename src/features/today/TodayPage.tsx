import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarCheck, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, CircleHelp, Coins, Dices, History, Lightbulb, Moon, Repeat, Sunrise, Trash2, TriangleAlert, Trophy, X, Zap, type LucideIcon } from 'lucide-react'
import { Tired } from '../../core/icons'
import { CARD, SECTION_TITLE, StatTile } from '../../ui/kit'
import { eur } from '../../core/costs/categories'
import { expand } from '../../core/costs/hiddenCost'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useMemo, useState, useEffect, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { HeaderCenter } from '../../app/HeaderSlot'
import { factorByKey, symptomByKey, WEATHER_FACTORS, type SymptomKey } from '../../core/catalog'
import { db, type WeatherHour } from '../../core/db'
import { lastStateAt, markSkipped, shouldAsk } from '../../core/diary/ask'
import { localDay } from '../../core/diary/day'
import { usePrefs } from '../../core/prefs/prefs'
import { addDays, attackWindow, bandEdges, bandOf, contributionsAt, energyAt, energyCurve, episodeChance, hourShift, fatigueScore, horizonMargin, nowcast, wellbeing, type AttackWindow, type EpisodePattern, type Horizon, type Nowcast, type Prediction } from '../../core/predictor'
import type { OpenWeights } from '../../core/predictor/types'
import { BAND_COLOR, Gauge } from '../../ui/Gauge'
import { Leaves } from '../../ui/Leaves'
import { Sheet } from '../../ui/Sheet'
import { useQuick } from '../../app/QuickContext'
import { LongSymptomAlert } from '../checkin/LongSymptomAlert'
import { groupEpisodes } from '../../core/diary/actions'
import { episodeLabel } from '../../core/diary/options'
import { SheetHero } from '../../ui/SheetHero'
import { EpisodeEdit } from '../checkin/QuickSheets'
import { StateEdit } from '../checkin/StateEdit'
import type { Episode } from '../../core/db'
import { ShareButton } from '../share/ShareSheet'
import { useTour } from '../tutorial/tour'
import { usePrediction } from '../prediction/usePrediction'
import { EnergyChart, type Mark, type Point } from './EnergyChart'
import { STATUS, WEEKDAY, WEEKDAY_LONG, bestOutside, bestReasons, bestWindow, chartFactors, dayCard, dayOf, dayTitle, explainFactor, longDate, stateText, type BestReason, type ShownFactor } from './forecast'
import { useLayers } from './layers'
import { ModelGuide } from './ModelGuide'
import { setConsent } from '../../core/privacy/consent'
import { GLIDE, TAP } from '../../ui/motion'
import { HeaderTabs } from '../../ui/HeaderTabs'
import { dayScore } from '../diary/data'
import { episodesOnDay } from '../../core/diary/summary'

type View = 'avui' | 'dema' | 'setmana'
const TABS: { key: View; label: string }[] = [
  { key: 'avui', label: 'Avui' },
  { key: 'dema', label: 'Demà' },
  { key: 'setmana', label: 'Setmana' },
]

/** L'hora, cada minut i també quan s'anota alguna cosa (`logged`): si no, el registre nou quedaria «al futur». */
function useNow(logged: number) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [logged])
  useEffect(() => setNow(new Date()), [logged])
  return now
}

/** Detall d'un factor: número, «Per què?» i «Què pots fer». */
function FactorSheet({ f, points, onClose }: { f?: ShownFactor; points?: number; onClose: () => void }) {
  const c = f ? STATUS[f.status] : undefined
  const weather = !!f && WEATHER_FACTORS.has(f.key)
  return (
    <Sheet open={!!f} title={f?.label ?? ''} onClose={onClose}>
      {f && c && (
        <div className="grid gap-3">
          <SheetHero
            icon={factorByKey[f.key].icon}
            round
            bg={weather ? 'var(--color-weather-soft)' : c.bg}
            fg={weather ? 'var(--color-weather)' : c.fg}
            edge={weather ? c.ring : undefined}
            card={c.card}
            title={c.say[0].toUpperCase() + c.say.slice(1)}
            sub={weather ? `Clima · sobretot a les ${Math.round(f.hour) % 24} h` : 'Personal'}
            value={points !== undefined && Math.abs(points) >= 0.5 ? `${points > 0 ? '+' : '−'}${Math.abs(Math.round(points))}` : undefined}
          />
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
  /** Factor del clima: icona en blau, i es mostra o s'amaga amb la capa Clima. */
  weather?: boolean
  onPick: () => void
}

type Tone = 'good' | 'warn' | 'bad'
const TONE_VAR: Record<Tone, { bg: string; fg: string; card: string }> = {
  good: { bg: 'var(--color-good-soft)', fg: 'var(--color-good)', card: 'var(--color-good-card)' },
  warn: { bg: 'var(--color-warn-soft)', fg: 'var(--color-warn)', card: 'var(--color-warn-card)' },
  bad: { bg: 'var(--color-danger-soft)', fg: 'var(--color-danger)', card: 'var(--color-danger-card)' },
}
/** Per a les files que no són factors del model: fins a −5 punts és «vigila» (groc). */
const toneOf = (points: number): Tone => (points >= 0 ? 'good' : points > -5 ? 'warn' : 'bad')
const TONE: Record<Tone, string> = {
  good: 'bg-good-soft text-good',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-danger-soft text-danger',
}
const TONE_OF_STATUS = { ok: 'good', warn: 'warn', risk: 'bad' } as const

/** Cada factor del model explicat amb els punts d'una hora (calor, fred i humitat, amb el temps d'aquella hora). */
function factorPoints(p: Prediction, w: OpenWeights, hours: WeatherHour[], best: string, hour?: number) {
  const at = hour !== undefined ? hours.find((h) => Number(h.hour.slice(11, 13)) === Math.round(hour) % 24) : undefined
  // L'etiqueta i el text segueixen el signe d'aquesta hora (punts positius = t'ajuda).
  return contributionsAt(p, w, at).map((c) => ({ key: c.key, points: c.points, f: explainFactor(p.factors.find((x) => x.key === c.key)!, hours, best, c.impact) }))
}

/** Una fila del resum: nom curt a l'esquerra, el valor a la dreta (pot fer dues línies, mai es talla). */
function Fact({ label, children, tone }: { label: string; children: ReactNode; tone?: 'warn' | 'good' }) {
  return (
    <>
      <dt className="text-caption text-muted">{label}</dt>
      <dd className={`text-caption font-semibold leading-snug ${tone === 'warn' ? 'text-warn' : tone === 'good' ? 'text-good' : 'text-ink'}`}>{children}</dd>
    </>
  )
}

/** Fila del detall: un factor amb els seus punts i el diagnòstic curt. */
function MoreRow({ f, points }: { f: ShownFactor; points: number }) {
  const Icon = factorByKey[f.key].icon
  const helps = points > 0
  return (
    <li className="flex items-center gap-2.5">
      <Icon size={18} strokeWidth={2.2} className="shrink-0 text-muted" aria-hidden="true" />
      <span className="min-w-0 flex-1">{f.short ?? f.label}</span>
      <span className={`num shrink-0 font-bold ${helps ? 'text-good' : 'text-danger'}`}>
        {helps ? '+' : '−'}
        {Math.abs(Math.round(points))}
      </span>
    </li>
  )
}

const BAND_INK = { good: 'text-good', warn: 'text-warn', bad: 'text-danger' } as const

/**
 * L'única targeta de diagnòstic del dia, com un resum clínic: l'estat de tot el dia (no de l'hora que mires)
 * i, en files, per què, quan compte, el millor moment, què fer i, avui, què convé segons l'hora.
 * En tocar-la s'obre el perquè de tot, amb els factors que compten al dia.
 */
function DayNote({ text, alert, best, usual, now }: { text: ReturnType<typeof stateText>; alert?: AttackWindow; best?: { from: number; to: number; label: string; why: BestReason[] }; usual: number; /** Hora d'ara, només avui. */ now?: number }) {
  const [open, setOpen] = useState(false)
  const rows = dayCard(text, alert, best, now)
  return (
    <section className={`mt-3 ${CARD}`}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="grid w-full gap-2.5 p-4 text-left">
        <span className="flex items-center gap-2">
          <span className={`flex-1 text-title font-bold ${BAND_INK[text.band]}`}>{text.title}</span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} className="shrink-0 text-muted">
            <ChevronDown size={22} strokeWidth={2.4} aria-label={open ? 'Amaga el detall' : 'Mostra el detall'} />
          </motion.span>
        </span>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-1.5">
          {rows.map((r) => (
            <Fact key={r.label} label={r.label} tone={r.tone}>
              {r.text}
            </Fact>
          ))}
        </dl>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="grid gap-3 border-t border-line px-4 py-4 text-caption leading-snug text-ink">
              <DayDetail text={text} alert={alert} best={best} usual={usual} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

/** Els motius del millor moment: en verd, amb els punts del que ajuda. */
function BestWhy({ why }: { why: BestReason[] }) {
  if (!why.length) return null
  return (
    <div>
      <p className="mb-2 font-bold text-muted">Per què és el millor</p>
      <ul className="grid gap-2">
        {why.map((r) => {
          const Icon = r.key === 'rhythm' ? Sunrise : factorByKey[r.key].icon
          return (
            <li key={r.key} className="flex items-center gap-3 rounded-card bg-good-soft p-3">
              <Icon size={22} strokeWidth={2.2} className="shrink-0 text-good" aria-hidden="true" />
              <span className="min-w-0 flex-1 font-bold text-ink">{r.text}</span>
              {r.points !== undefined && (
                <span className="num shrink-0 font-bold text-good">
                  +{Math.round(r.points)}
                  <span className="sr-only"> punts</span>
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** El perquè de la targeta del dia: l'estat, l'avís i el millor moment, separats per una línia fina. */
function DayDetail({ text, alert, best, usual }: { text: ReturnType<typeof stateText>; alert?: AttackWindow; best?: { label: string; why: BestReason[] }; usual: number }) {
  return (
    <>
      <StateDetail text={text} />
      {alert && (
        <div className="grid gap-2 border-t border-line pt-3">
          <p className="font-bold text-warn">Compte de {alert.from} a {alert.to} h</p>
          <AttackDetail alert={alert} lead={text.lead} usual={usual} />
        </div>
      )}
      {best && (
        <div className="grid gap-2 border-t border-line pt-3">
          <p className="font-bold text-good">Millor moment: {best.label}</p>
          <p>És quan es preveu més energia. Guarda-hi el que et costa més: encàrrecs, exercici o feina que demana atenció.</p>
          <BestWhy why={best.why} />
        </div>
      )}
    </>
  )
}

/** El detall de l'estat: el factor que més ho explica, què fer i la resta de factors que compten. */
function StateDetail({ text }: { text: ReturnType<typeof stateText> }) {
  return (
    <>
      {text.lead && <p>{text.lead.why}</p>}
      {text.lead && text.lead.status !== 'ok' && <p className="font-semibold">{text.lead.todo}</p>}
      {text.more.length > 0 && (
        <div className="border-t border-line pt-3">
          <p className="mb-2 font-bold text-muted">També hi compta</p>
          <ul className="grid gap-2">
            {text.more.map((m) => (
              <MoreRow key={m.f.key} f={m.f} points={m.points} />
            ))}
          </ul>
        </div>
      )}
    </>
  )
}

function AttackDetail({ alert, lead, usual, why = [] }: { alert: AttackWindow; lead?: ShownFactor; usual: number; /** Els factors que pesen en aquelles hores (les icones de l'avís). */ why?: { f: ShownFactor; points: number }[] }) {
  const pct = Math.round(alert.chance * 100)
  const against = lead && lead.status !== 'ok' ? lead : undefined
  return (
    <>
      <p>
        Aquest dia hi ha un <b>{pct} %</b> de probabilitat que vingui un episodi; un dia habitual teu, un {Math.round(usual * 100)} %.
      </p>
      <p>
        De {alert.from} a {alert.to} h és quan tindràs menys energia{against && ['heat', 'cold', 'tempChange', 'humidity'].includes(against.key) ? ' i el temps et pesarà més' : ''}. Per això l’avís és en aquestes hores.
      </p>
      {why.length > 0 && (
        <div>
          <p className="mb-2 font-bold text-muted">Què hi pesa i què pots fer</p>
          <ul className="grid gap-2">
            {why.map(({ f, points }) => {
              const Icon = factorByKey[f.key].icon
              return (
                <li key={f.key} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-card bg-bg p-3">
                  <Icon size={22} strokeWidth={2.2} className="text-warn" aria-hidden="true" />
                  <span className="font-bold">{f.short ?? f.label}</span>
                  <span className="num font-bold text-danger">
                    −{Math.abs(Math.round(points))}
                    <span className="sr-only"> punts</span>
                  </span>
                  {f.status !== 'ok' && <span className="col-span-2 col-start-2 text-caption">{f.todo}</span>}
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {why.length === 0 && against && <p className="font-semibold">{against.todo}</p>}
      <p className="text-muted">Si un símptoma dura més de 24 h, pot ser un brot: parla amb l’equip clínic.</p>
    </>
  )
}

function Affects({ p, w, hour, when, hours, best, extra, showWeather, onPick }: { p: Prediction; w: OpenWeights; hour?: number; when: string; hours: WeatherHour[]; best: string; extra: Row[]; showWeather: boolean; onPick: (f: ShownFactor, points: number) => void }) {
  const model: Row[] = factorPoints(p, w, hours, best, hour).map(({ key, points, f }) => ({ key, icon: factorByKey[f.key].icon, label: f.label, points, tone: TONE_OF_STATUS[f.status], weather: WEATHER_FACTORS.has(f.key), onPick: () => onPick(f, points) }))
  const ranked = [...extra, ...model]
    .filter((r) => Math.abs(r.points) >= 1 && (showWeather || !r.weather))
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
  // Els símptomes que has anotat hi surten tots i no treuen lloc a la resta (fins a 6 files).
  const noted = (r: Row) => r.key.startsWith('ep')
  let free = 6
  const rows = ranked.filter((r) => noted(r) || free-- > 0)
  const max = Math.max(4, ...rows.map((r) => Math.abs(r.points)))
  return (
    <section aria-labelledby="affects" data-tour="affects" className="mt-2">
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
              <button onClick={r.onPick} className="grid min-h-12 w-full grid-cols-[minmax(0,1fr)_3rem_minmax(0,1fr)] items-center gap-2" aria-label={`${r.label}: ${n} punts`}>
                <span className="flex min-w-0 items-center justify-end gap-2">
                  {!helps && <span className="truncate text-caption font-semibold text-muted">{r.label}</span>}
                  {helps && (
                    <motion.span initial={{ width: 0 }} animate={{ width: bw }} className={`num flex h-8 min-w-11 shrink-0 items-center justify-start rounded-full px-2.5 text-caption ${tone}`}>
                      {n}
                    </motion.span>
                  )}
                </span>
                <span className={`grid size-12 place-items-center rounded-full shadow-soft ${r.weather ? 'border-[3px] border-weather bg-weather-soft text-weather' : `border-[3px] border-surface ${tone}`}`}>
                  <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
                </span>
                <span className="flex min-w-0 items-center gap-2">
                  {helps && <span className="truncate text-caption font-semibold text-muted">{r.label}</span>}
                  {!helps && (
                    <motion.span initial={{ width: 0 }} animate={{ width: bw }} className={`num flex h-8 min-w-11 shrink-0 items-center justify-end rounded-full px-2.5 text-caption ${tone}`}>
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
  const Icon = info?.icon
  return (
    <Sheet open={!!info} title={info?.title ?? ''} onClose={onClose}>
      {info && Icon && (
        <div className="grid gap-3">
          <SheetHero
            icon={Icon}
            round
            bg={TONE_VAR[tone].bg}
            fg={TONE_VAR[tone].fg}
            card={TONE_VAR[tone].card}
            title={info.points >= 0 ? 'T’ajuda' : 'Et pesa'}
            sub="Punts a la previsió"
            value={`${info.points > 0 ? '+' : '−'}${Math.abs(Math.round(info.points))}`}
          />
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

/**
 * Files de «Què m'afecta» que no són factors del model: dies semblants (qualsevol dia) i, avui,
 * cada episodi, el risc que es repeteixi i cada «Com estic», amb els punts a l'hora que es mira.
 */
function liveRows({ checks, live, lookAt, prediction, pattern, openEpisode, openInfo, openState }: { checks: Report[]; live: Nowcast; lookAt?: number; prediction: Prediction; pattern: EpisodePattern; openEpisode: (id: number) => void; openInfo: (i: Info) => void; openState: (id: number, points: number) => void }): Row[] {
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
        onPick: () => openState(checks.find((c) => c.hour === at)!.id, points),
      })
    }
  }
  return rows
}

const NO_HOURS: WeatherHour[] = []

function useDay(date: string, prediction: Prediction, weights: OpenWeights) {
  const hours = useLiveQuery(() => db.weather.where('hour').startsWith(date).toArray(), [date]) ?? NO_HOURS
  const curve = useMemo(() => energyCurve(prediction.risk, hours, 6, 24, hourShift(prediction, weights, hours)), [prediction, weights, hours])
  const win = bestWindow(curve)
  return { hours, curve, win, factors: chartFactors(prediction, hours, win.label) }
}

/** Fins ara: un punt cada mitja hora del rellotge (simulat a la demo) i els «Com estic» de la persona. */
function usePast(date: string) {
  const entries = useLiveQuery(() => db.entries.where('date').equals(date).toArray(), [date]) ?? []
  const eps = useLiveQuery(() => db.episodes.where('start').startsWith(date).toArray(), [date]) ?? []
  const checks: Report[] = entries
    .filter((e) => e.kind === 'fatigue' && !e.retro)
    .map((e) => ({ id: e.id!, hour: Number(e.at.slice(11, 13)) + Number(e.at.slice(14, 16)) / 60, energy: fatigueScore(e.value) / 100 }))
  // Símptomes registrats alhora són un sol episodi: una icona (la del més fort) i, a la fitxa, tots.
  const episodes: Mark[] = groupEpisodes(eps).map((g) => {
    const lead = [...g].sort((a, b) => b.intensity - a.intensity)[0]
    return {
      id: lead.id!,
      hour: Number(lead.start.slice(11, 13)) + Number(lead.start.slice(14, 16)) / 60,
      icon: episodeIcon(lead),
      label: g.length > 1 ? `${episodeLabel(lead.type)} i ${g.length - 1} més` : episodeLabel(lead.type),
      extra: g.length - 1,
    }
  })
  return { checks, episodes, eps }
}

function DayView({ date, prediction, weights, pattern, horizon, isToday, showDate, onScore, enter = 1 }: { date: string; prediction: Prediction; weights: OpenWeights; pattern: EpisodePattern; horizon: Horizon; isToday: boolean; showDate: boolean; onScore: Score; /** D’on entra: 1 des de la dreta (endavant), -1 des de l’esquerra. */ enter?: number }) {
  const { hours, curve: forecast, win, factors } = useDay(date, prediction, weights)
  const { wearable, consents } = usePrefs()
  const [saved, toggle] = useLayers()
  // Sense el permís de meteo, la capa Clima no es pot activar: en tocar-la es demana.
  const layers = consents.weather ? saved : { ...saved, temp: false }
  const [askWeather, setAskWeather] = useState(false)
  const [alertOpen, setAlertOpen] = useState(false)
  const [info, setInfo] = useState<Parameters<typeof InfoSheet>[0]['info']>(null)
  const [picked, setPicked] = useState<{ f: ShownFactor; points?: number } | null>(null)
  const { checks, episodes, eps } = usePast(date)
  const now = useNow(checks.length + eps.length)
  const h = now.getHours() + now.getMinutes() / 60
  const nowHour = isToday && h >= 6 ? h : undefined
  const lastAt = useLiveQuery(() => lastStateAt(), [])
  const lastState = lastAt ? Number(lastAt.slice(11, 13)) + Number(lastAt.slice(14, 16)) / 60 : 6
  const daysAhead = Math.round((Date.parse(date) - Date.parse(localDay(now))) / 86_400_000)
  // Avui, la previsió es corregeix amb el que ja ha passat (episodis, «Com estic» i el teu patró).
  // Qualsevol dia, el que encara no ha passat (imprevistos) baixa les hores que vénen.
  const live = useMemo(() => nowcast(forecast, date, isToday ? eps : [], isToday ? checks : [], pattern, nowHour, prediction.risk), [isToday, forecast, date, eps, checks, pattern, nowHour, prediction.risk])
  const curve = live.curve
  // Rellotge simulat (demo): segueix la corba corregida.
  const measured: Point[] = []
  if (wearable && nowHour !== undefined)
    for (let t = 7; t <= nowHour; t += 0.5) measured.push({ hour: t, energy: energyAt(curve, t) })
  const [epId, setEpId] = useState<number | null>(null)
  const [state, setState] = useState<{ id: number; points: number } | null>(null)
  const [scrub, setScrub] = useState<number | null>(null)
  const score = wellbeing(curve, scrub ?? nowHour)
  const caption = scrub !== null ? `a les ${Math.floor(scrub)}:${String(Math.round((scrub % 1) * 60)).padStart(2, '0')}` : nowHour !== undefined ? 'ara' : 'de mitjana'
  useEffect(() => onScore(score, caption, scrub !== null ? () => setScrub(null) : undefined), [score, caption, scrub, onScore])
  const lookAt = scrub ?? nowHour
  const pts = contributionsAt(prediction, weights, lookAt !== undefined ? hours.find((x) => Number(x.hour.slice(11, 13)) === Math.round(lookAt) % 24) : undefined)
  const extra = liveRows({ checks, live, lookAt, prediction, pattern, openEpisode: setEpId, openInfo: setInfo, openState: (id, points) => setState({ id, points }) })
  // El títol és del dia sencer i igual a qualsevol hora que es miri: la corba es calcula sense l'hora d'ara.
  // Només canvia quan s'anota alguna cosa («Com estic», un episodi...).
  const dayCurve = useMemo(() => nowcast(forecast, date, isToday ? eps : [], isToday ? checks : [], pattern, undefined, prediction.risk).curve, [isToday, forecast, date, eps, checks, pattern, prediction.risk])
  const dayNote = stateText(dayTitle(dayCurve, (at) => factorPoints(prediction, weights, hours, win.label, at)), wellbeing(dayCurve), factorPoints(prediction, weights, hours, win.label))
  // Avís d'episodi: els dies que vénen i, avui, les hores que queden. La corba ja porta el temps de cada hora.
  const alert = daysAhead >= 0 ? attackWindow(curve, episodeChance(pattern, prediction.risk), { after: daysAhead === 0 ? h + 1 : 8 }) : undefined
  // Per què l'avís: els factors que més pesen en contra al mig de la franja (surten com a icones al gràfic i al full).
  const alertWhy = alert ? factorPoints(prediction, weights, hours, win.label, (alert.from + alert.to) / 2).filter((x) => x.points <= -1).sort((a, b) => a.points - b.points).slice(0, 4) : []
  // El millor moment només es pinta si és bo de veritat (verd); en un mal dia, no cal.
  const bestRaw = bestOutside(win, alert)
  const best = bestRaw && bandOf(Math.round(((energyAt(curve, bestRaw.from) + energyAt(curve, (bestRaw.from + bestRaw.to) / 2) + energyAt(curve, bestRaw.to)) / 3) * 100)) === 'good' ? { ...bestRaw, why: bestReasons(prediction, weights, hours, bestRaw) } : undefined
  const epGroup = epId === null ? undefined : groupEpisodes(eps).find((g) => g.some((e) => e.id === epId))
  return (
    <motion.div initial={{ opacity: 0, x: 16 * enter }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25 }}>
      {showDate && <h1 className="mb-2 text-center text-title">{longDate(date)}</h1>}
      <div data-tour="chart">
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
        status={{
          band: dayNote.band,
          when: 'Aquest dia',
          title: dayNote.title,
          lead: dayNote.lead?.key,
          short: dayNote.short,
          alert: alert && `Compte de ${alert.from} a ${alert.to} h`,
          detail: (
            <div className="grid gap-4 text-body leading-snug text-ink">
              <DayDetail text={dayNote} alert={alert} best={best} usual={pattern.pDay} />
            </div>
          ),
        }}
        layers={layers}
        onToggle={(k) => (k === 'temp' && !consents.weather ? setAskWeather(true) : toggle(k))}
        measured={measured}
        reports={isToday ? checks : undefined}
        onReport={(id) => {
          const c = checks.find((x) => x.id === id)
          const part = c && live.parts.find((x) => x.kind === 'check' && x.at === c.hour)
          if (c) setState({ id, points: (part?.delta(lookAt ?? c.hour) ?? 0) * 100 })
        }}
        episodes={episodes}
        onEpisode={setEpId}
        label={`Energia per hores, ${longDate(date)}. Millor moment ${win.label}`}
        onPick={(i) => setPicked({ f: factors[i], points: pts.find((x) => factorKeyOf(x.key) === factors[i].key)?.points })}
        scrub={scrub}
        onScrub={setScrub}
        alert={alert && { ...alert, reasons: alertWhy.map((x) => ({ key: x.f.key, icon: factorByKey[x.f.key].icon, label: x.f.label })), open: () => setAlertOpen(true) }}
        best={best && { ...best, detail: <div className="mt-3 text-body leading-snug"><BestWhy why={best.why} /></div> }}
      />
      </div>
      <div data-tour="card">
        <DayNote text={dayNote} alert={alert} best={best} usual={pattern.pDay} now={nowHour} />
      </div>
      <Affects p={prediction} w={weights} hour={lookAt} when={scrub !== null ? caption : nowHour !== undefined ? 'ara' : 'aquest dia'} hours={hours} best={win.label} extra={extra} showWeather={layers.temp} onPick={(f, points) => setPicked({ f, points })} />
      <Sheet open={alertOpen && !!alert} title={alert ? `Compte de ${alert.from} a ${alert.to} h` : ''} onClose={() => setAlertOpen(false)}>
        {alert && (
          <div className="grid gap-3 text-body leading-snug text-ink">
            <AttackDetail alert={alert} lead={dayNote.lead} usual={pattern.pDay} why={alertWhy} />
          </div>
        )}
      </Sheet>
      <Sheet open={askWeather} title="Primer, la meteo" onClose={() => setAskWeather(false)}>
        <p className="text-body leading-snug text-ink">
          Per activar el Clima, primer has d’acceptar <b>Meteo de la teva ciutat</b>. Només la teva zona, mai el lloc exacte.
        </p>
        <button
          onClick={() => {
            void setConsent('weather', true)
            if (!saved.temp) toggle('temp')
            setAskWeather(false)
          }}
          className="mt-4 flex min-h-14 w-full items-center justify-center rounded-full bg-primary px-6 text-title font-bold text-surface shadow-soft"
        >
          Accepta
        </button>
      </Sheet>
      <InfoSheet info={info} onClose={() => setInfo(null)} />
      <EpisodeEdit group={epGroup} onClose={() => setEpId(null)} />
      <StateEdit id={state?.id ?? null} points={state?.points} onClose={() => setState(null)} />
      <FactorSheet f={picked?.f} points={picked?.points} onClose={() => setPicked(null)} />
    </motion.div>
  )
}

/**
 * El millor moment sense les hores de l'avís: si es trepitgen, el tros més llarg que queda fora
 * (7–14 h amb un avís de 8 a 11 h → 11–14 h). Si no queda ni una hora, no n'hi ha.
 */

/** Mapa variable del model → factor del catàleg (per trobar els punts d'un factor tocat al gràfic). */
const factorKeyOf = (k: string) =>
  ({ tempMax: 'heat', coldMin: 'cold', firstCold: 'firstCold', tempDelta24h: 'tempChange', humidity: 'humidity', pressureDrop24h: 'pressure', sleepHours: 'sleep', stress: 'stress', activity: 'activity', fatigue3d: 'accumulatedFatigue', daysSinceRelapse: 'recentRelapse', restingHrDelta: 'heartRate', fever: 'fever' })[k]

/**
 * Setmana de dilluns a diumenge: barres amb bigoti i color d'estat. Els dies passats es veuen
 * apagats i ratllats i obren la fitxa del Diari; els que vénen obren el dia per hores.
 */
const MONTH_SHORT = ['gen.', 'febr.', 'març', 'abr.', 'maig', 'juny', 'jul.', 'ag.', 'set.', 'oct.', 'nov.', 'des.']

function WeekView({ week, weights, pattern, horizon, onOpen, onScore }: { week: { date: string; prediction: Prediction }[]; weights: OpenWeights; pattern: EpisodePattern; horizon: Horizon; onOpen: (date: string) => void; onScore: Score }) {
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
  const allEps = useLiveQuery(() => db.episodes.toArray(), []) ?? []
  const { checks, eps: todayEps } = usePast(today)
  const clockNow = useNow(checks.length + todayEps.length)
  const nowHour = clockNow.getHours() + clockNow.getMinutes() / 60
  const rows = days.map((date) => {
    const pred = week.find((w) => w.date === date)?.prediction
    const past = date < today
    const hours = weather.filter((h) => h.hour.startsWith(date))
    const base = pred && energyCurve(pred.risk, hours, 6, 24, hourShift(pred, weights, hours))
    // Avui, la mateixa corba corregida que es veu a «Avui».
    const score = base && wellbeing(nowcast(base, date, date === today ? todayEps : [], date === today ? checks : [], pattern, date === today && nowHour >= 6 ? nowHour : undefined, pred.risk).curve)
    const real = checkins.find((c) => c.date === date)
    const pastScore = real ? dayScore(real, episodesOnDay(date, allEps, today)) : undefined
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
        transition={GLIDE}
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
              whileTap={TAP}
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
        <StatTile icon={CalendarCheck} value={`${thisW.length}/${rows.filter((r) => r.date <= today).length}`} label="dies anotats" />
        <StatTile icon={Trophy} value={best ? WEEKDAY_LONG[dayOf(best.date).getDay()] : '–'} label="el teu millor dia" />
        <StatTile icon={Moon} value={`${fmt(sleep)} h`} label="son de mitjana" corner={prevW.length ? delta(sleep - sleepPrev, 'h', true) : null} />
        <StatTile icon={Tired} value={`${fmt(fatigue)}`} label="fatiga de mitjana" corner={prevW.length ? delta(fatigue - fatiguePrev, '', false) : null} />
        <StatTile icon={Zap} value={`${eps}`} label={eps === 1 ? 'episodi' : 'episodis'} corner={delta(eps - epsPrev, '', false)} />
        <StatTile icon={Coins} value={eur(spent)} label="gastats" to="/costos" />
      </div>
    </section>
  )
}

/** El número de dalt: valor, què representa i, si s'ha triat una hora, com tornar a ara. */
type Score = (n: number, caption: string, reset?: () => void) => void

/**
 * Si fa més de 2 h que no dius com estàs, el Pronòstic d'avui t'ho demana amb el mateix full que el +,
 * i la previsió es veu al darrere i canvia en desar. Es mira en entrar, en tornar a l'app i quan
 * canvien els registres (si esborres el que havies dit, torna a preguntar). Tancar-lo o «Omet» val 2 h.
 */
function useAskOnOpen(active: boolean) {
  const quick = useQuick()
  const [n, setN] = useState(0)
  useEffect(() => {
    const on = () => document.visibilityState === 'visible' && setN((x) => x + 1)
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  const ask = useLiveQuery(() => shouldAsk(), [n])
  useEffect(() => {
    if (!active || !ask) return
    markSkipped()
    quick.open({ kind: 'hub', asked: true })
  }, [active, ask, quick])
}

export function TodayPage() {
  const p = usePrediction()
  const weights = useMemo(() => p?.model.getWeights(), [p])
  const population = useMemo(() => p?.model.getPopulationWeights(), [p])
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
      <HeaderTabs label="Període" tabs={TABS} value={view} onPick={pick} />
    </HeaderCenter>
  )
  const touring = !!useTour()
  useAskOnOpen(!touring && !!p && p.history > 0 && view === 'avui' && !day)
  if (!p) return header

  if (p.history === 0 && !touring)
    return (
      <>
        {header}
        <div className="space-y-4 pt-3.5">
          <h1 className="text-headline leading-tight">Encara no et coneixem</h1>
          <p className="text-muted">Anota com estàs uns quants dies i aquí veuràs com et trobaràs.</p>
          <Link className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 font-bold text-surface" to="/diari">
            Obre el diari
          </Link>
        </div>
      </>
    )

  const today = localDay()
  if (!weights) return header
  const opened = day ? p.week.find((w) => w.date === day) : undefined
  const weekShown = view === 'setmana' && !opened
  const content =
    view === 'setmana' && !opened ? (
      <WeekView key="week" week={p.week} weights={weights} pattern={p.pattern} horizon={p.horizon} onOpen={(d) => { setEnter(1); setDay(d) }} onScore={setScore} />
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
      <div data-tour="number">
      {p.history === 0 && <p className="mb-2 text-center text-caption font-bold text-primary">Això és un exemple</p>}
      {!weekShown && (
        <div className="relative">
          <AnimatePresence>{score !== null && <Gauge score={score} />}</AnimatePresence>
          <div className="absolute right-0 top-1/2 -translate-y-1/2">
            <ModelGuide personal={weights} population={population!} days={p.history} today={p.today} />
          </div>
        </div>
      )}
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
      </div>
      <div className={`${weekShown ? '' : 'mt-3'} min-w-0`}>{content}</div>
    </>
  )
}
