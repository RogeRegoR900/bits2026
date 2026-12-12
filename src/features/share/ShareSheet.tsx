import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarCheck, Check, Copy, Hourglass, Link2, Minus, Pencil, Plus, Radio, Shapes, Share, Tag, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import { useMemo, useState } from 'react'
import { HEADER_BTN, HeaderRight } from '../../app/HeaderSlot'
import { db } from '../../core/db'
import { localDay } from '../../core/diary/day'
import { addDays, bandOf, energyAt, energyCurve, fatigueScore, nowcast, wellbeing, type HourEnergy } from '../../core/predictor'
import { usePrefs, useTargetScale } from '../../core/prefs/prefs'
import { setConsent } from '../../core/privacy/consent'
import { renameLink, useActiveLinks, type ActiveLink } from '../../core/share/activeLinks'
import { DURATION_STEPS, durationText, HOUR_FROM, HOUR_TO, linkUrl, type Duration, type SharedLink, type ShareOptions, type ShareSpan } from '../../core/share/link'
import { BAND_INK } from '../../ui/Gauge'
import { Button, Segmented } from '../../ui/kit'
import { Sheet } from '../../ui/Sheet'
import { Switch } from '../../ui/Switch'
import { usePrediction } from '../prediction/usePrediction'
import { WEEKDAY, dayOf } from '../today/forecast'
import { ActiveLinks } from './ActiveLinks'
import { buildLink, DEFAULT_SHARE, MAX_DAYS, sendLink } from './createShare'
import { POP, dayShort } from './labels'
import { SharePreview } from './SharePreview'
import { lastCarried } from './shared'

type Unit = Duration['u'] | 'stop'
const UNITS: { key: Unit; label: string }[] = [
  { key: 'h', label: 'Hores' },
  { key: 'd', label: 'Dies' },
  { key: 'w', label: 'Setm.' },
  { key: 'm', label: 'Mesos' },
  { key: 'stop', label: '∞' },
]
/** Tots els passos de − i +; l'últim (null) és sense data final. */
const STEPS: (Duration | null)[] = [...DURATION_STEPS, null]

/** Durada: − i + recorren d'1 hora a sense fi; els noms de sota hi salten directament. */
function DurationPicker({ value, onChange }: { value: Duration | null; onChange: (v: Duration | null) => void }) {
  const i = Math.max(0, STEPS.findIndex((s) => s?.n === value?.n && s?.u === value?.u))
  const btn = 'grid size-12 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft disabled:opacity-40'
  return (
    <div role="group" aria-label="Fins quan" className="grid gap-1 rounded-card bg-track p-1">
      <div className="flex items-center gap-2">
        <button onClick={() => onChange(STEPS[i - 1])} disabled={i === 0} aria-label="Menys temps" className={btn}>
          <Minus size={22} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <span className="flex flex-1 items-center justify-center gap-2 text-title font-bold text-ink" aria-live="polite">
          <Hourglass size={20} strokeWidth={2.4} className="text-primary" aria-hidden="true" />
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={i} {...POP} className="num">
              {value ? durationText(value) : 'Sense fi'}
            </motion.span>
          </AnimatePresence>
        </span>
        <button onClick={() => onChange(STEPS[i + 1])} disabled={i === STEPS.length - 1} aria-label="Més temps" className={btn}>
          <Plus size={22} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
      <Segmented<Unit> compact label="Unitat de temps" value={value?.u ?? 'stop'} onChange={(u) => onChange(u === 'stop' ? null : DURATION_STEPS.find((d) => d.u === u)!)} options={UNITS} />
    </div>
  )
}

function DayPicker({ days, value, onChange }: { days: { d: string; score: number }[]; value: string; onChange: (d: string) => void }) {
  const today = localDay()
  return (
    <div role="radiogroup" aria-label="Quin dia" className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1">
      {days.map(({ d, score }) => {
        const on = d === value
        return (
          <button
            key={d}
            role="radio"
            aria-checked={on}
            aria-label={`${dayShort(d, today)}: ${score}`}
            onClick={() => onChange(d)}
            className={`flex min-h-16 w-14 shrink-0 flex-col items-center justify-center rounded-inner border-2 text-micro font-bold leading-tight ${on ? 'border-primary bg-primary-soft text-ink' : 'border-transparent bg-bg text-muted'}`}
          >
            <span>{d === today ? 'Avui' : d === addDays(today, 1) ? 'Demà' : WEEKDAY[dayOf(d).getDay()]}</span>
            <span className="num text-body">{dayOf(d).getDate()}</span>
            <span className="mt-0.5 h-1.5 w-5 rounded-full" style={{ background: BAND_INK[bandOf(score)] }} />
          </button>
        )
      })}
    </div>
  )
}

/** Enllaç enviat: ocupa el lloc de les opcions. */
function Sent({ link, result, onCopy, onDone }: { link: SharedLink; result: string; onCopy: () => void; onDone: () => void }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="grid justify-items-center gap-3">
      <span role="status" className="flex items-center gap-2 text-title font-bold text-good">
        <Check size={22} strokeWidth={3} aria-hidden="true" />
        {result === 'copied' ? 'Enllaç copiat' : result === 'shared' ? 'Enllaç enviat' : 'Enllaç a punt'}
      </span>
      <div className="rounded-inner bg-white p-3">
        <QRCodeSVG value={linkUrl(link)} size={300} className="h-auto max-w-full" level="L" aria-label="Codi QR de l'enllaç" />
      </div>
      <div className="grid w-full grid-cols-2 gap-2">
        <Button kind="quiet" icon={Copy} onClick={onCopy}>
          Copia
        </Button>
        <Button icon={Link2} onClick={onDone}>
          Actius
        </Button>
      </div>
    </motion.div>
  )
}

/** Opcions d'un enllaç actiu; els d'abans de poder-los editar no les porten totes. */
const optionsOf = (l: ActiveLink, today: string): ShareOptions => {
  const o = l.o ?? { ...DEFAULT_SHARE, mode: l.d ? 'day' : 'live', day: l.d ?? today, causes: l.k, span: l.s, label: l.label }
  return o.day < today ? { ...o, day: today } : o
}
const sameView = (a: ShareOptions, b: ShareOptions) => JSON.stringify({ ...a, label: '' }) === JSON.stringify({ ...b, label: '' })

function ShareBody({ initial }: { initial?: Partial<ShareOptions> }) {
  const prefs = usePrefs()
  const p = usePrediction()
  const today = localDay()
  const weather = useLiveQuery(() => db.weather.where('hour').between(today, addDays(today, MAX_DAYS)).toArray(), [today])
  const links = useActiveLinks()
  const fresh = (): ShareOptions => ({ ...DEFAULT_SHARE, day: today, ...initial })
  const [tab, setTab] = useState<'new' | 'active'>('new')
  const [o, setO] = useState<ShareOptions>(fresh)
  const [editing, setEditing] = useState<{ id: string; was: ShareOptions } | null>(null)
  const [sent, setSent] = useState<{ link: SharedLink; result: string } | null>(null)
  const set = (patch: Partial<ShareOptions>) => setO((x) => ({ ...x, ...patch }))

  // Avui, la mateixa correcció que el Pronòstic (episodis i «Com estic» d'avui), perquè els números coincideixin.
  const eps = useLiveQuery(() => db.episodes.where('start').startsWith(today).toArray(), [today])
  const entries = useLiveQuery(() => db.entries.where('date').equals(today).toArray(), [today])
  const link = useMemo(() => {
    if (!p || !weather || !eps || !entries) return null
    const t = new Date()
    const h = t.getHours() + t.getMinutes() / 60
    const checks = entries
      .filter((e) => e.kind === 'fatigue' && !e.retro)
      .map((e) => ({ hour: Number(e.at.slice(11, 13)) + Number(e.at.slice(14, 16)) / 60, energy: fatigueScore(e.value) / 100 }))
    // L'enllaç guarda un valor per hora: la corba corregida (cada quart d'hora) es llegeix a cada hora.
    const adjust = (date: string, curve: HourEnergy[]) => {
      if (date !== today || h < 6) return curve
      const live = nowcast(curve, date, eps, checks, p.pattern, h).curve
      const hourly = curve.map((c) => ({ hour: c.hour, energy: energyAt(live, c.hour) }))
      // Les dues hores del voltant es mouen perquè el número d'ara sigui exactament el del Pronòstic.
      const gap = energyAt(live, h) - energyAt(hourly, h)
      return hourly.map((c) => (Math.abs(c.hour - h) < 1 ? { ...c, energy: Math.max(0.03, Math.min(0.97, c.energy + gap)) } : c))
    }
    return buildLink(o, prefs, p.week, weather, adjust)
  }, [o, prefs, p, weather, eps, entries, today])
  // Número de cada dia, per triar el dia concret.
  const dayScores = useMemo(
    () =>
      p && weather
        ? p.week.slice(0, MAX_DAYS).map((w) => ({ d: w.date, score: wellbeing(energyCurve(w.prediction.risk, weather.filter((h) => h.hour.startsWith(w.date)), HOUR_FROM, HOUR_TO)) }))
        : [],
    [p, weather],
  )

  // El dia a dia només porta la previsió que ja hi ha (sense servidor, l'enllaç no s'actualitza).
  const last = link && o.mode === 'live' ? lastCarried(link) : undefined
  const short = !!link && !!last && (link.x === null || last < localDay(new Date(link.x - 1)))
  // Si només canvia el nom, no cal tornar a enviar res.
  const onlyName = !!editing && sameView(o, editing.was)

  const reset = (next: 'new' | 'active') => {
    setEditing(null)
    setSent(null)
    setO(fresh())
    setTab(next)
  }
  const edit = (l: ActiveLink) => {
    const was = optionsOf(l, today)
    setEditing({ id: l.id, was })
    setSent(null)
    setO(was)
    setTab('new')
  }
  const submit = async () => {
    if (!link) return
    const opts = { ...o, label: o.label.trim() }
    if (editing && onlyName) {
      renameLink(editing.id, opts.label)
      reset('active')
      return
    }
    if (!prefs.consents.friends) await setConsent('friends', true)
    const out = editing ? { ...link, id: editing.id } : link
    setSent({ link: out, result: await sendLink(out, opts) })
  }

  const showActive = tab === 'active' && links.length > 0
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      {editing ? (
        <div className="flex min-h-12 items-center gap-2 rounded-card bg-primary-soft pl-4 font-bold text-ink">
          <Pencil size={20} strokeWidth={2.4} className="shrink-0 text-primary" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate">Edites {editing.was.label || 'l’enllaç'}</span>
          <button onClick={() => reset('active')} aria-label="Deixa d’editar" className="grid size-12 shrink-0 place-items-center">
            <X size={22} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
      ) : (
        links.length > 0 && (
          <Segmented
            compact
            label="Enllaços"
            value={showActive ? 'active' : 'new'}
            onChange={(t) => reset(t)}
            options={[
              { key: 'new', label: 'Nou', icon: <Plus size={20} strokeWidth={2.4} aria-hidden="true" /> },
              { key: 'active', label: `Actius (${links.length})`, icon: <Link2 size={20} strokeWidth={2.4} aria-hidden="true" /> },
            ]}
          />
        )
      )}

      {showActive ? (
        <ActiveLinks links={links} onEdit={edit} />
      ) : sent ? (
        <Sent link={sent.link} result={sent.result} onDone={() => reset('active')} onCopy={() => navigator.clipboard?.writeText(linkUrl(sent.link)).then(() => setSent({ ...sent, result: 'copied' }))} />
      ) : (
        <>
          {link && <SharePreview link={link} label={o.label.trim()} />}

          <Segmented
            compact
            label="Com ho veu"
            value={o.mode}
            onChange={(mode) => set({ mode })}
            options={[
              { key: 'live', label: 'El dia a dia', icon: <Radio size={20} strokeWidth={2.4} aria-hidden="true" /> },
              { key: 'day', label: 'Un dia concret', icon: <CalendarCheck size={20} strokeWidth={2.4} aria-hidden="true" /> },
            ]}
          />

          {o.mode === 'day' ? (
            <DayPicker days={dayScores} value={o.day} onChange={(day) => set({ day })} />
          ) : (
            <>
              <Segmented
                compact
                label="Quins dies"
                value={String(o.span)}
                onChange={(v) => set({ span: Number(v) as ShareSpan })}
                options={[
                  { key: '1', label: 'Avui' },
                  { key: '2', label: 'Avui i demà' },
                  { key: '7', label: 'La setmana' },
                ]}
              />
              <DurationPicker value={o.until} onChange={(until) => set({ until })} />
              {short && <p className="-mt-1 px-2 text-caption leading-snug text-muted">Porta {MAX_DAYS} dies de previsió. Després, envia’n un de nou.</p>}
            </>
          )}

          <div className="flex items-center gap-3">
            <label className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-full border-2 border-line bg-surface px-3 focus-within:border-primary">
              <Tag size={20} strokeWidth={2.4} className="shrink-0 text-primary" aria-hidden="true" />
              <span className="sr-only">Nom de l’enllaç (opcional)</span>
              <input value={o.label} maxLength={24} onChange={(e) => set({ label: e.target.value })} placeholder="Per a qui?" className="w-full min-w-0 bg-transparent text-body text-ink outline-none placeholder:text-muted" />
            </label>
            <div className="flex shrink-0 items-center gap-2 font-bold text-ink">
              <Shapes size={20} strokeWidth={2.4} className="text-primary" aria-hidden="true" />
              Causes
              <Switch on={o.causes} onChange={(causes) => set({ causes })} label="Mostra les causes" />
            </div>
          </div>

          <div className="sticky bottom-0 -mx-5 grid gap-1 bg-surface px-5 pt-2">
            {/* El permís és explícit: es diu abans del toc que el dona. */}
            {!prefs.consents.friends && !onlyName && <p className="text-center text-caption leading-snug text-muted">En compartir, dones el permís «Amics i família».</p>}
            {editing && !onlyName && <p className="text-center text-caption text-muted">L’enllaç antic no canvia: cal enviar aquest.</p>}
            <Button icon={onlyName ? Check : Share} disabled={!link?.days.length} onClick={submit}>
              {!editing ? 'Comparteix' : onlyName ? 'Desa' : 'Envia l’enllaç nou'}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

/** Full de Compartir (botó de dalt a la dreta): un enllaç nou, o els actius per editar-los i aturar-los. */
export function ShareSheet({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: Partial<ShareOptions> }) {
  return (
    <Sheet open={open} title="Compartir" onClose={onClose}>
      <ShareBody initial={initial} />
    </Sheet>
  )
}

/**
 * Botó de Compartir de la capçalera, només al Pronòstic. El full s'obre amb els dies que s'estan
 * mirant: Avui → avui, Demà → fins demà, Setmana → la setmana (i una setmana de durada).
 */
export function ShareButton({ span }: { span: ShareSpan }) {
  const [open, setOpen] = useState(false)
  const k = useTargetScale()
  return (
    <>
      <HeaderRight>
        <button onClick={() => setOpen(true)} aria-label="Compartir" aria-haspopup="dialog" className={HEADER_BTN}>
          <Share size={Math.round(22 * k)} strokeWidth={2} aria-hidden="true" />
        </button>
      </HeaderRight>
      {/* El full va fora de la capçalera: dins seu quedaria per sota de la barra inferior. */}
      <ShareSheet open={open} onClose={() => setOpen(false)} initial={{ span, until: span === 7 ? { n: 1, u: 'w' } : { n: 24, u: 'h' } }} />
    </>
  )
}
