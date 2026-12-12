import { CalendarCheck, Clock, Link2Off, LockKeyhole, Radio } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { factorByKey } from '../../core/catalog'
import { localDay } from '../../core/diary/day'
import { addDays, bandOf, marginAt, wellbeing } from '../../core/predictor'
import { decodeLink, isExpired, untilText, type SharedLink } from '../../core/share/link'
import { isRevoked } from '../../core/share/revoke'
import { BAND_INK, Gauge } from '../../ui/Gauge'
import { Sheet } from '../../ui/Sheet'
import { EnergyChart } from '../today/EnergyChart'
import { STATUS, WEEKDAY, bestWindow, dayOf, longDate, type ShownFactor } from '../today/forecast'
import { DEFAULT_LAYERS, type Layers } from '../today/layers'
import { Faq } from './Faq'
import { FRIEND_SAY } from './friendText'
import { curveOf, factorsOf, visibleDays } from './shared'

const NO_HOURS: never[] = []
const NONE: never[] = []

function useNow(every = 30_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), every)
    return () => clearInterval(t)
  }, [every])
  return now
}

function useLink() {
  const [link, setLink] = useState(() => decodeLink(location.hash))
  useEffect(() => {
    const on = () => setLink(decodeLink(location.hash))
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return link
}

const hhmm = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`

function Brand() {
  return (
    <div className="flex h-16 items-center gap-2 pt-[env(safe-area-inset-top)]">
      <img src="/favicon.svg" alt="" className="size-8" />
      <span className="text-title font-bold text-ink">Clariana</span>
    </div>
  )
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-10 flex flex-col items-center gap-4 rounded-card bg-surface p-8 text-center shadow-soft">
      <span className="grid size-16 place-items-center rounded-full bg-bg text-muted">
        <Link2Off size={28} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <h1 className="text-headline">{title}</h1>
      <p className="text-body text-muted">{text}</p>
    </motion.div>
  )
}


function FactorInfo({ f, onClose }: { f?: ShownFactor; onClose: () => void }) {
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
            <span className="text-title font-bold" style={{ color: c.fg }}>
              {FRIEND_SAY[f.status]}
            </span>
          </div>
          <p className="text-body leading-snug text-ink">{f.why}</p>
        </div>
      )}
    </Sheet>
  )
}

/** Pastilles de dia: Avui, Demà i els dies de la setmana, amb el número de cada dia. */
function DayTabs({ days, picked, today, onPick }: { days: { d: string; score: number }[]; picked: number; today: string; onPick: (i: number) => void }) {
  const label = (d: string) => (d === today ? 'Avui' : d === addDays(today, 1) ? 'Demà' : WEEKDAY[dayOf(d).getDay()])
  return (
    <div role="tablist" aria-label="Dia" className="mb-4 flex gap-1 rounded-card bg-track p-1">
      {days.map((d, i) => {
        const on = i === picked
        return (
          <button
            key={d.d}
            role="tab"
            aria-selected={on}
            aria-label={`${longDate(d.d)}: ${d.score}`}
            onClick={() => onPick(i)}
            className={`relative flex min-h-12 flex-1 flex-col items-center justify-center rounded-card text-caption font-bold ${on ? 'text-ink' : 'text-muted'}`}
          >
            {on && <motion.span layoutId="shared-day" className="absolute inset-0 rounded-card bg-surface shadow-soft" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
            <span className="relative leading-tight">{label(d.d)}</span>
            {days.length > 2 && (
              <span className="num relative text-micro leading-tight" style={{ color: BAND_INK[bandOf(d.score)] }}>
                {d.score}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function Status({ s }: { s: SharedLink }) {
  const now = useNow()
  const today = localDay(now)
  const days = visibleDays(s, today)
  const [picked, setPicked] = useState(0)
  const [layers, setLayers] = useState<Layers>({
    ...DEFAULT_LAYERS,
    records: false,
    temp: false,
    icons: s.k,
  })
  const [factor, setFactor] = useState<ShownFactor | undefined>()

  if (!days.length) return <Empty title="Encara no hi ha previsió nova" text="Demana-li un enllaç nou." />

  const i = Math.min(picked, days.length - 1)
  const day = days[i]
  const curve = curveOf(day)
  const factors = s.k ? factorsOf(day) : NONE
  const isToday = day.d === today
  const h = now.getHours() + now.getMinutes() / 60
  const nowHour = isToday && h >= 6 ? h : undefined
  const score = wellbeing(curve, nowHour)
  const win = bestWindow(curve)
  const scores = days.map((d) => ({
    d: d.d,
    score: d.d === today && nowHour !== undefined ? score : wellbeing(curveOf(d)),
  }))

  return (
    <>
      <h1 className="text-headline leading-tight">{s.n || 'Com està avui'}</h1>
      <p className="mb-4 text-muted">{isToday ? (nowHour !== undefined ? `Ara, ${hhmm(now)}` : 'Avui') : longDate(day.d)}</p>
      {days.length > 1 && <DayTabs days={scores} picked={i} today={today} onPick={setPicked} />}
      <Gauge score={score} />
      <div className="mt-3">
        <EnergyChart
          key={day.d}
          curve={curve}
          hours={NO_HOURS}
          factors={factors}
          now={nowHour !== undefined ? { hour: nowHour, text: hhmm(now) } : undefined}
          confidence={day.c / 100}
          margin={(t) => {
            // Compta des que es va crear l'enllaç: el que se sabia llavors.
            const m = marginAt(day.c / 100, (Date.parse(`${day.d}T00:00`) - s.t) / 3_600_000 + t)
            return { up: m, down: m }
          }}
          layers={layers}
          measured={NONE}
          label={`Energia prevista per hores, ${longDate(day.d)}. Millor moment ${win.label}`}
          onPick={(k) => setFactor(factors[k])}
          onToggle={(k) => setLayers((l) => ({ ...l, [k]: !l[k] }))}
          chips={s.k ? ['forecast', 'icons'] : ['forecast']}
        />
      </div>

      {factors.length > 0 && (
        <ul className="mt-1 grid gap-2" aria-label="Què li afecta">
          {factors.map((f) => {
            const c = STATUS[f.status]
            const Icon = factorByKey[f.key].icon
            return (
              <li key={f.key}>
                <button onClick={() => setFactor(f)} className="flex min-h-14 w-full items-center gap-3 rounded-card bg-surface px-3 text-left shadow-soft">
                  <span className="grid size-12 shrink-0 place-items-center rounded-full" style={{ background: c.bg, color: c.fg }}>
                    <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <span className="flex-1 font-bold text-ink">{f.label}</span>
                  <span className="rounded-full px-3 py-1 text-caption font-bold" style={{ background: c.bg, color: c.fg }}>
                    {FRIEND_SAY[f.status]}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <p className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-caption text-muted">
        {s.m === 'd' ? <CalendarCheck size={16} strokeWidth={2.4} aria-hidden="true" /> : <Radio size={16} strokeWidth={2.4} aria-hidden="true" />}
        {s.m === 'd' ? 'Només aquest dia' : 'Cada dia, el seu dia'}
        <Clock size={16} strokeWidth={2.4} className="ml-1" aria-hidden="true" />
        {untilText(s.x, now)}
        <span className="basis-full text-center">
          Previsió feta {localDay(new Date(s.t)) === today ? 'avui' : longDate(localDay(new Date(s.t))).toLowerCase()} a les {hhmm(new Date(s.t))}
        </span>
      </p>

      <Faq condition={s.cond} />

      <p className="mt-8 flex items-center justify-center gap-2 text-caption text-muted">
        <LockKeyhole size={16} strokeWidth={2.4} aria-hidden="true" />
        Les dades viuen dins de l’enllaç
      </p>
      <FactorInfo f={factor} onClose={() => setFactor(undefined)} />
    </>
  )
}

/** Pàgina que obre qui rep l'enllaç: el mateix gràfic del Pronòstic, només dels dies compartits. */
export function SharedStatusPage() {
  const s = useLink()
  const now = useNow(60_000)
  // Qui l'ha creat el pot aturar: es pregunta al servidor només per l'identificador (cada cop que es refresca l'hora).
  const [revoked, setRevoked] = useState<string | null>(null)
  const id = s?.id
  const minute = Math.floor(now.getTime() / 300_000)
  useEffect(() => {
    if (id) void isRevoked(id).then((r) => r && setRevoked(id))
  }, [id, minute])
  useEffect(() => {
    document.title = s?.n ? `${s.n} · Clariana` : 'Clariana'
  }, [s])
  return (
    <main className="mx-auto min-h-dvh max-w-xl px-5 pb-12">
      <Brand />
      {!s ? (
        <Empty title="Aquest enllaç no funciona" text="Potser s’ha copiat a mitges. Demana’n un de nou." />
      ) : revoked === s.id ? (
        <Empty title="Aquest enllaç ja no està actiu" text="Qui te l’ha enviat l’ha aturat." />
      ) : isExpired(s, now.getTime()) ? (
        <Empty title="Aquest enllaç ha caducat" text="Demana-li un enllaç nou." />
      ) : (
        <Status s={s} />
      )}
    </main>
  )
}
