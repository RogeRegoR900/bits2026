import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarCheck, CalendarDays, CalendarRange, Check, Copy, Eye, Gauge as GaugeIcon, Hourglass, Link2, Link2Off, Minus, Pencil, Plus, QrCode, Radio, Shapes, Share, Sun, Sunrise, Tag, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import { useMemo, useState, type ReactNode } from 'react'
import { HEADER_BTN, HeaderRight } from '../../app/HeaderSlot'
import { db } from '../../core/db'
import { localDay } from '../../core/diary/day'
import { addDays, energyAt, energyCurve, fatigueScore, hourShift, nowcast, wellbeing, type HourEnergy } from '../../core/predictor'
import { usePrefs, useTargetScale } from '../../core/prefs/prefs'
import { renameLink, stopLink, useActiveLinks, type ActiveLink } from '../../core/share/activeLinks'
import { DURATION_STEPS, durationText, HOUR_FROM, HOUR_TO, linkUrl, type Duration, type ShareOptions, type ShareSpan } from '../../core/share/link'
import { newIdentity } from '../../core/share/revoke'
import { Button, Segmented } from '../../ui/kit'
import { Sheet } from '../../ui/Sheet'
import { usePrediction } from '../prediction/usePrediction'
import { ActiveLinks } from './ActiveLinks'
import { buildLink, copyUrl, DEFAULT_SHARE, FAR_DAYS, saveLink, shareUrl } from './createShare'
import { POP } from './labels'
import { MonthPicker } from './MonthPicker'
import { SharePreview } from './SharePreview'

/** Tots els passos de − i +, d'1 hora a 12 mesos; l'últim (null) és sense data final. */
const STEPS: (Duration | null)[] = [...DURATION_STEPS, null]
const HOURS = { h: 1, d: 24, w: 168, m: 730 }
const hoursOf = (d: Duration | null) => (d ? d.n * HOURS[d.u] : Infinity)

/** Durada: un sol selector que passa tot sol d'hores a dies, setmanes i mesos. */
function DurationPicker({ value, onChange }: { value: Duration | null; onChange: (v: Duration | null) => void }) {
  const i = Math.max(0, STEPS.findLastIndex((s) => hoursOf(s) <= hoursOf(value)))
  const btn = 'grid size-14 shrink-0 place-items-center rounded-full bg-surface text-ink shadow-soft disabled:opacity-40'
  return (
    <div role="group" aria-label="Fins quan" className="flex items-center gap-2">
      <button onClick={() => onChange(STEPS[i - 1])} disabled={i === 0} aria-label="Menys temps" className={btn}>
        <Minus size={22} strokeWidth={2.4} aria-hidden="true" />
      </button>
      <span className="flex-1 text-center text-headline font-bold text-ink" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={i} {...POP} className="num block">
            {value ? durationText(value) : <span aria-label="Sense data final">∞</span>}
          </motion.span>
        </AnimatePresence>
      </span>
      <button onClick={() => onChange(STEPS[i + 1])} disabled={i === STEPS.length - 1} aria-label="Més temps" className={btn}>
        <Plus size={22} strokeWidth={2.4} aria-hidden="true" />
      </button>
    </div>
  )
}

/** Targeta d'un grup d'opcions: nom amb icona i, a sota, el control. Creix fins a omplir el lloc. */
function Card({ icon: Icon, label, children }: { icon: typeof Tag; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col rounded-card bg-bg p-3">
      <p className="flex items-center gap-1.5 px-1 text-caption font-bold text-muted" aria-hidden="true">
        <Icon size={18} strokeWidth={2.4} />
        {label}
      </p>
      <div className="grid flex-1 grid-cols-[minmax(0,1fr)] content-center pt-2">{children}</div>
    </div>
  )
}

/** Un enllaç a punt (nou o dels actius): comparteix-lo, mostra'n el QR o copia'l. */
function Ready({ url, name, who }: { url: string; name: string; who: string }) {
  const [qr, setQr] = useState(false)
  const [done, setDone] = useState<'shared' | 'copied' | null>(null)
  const act = (r: 'shared' | 'copied' | 'cancelled') => setDone(r === 'cancelled' ? null : r)
  const tile = 'flex min-h-20 flex-col items-center justify-center gap-1 rounded-card px-1 text-caption font-bold'
  const options = [
    { key: 'share', label: 'Comparteix', icon: Share, on: false, run: () => void shareUrl(url, who).then(act) },
    { key: 'qr', label: 'Codi QR', icon: QrCode, on: qr, run: () => setQr((v) => !v) },
    { key: 'copy', label: 'Copia', icon: Copy, on: false, run: () => void copyUrl(url).then(act) },
  ]
  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <p role="status" className="flex min-h-12 items-center justify-center gap-2 text-center text-title font-bold text-good">
        <Check size={22} strokeWidth={3} className="shrink-0" aria-hidden="true" />
        <span className="min-w-0 truncate">
          {done === 'copied' ? 'Enllaç copiat' : done === 'shared' ? 'Enllaç enviat' : name ? `Enllaç per a ${name}` : 'Enllaç a punt'}
        </span>
      </p>
      <div className="grid grid-cols-3 gap-2">
        {options.map(({ key, label, icon: Icon, on, run }) => (
          <button key={key} onClick={run} aria-pressed={key === 'qr' ? on : undefined} className={`${tile} ${on ? 'bg-primary text-surface' : 'bg-bg text-ink'}`}>
            <Icon size={26} strokeWidth={2.4} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {qr && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mx-auto w-fit rounded-inner bg-white p-3">
              <QRCodeSVG value={url} size={300} className="h-auto max-w-full" level="L" aria-label="Codi QR de l'enllaç" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

/** Atura l'enllaç: dos tocs, perquè no es pot desfer. */
function StopButton({ onStop }: { onStop: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <button
      onClick={() => (sure ? onStop() : setSure(true))}
      className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-full px-5 text-title font-bold ${sure ? 'bg-danger text-surface' : 'bg-bg text-danger'}`}
    >
      <Link2Off size={22} strokeWidth={2.4} aria-hidden="true" />
      {sure ? 'Toca per aturar-lo' : 'Atura l’enllaç'}
    </button>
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
  const weather = useLiveQuery(() => db.weather.where('hour').between(today, addDays(today, FAR_DAYS)).toArray(), [today])
  const links = useActiveLinks()
  const fresh = (): ShareOptions => ({ ...DEFAULT_SHARE, day: today, ...initial })
  const [tab, setTab] = useState<'new' | 'active'>('new')
  const [o, setO] = useState<ShareOptions>(fresh)
  const [editing, setEditing] = useState<{ id: string; was: ShareOptions } | null>(null)
  const [ready, setReady] = useState<{ url: string; name: string } | null>(null)
  const set = (patch: Partial<ShareOptions>) => setO((x) => ({ ...x, ...patch }))

  const weights = useMemo(() => p?.model.getWeights(), [p])
  // Els dies que es poden triar: la previsió (14 dies) i, més enllà, la del model sense meteo.
  const days = useMemo(
    () => (p ? [...p.week, ...Array.from({ length: FAR_DAYS - p.week.length }, (_, i) => addDays(today, p.week.length + i)).map((date) => ({ date, prediction: p.predict(date) }))] : null),
    [p, today],
  )

  // Avui, la mateixa correcció que el Pronòstic (episodis i «Com estic» d'avui), perquè els números coincideixin.
  const eps = useLiveQuery(() => db.episodes.where('start').startsWith(today).toArray(), [today])
  const entries = useLiveQuery(() => db.entries.where('date').equals(today).toArray(), [today])
  const link = useMemo(() => {
    if (!p || !days || !weather || !eps || !entries) return null
    const t = new Date()
    const h = t.getHours() + t.getMinutes() / 60
    const checks = entries
      .filter((e) => e.kind === 'fatigue' && !e.retro)
      .map((e) => ({ hour: Number(e.at.slice(11, 13)) + Number(e.at.slice(14, 16)) / 60, energy: fatigueScore(e.value) / 100 }))
    // L'enllaç guarda un valor per hora: la corba corregida (cada quart d'hora) es llegeix a cada hora.
    const adjust = (date: string, curve: HourEnergy[]) => {
      if (date !== today || h < 6) return curve
      const live = nowcast(curve, date, eps, checks, p.pattern, h, p.today.risk).curve
      const hourly = curve.map((c) => ({ hour: c.hour, energy: energyAt(live, c.hour) }))
      // Les dues hores del voltant es mouen perquè el número d'ara sigui exactament el del Pronòstic.
      const gap = energyAt(live, h) - energyAt(hourly, h)
      return hourly.map((c) => (Math.abs(c.hour - h) < 1 ? { ...c, energy: Math.max(0.03, Math.min(0.97, c.energy + gap)) } : c))
    }
    return buildLink(o, prefs, days, weather, adjust, undefined, weights)
  }, [o, prefs, p, days, weather, eps, entries, today, weights])
  // Número de cada dia, per triar el dia concret.
  const dayScores = useMemo(
    () =>
      days && weather
        ? days.map((w) => {
            const hours = weather.filter((h) => h.hour.startsWith(w.date))
            return { d: w.date, score: wellbeing(energyCurve(w.prediction.risk, hours, HOUR_FROM, HOUR_TO, weights && hourShift(w.prediction, weights, hours))) }
          })
        : [],
    [days, weather, weights],
  )

  // Si només canvia el nom, no cal tornar a enviar res.
  const onlyName = !!editing && sameView(o, editing.was)

  const reset = (next: 'new' | 'active') => {
    setEditing(null)
    setReady(null)
    setO(fresh())
    setTab(next)
  }
  const edit = (l: ActiveLink) => {
    const was = optionsOf(l, today)
    setEditing({ id: l.id, was })
    setReady(null)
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
    // Un enllaç nou porta un identificador que surt de la seva clau (per poder-lo revocar); editat, conserva els seus.
    const old = editing && links.find((l) => l.id === editing.id)
    const me = old ? { id: old.id, key: old.key } : newIdentity()
    const out = { ...link, id: me.id }
    saveLink(out, opts, me.key)
    setEditing(null)
    setReady({ url: linkUrl(out), name: opts.label })
  }
  const stop = () => {
    if (editing) stopLink(editing.id)
    reset('active')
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

      {ready ? (
        <Ready key={ready.url} url={ready.url} name={ready.name} who={prefs.name} />
      ) : showActive ? (
        <ActiveLinks links={links} onEdit={edit} onShare={(l) => setReady({ url: l.url, name: l.label })} />
      ) : (
        <>
          <label className="flex min-h-14 items-center gap-3 rounded-full border-2 border-line bg-surface px-4 focus-within:border-primary">
            <Tag size={22} strokeWidth={2.4} className="shrink-0 text-primary" aria-hidden="true" />
            <span className="sr-only">Nom de l’enllaç (opcional)</span>
            <input value={o.label} maxLength={24} onChange={(e) => set({ label: e.target.value })} placeholder="Per a qui? Mare, Feina…" className="w-full min-w-0 bg-transparent text-body text-ink outline-none placeholder:text-muted" />
          </label>

          {link && <SharePreview link={link} label={o.label.trim()} />}

          <Card icon={Eye} label="Què vols compartir?">
            <Segmented
              compact
              label="Què vols compartir?"
              value={o.mode}
              onChange={(mode) => set({ mode })}
              options={[
                { key: 'live', label: 'El dia a dia', icon: <Radio size={20} strokeWidth={2.4} aria-hidden="true" /> },
                { key: 'day', label: 'Un dia concret', icon: <CalendarCheck size={20} strokeWidth={2.4} aria-hidden="true" /> },
              ]}
            />
          </Card>

          {/* Les dues maneres ocupen el mateix lloc: en canviar, ni el full ni el botó es mouen. */}
          <div className="grid grid-cols-[minmax(0,1fr)]">
            <div className={`grid grid-cols-[minmax(0,1fr)] grid-rows-2 gap-3 [grid-area:1/1] ${o.mode === 'live' ? '' : 'invisible'}`} inert={o.mode !== 'live'}>
              <Card icon={CalendarDays} label="Quins dies">
                <Segmented
                  label="Quins dies"
                  value={String(o.span)}
                  onChange={(v) => set({ span: Number(v) as ShareSpan })}
                  options={[
                    { key: '1', label: 'Avui', icon: <Sun size={24} strokeWidth={2.4} aria-hidden="true" /> },
                    { key: '2', label: 'Avui i demà', icon: <Sunrise size={24} strokeWidth={2.4} aria-hidden="true" /> },
                    { key: '7', label: 'La setmana', icon: <CalendarRange size={24} strokeWidth={2.4} aria-hidden="true" /> },
                  ]}
                />
              </Card>
              <Card icon={Hourglass} label="Fins quan">
                <DurationPicker value={o.until} onChange={(until) => set({ until })} />
              </Card>
            </div>
            <div className={`[grid-area:1/1] ${o.mode === 'day' ? '' : 'invisible'}`} inert={o.mode !== 'day'}>
              <MonthPicker days={dayScores} value={o.day} onChange={(day) => set({ day })} />
            </div>
          </div>

          <Segmented
            compact
            label="Què es veu"
            value={o.causes ? 'yes' : 'no'}
            onChange={(v) => set({ causes: v === 'yes' })}
            options={[
              { key: 'no', label: 'Només l’estat', icon: <GaugeIcon size={20} strokeWidth={2.4} aria-hidden="true" /> },
              { key: 'yes', label: 'Amb les causes', icon: <Shapes size={20} strokeWidth={2.4} aria-hidden="true" /> },
            ]}
          />

          {editing && <StopButton onStop={stop} />}

          <div className="sticky bottom-[calc(-1.25rem-env(safe-area-inset-bottom))] -mx-5 -mb-[calc(1.25rem+env(safe-area-inset-bottom))] grid gap-1 bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-2">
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
    <Sheet open={open} title="Compartir el meu estat" onClose={onClose}>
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
