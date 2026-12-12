import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarDays, Check, Copy, Eye, Gauge as GaugeIcon, Info, Link2, Minus, Plus, Shapes, Share, Stethoscope, Tag, Timer, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { factorByKey } from '../../core/catalog'
import { db } from '../../core/db'
import { localDay } from '../../core/diary/day'
import { addDays, wellbeing } from '../../core/predictor'
import { usePrefs, useTargetScale } from '../../core/prefs/prefs'
import { HEADER_BTN, HeaderRight } from '../../app/HeaderSlot'
import { setConsent } from '../../core/privacy/consent'
import { stopLink, useActiveLinks, type ActiveLink } from '../../core/share/activeLinks'
import { linkUrl, type SharedLink, type ShareSpan, type ShareUntil } from '../../core/share/link'
import { Gauge } from '../../ui/Gauge'
import { Sheet } from '../../ui/Sheet'
import { usePrediction } from '../prediction/usePrediction'
import { STATUS, dayOf } from '../today/forecast'
import { buildLink, DEFAULT_SHARE, sendLink, type ShareOptions } from './createShare'
import { curveOf, factorsOf, visibleDays } from './shared'

const SPANS: { v: ShareSpan; label: string }[] = [
  { v: 1, label: 'Avui' },
  { v: 2, label: 'Demà' },
  { v: 7, label: 'La setmana' },
]
const UNTIL: { v: ShareUntil; label: string }[] = [
  { v: '24h', label: '24 h' },
  { v: '7d', label: '7 dies' },
  { v: 'stop', label: 'Fins que l’aturi' },
  { v: 'custom', label: 'Personalitzat' },
]
const WEEKDAY_LOWER = ['diumenge', 'dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres', 'dissabte']
const spanLabel = (s: ShareSpan) => SPANS.find((x) => x.v === s)!.label
const untilShort = (x: number | null) => {
  if (x === null) return 'fins que l’aturis'
  const last = localDay(new Date(x - 1))
  const at = new Date(x)
  if (at.getHours() !== 0 || at.getMinutes() !== 0) return `fins ${last === localDay() ? 'avui' : 'demà'} a les ${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`
  return last === localDay() ? 'fins a mitjanit' : `fins ${WEEKDAY_LOWER[dayOf(last).getDay()]}`
}

function Group({ icon: Icon, label, children }: { icon: typeof Eye; label: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 flex items-center gap-1.5 text-caption font-bold text-muted">
        <Icon size={16} strokeWidth={2.4} aria-hidden="true" />
        {label}
      </legend>
      {children}
    </fieldset>
  )
}

function Choice<T extends string | number>({
  value,
  options,
  onChange,
  cols,
  label,
}: {
  value: T
  options: { v: T; label: string; icon?: typeof Eye }[]
  onChange: (v: T) => void
  cols: string
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`grid gap-2 ${cols}`}>
      {options.map((o) => {
        const on = o.v === value
        const Icon = o.icon
        return (
          <motion.button
            key={o.v}
            role="radio"
            aria-checked={on}
            whileTap={{ scale: 0.96 }}
            onClick={() => onChange(o.v)}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-full border-2 px-3 text-caption font-bold leading-tight transition-colors ${on ? 'border-primary bg-primary-soft text-ink' : 'border-transparent bg-bg text-muted'}`}
          >
            {Icon && <Icon size={22} strokeWidth={2.4} className={on ? 'text-primary' : ''} aria-hidden="true" />}
            {o.label}
          </motion.button>
        )
      })}
    </div>
  )
}

/** Vista prèvia petita del que veurà l'altra persona; canvia en directe amb les opcions. */
function Preview({ link }: { link: SharedLink }) {
  const days = visibleDays(link)
  const d = days[0]
  if (!d) return null
  const curve = curveOf(d)
  const now = new Date()
  const h = now.getHours() + now.getMinutes() / 60
  const nowHour = h >= 6 ? h : undefined
  const W = 260
  const Hh = 70
  const x = (hr: number) => ((hr - 6) / 18) * W
  const y = (e: number) => Hh - 6 - e * (Hh - 12)
  const path = curve.map((c, i) => `${i ? 'L' : 'M'}${x(c.hour).toFixed(1)} ${y(c.energy).toFixed(1)}`).join(' ')
  const factors = link.k ? factorsOf(d) : []
  return (
    <div className="rounded-card border-2 border-line bg-bg p-3" aria-label="Vista prèvia del que veurà" role="img">
      <div className="flex items-center gap-2 pb-1">
        <Eye size={16} strokeWidth={2.4} className="text-muted" aria-hidden="true" />
        <span className="flex-1 truncate text-caption font-bold text-ink">{link.n ? `Com està ${link.n}` : 'Com està avui'}</span>
        <span className="flex gap-1" aria-hidden="true">
          {days.slice(0, 7).map((dd, i) => (
            <span key={dd.d} className={`h-1.5 w-3 rounded-full ${i === 0 ? 'bg-ink' : 'bg-tick'}`} />
          ))}
        </span>
      </div>
      <div className="flex items-end gap-3">
        <div className="w-[86px] shrink-0">
          <Gauge score={wellbeing(curve, nowHour)} small />
        </div>
        <svg viewBox={`0 0 ${W} ${Hh}`} className="h-[70px] min-w-0 flex-1" aria-hidden="true">
          <path d={`M0 ${Hh - 4}H${W}`} stroke="var(--color-line)" strokeWidth="2" />
          <path d={`${path} L${W} ${Hh - 4} L0 ${Hh - 4} Z`} fill="var(--color-good-soft)" />
          <path d={path} fill="none" stroke="var(--color-curve)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" opacity={0.28} />
          {nowHour !== undefined && <path d={`M${x(nowHour)} 2V${Hh - 4}`} stroke="var(--color-ink)" strokeWidth="2" />}
        </svg>
      </div>
      <AnimatePresence initial={false}>
        {factors.length > 0 && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="flex gap-1.5 overflow-hidden pt-2">
            {factors.map((f) => {
              const Icon = factorByKey[f.key].icon
              const c = STATUS[f.status]
              return (
                <span key={f.key} className="grid size-8 place-items-center rounded-full" style={{ background: c.bg, color: c.fg }} title={f.label}>
                  <Icon size={16} strokeWidth={2.2} aria-hidden="true" />
                </span>
              )
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Sent({ link, result, onCopy }: { link: SharedLink; result: string; onCopy: () => void }) {
  const url = linkUrl(link)
  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="grid justify-items-center gap-3 rounded-card bg-bg p-4">
      <span className="flex items-center gap-2 text-title font-bold text-good">
        <Check size={22} strokeWidth={3} aria-hidden="true" />
        {result === 'copied' ? 'Enllaç copiat' : result === 'shared' ? 'Enllaç enviat' : 'Enllaç a punt'}
      </span>
      <div className="rounded-inner bg-white p-3">
        <QRCodeSVG value={url} size={176} level="L" aria-label="Codi QR de l'enllaç" />
      </div>
      <button onClick={onCopy} className="flex min-h-12 items-center gap-2 rounded-full bg-surface px-5 font-bold text-ink shadow-soft">
        <Copy size={22} strokeWidth={2.4} aria-hidden="true" />
        Copia l’enllaç
      </button>
    </motion.div>
  )
}

function LinkRow({ l }: { l: ActiveLink }) {
  return (
    <motion.li layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -24 }} className="flex min-h-16 min-w-0 flex-wrap items-center gap-3 rounded-card bg-bg py-2 pl-3 pr-2">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-surface text-primary">
        <Link2 size={22} strokeWidth={2.4} aria-hidden="true" />
      </span>
      <span className="min-w-24 flex-1">
        <span className="block truncate font-bold text-ink">{l.label || 'Sense nom'}</span>
        <span className="flex items-center gap-1.5 text-caption text-muted">
          {l.k && <Shapes size={16} strokeWidth={2.4} aria-label="amb causes" />}
          {spanLabel(l.s)} · {untilShort(l.x)}
        </span>
      </span>
      <button
        onClick={() => stopLink(l.id)}
        aria-label={`Atura l’enllaç ${l.label || 'sense nom'}`}
        className="ml-auto flex min-h-12 items-center gap-1.5 rounded-full bg-surface px-4 font-bold text-danger shadow-soft"
      >
        <X size={22} strokeWidth={2.8} aria-hidden="true" />
        Atura
      </button>
    </motion.li>
  )
}

function ShareBody({ onClose, initial }: { onClose: () => void; initial?: Partial<ShareOptions> }) {
  const nav = useNavigate()
  const prefs = usePrefs()
  const p = usePrediction()
  const today = localDay()
  const weather = useLiveQuery(() => db.weather.where('hour').between(today, addDays(today, 8)).toArray(), [today])
  const links = useActiveLinks()
  const [o, setO] = useState<ShareOptions>(() => ({ ...DEFAULT_SHARE, ...initial }))
  const [sent, setSent] = useState<{ link: SharedLink; result: string } | null>(null)
  const set = (patch: Partial<ShareOptions>) => {
    setO((x) => ({ ...x, ...patch }))
    setSent(null)
  }
  const link = useMemo(() => (p && weather ? buildLink(o, prefs, p.week, weather) : null), [o, prefs, p, weather])
  const ready = !!link && link.days.length > 0

  const share = async () => {
    if (!link) return
    if (!prefs.consents.friends) await setConsent('friends', true)
    const result = await sendLink(link, o.label.trim())
    setSent({ link, result })
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      {link && <Preview link={{ ...link, n: prefs.name }} />}

      <Group icon={Eye} label="Què es veu">
        <Choice
          label="Què es veu"
          cols="grid-cols-[repeat(2,minmax(0,1fr))]"
          value={o.causes ? 'yes' : 'no'}
          onChange={(v) => set({ causes: v === 'yes' })}
          options={[
            { v: 'no', label: 'Només l’estat', icon: GaugeIcon },
            { v: 'yes', label: 'També les causes', icon: Shapes },
          ]}
        />
      </Group>

      <Group icon={CalendarDays} label="Quins dies">
        <Choice label="Quins dies" cols="grid-cols-[repeat(3,minmax(0,1fr))]" value={o.span} onChange={(span) => set({ span })} options={SPANS} />
      </Group>

      <Group icon={Timer} label="Fins quan">
        <Choice label="Fins quan" cols="grid-cols-[repeat(2,minmax(0,1fr))]" value={o.until} onChange={(until) => set({ until })} options={UNTIL} />
        {o.until === 'custom' && (
          <div className="flex min-h-14 items-center gap-2 rounded-full bg-bg px-2" role="group" aria-label="Quants dies">
            <button onClick={() => set({ days: Math.max(1, o.days - 1) })} aria-label="Un dia menys" className="grid size-12 place-items-center rounded-full bg-surface text-ink shadow-soft">
              <Minus size={22} strokeWidth={2.4} aria-hidden="true" />
            </button>
            <span className="num flex-1 text-center text-title" aria-live="polite">
              {o.days} {o.days === 1 ? 'dia' : 'dies'}
            </span>
            <button onClick={() => set({ days: Math.min(30, o.days + 1) })} aria-label="Un dia més" className="grid size-12 place-items-center rounded-full bg-surface text-ink shadow-soft">
              <Plus size={22} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
        )}
      </Group>

      <label className="flex min-h-14 items-center gap-3 rounded-full border-2 border-line bg-surface px-4 focus-within:border-primary">
        <Tag size={22} strokeWidth={2.4} className="shrink-0 text-muted" aria-hidden="true" />
        <span className="sr-only">Nom de l’enllaç</span>
        <input
          value={o.label}
          onChange={(e) => set({ label: e.target.value.slice(0, 24) })}
          placeholder="Nom (opcional): Mare, Feina…"
          className="min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted"
        />
      </label>

      <p className="flex gap-2 text-caption leading-snug text-muted">
        <Info size={22} strokeWidth={2.4} className="mt-0.5 shrink-0" aria-hidden="true" />
        En compartir, dones el permís «Amics i família». Sense servidor: aturar-lo el treu d’aquí, però qui ja el té el veu fins que caduca.
      </p>

      {sent ? (
        <Sent link={sent.link} result={sent.result} onCopy={() => navigator.clipboard?.writeText(linkUrl(sent.link)).then(() => setSent({ ...sent, result: 'copied' }))} />
      ) : (
        <motion.button
          whileTap={{ scale: 0.97 }}
          disabled={!ready}
          onClick={share}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-title font-bold text-white disabled:opacity-40"
        >
          <Share size={22} strokeWidth={2.4} aria-hidden="true" />
          Comparteix
        </motion.button>
      )}

      {links.length > 0 && (
        <section aria-labelledby="active-links" className="grid min-w-0 grid-cols-1 gap-2">
          <h3 id="active-links" className="flex items-center gap-1.5 text-caption font-bold text-muted">
            <Link2 size={16} strokeWidth={2.4} aria-hidden="true" />
            Enllaços actius
          </h3>
          <ul className="grid grid-cols-1 gap-2">
            <AnimatePresence initial={false}>
              {links.map((l) => (
                <LinkRow key={l.id} l={l} />
              ))}
            </AnimatePresence>
          </ul>
        </section>
      )}

      <button
        onClick={() => {
          onClose()
          nav('/informe')
        }}
        className="flex min-h-16 items-center gap-3 rounded-card border-2 border-line bg-surface px-4 text-left"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
          <Stethoscope size={22} strokeWidth={2.2} aria-hidden="true" />
        </span>
        <span className="flex-1 text-body font-bold text-ink">Informe per al metge</span>
      </button>
    </div>
  )
}

/** Full de Compartir (botó de dalt a la dreta): enllaç amb privadesa, enllaços actius i informe del metge. */
export function ShareSheet({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: Partial<ShareOptions> }) {
  return (
    <Sheet open={open} title="Compartir" onClose={onClose}>
      <ShareBody onClose={onClose} initial={initial} />
    </Sheet>
  )
}

/**
 * Botó de Compartir de la capçalera, només al Pronòstic. El full s'obre amb els dies que s'estan
 * mirant: Avui → avui, Demà → fins demà, Setmana → la setmana (i 7 dies de durada).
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
      <ShareSheet open={open} onClose={() => setOpen(false)} initial={{ span, until: span === 7 ? '7d' : '24h' }} />
    </>
  )
}
