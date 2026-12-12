import { Activity, Apple, ArrowDownUp, Check, ChevronDown, CircleHelp, CircleOff, Droplets, Footprints, LoaderCircle, LocateFixed, MapPin, Search, Snowflake, Sun, Thermometer, UserRound, UsersRound, Watch, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { EXCLUSIVE_SENSITIVITY, getPrefs, setPrefs, usePrefs, type Prefs, type Sensitivity, type WearableKind } from '../../core/prefs/prefs'
import { setConsent } from '../../core/privacy/consent'
import { MY_AREA, setAutoLocation } from '../../core/sources/location'
import { SimulatedWearable } from '../../core/sources/simulatedWearable'
import { loadDemo } from '../../core/synthetic/loadDemo'
import { PROFILES } from '../../core/synthetic/profiles'
import { IconBubble } from '../../ui/kit'
import { TAP } from '../../ui/motion'

/** Peces compartides entre la Benvinguda i Ajustos: una sola manera de triar cada cosa. */

const tile = 'relative flex flex-col items-center justify-center gap-2 rounded-card border-2 font-bold transition-colors'
const tileOn = 'border-primary bg-primary-soft text-ink'
const tileOff = 'border-transparent bg-surface text-ink shadow-soft'

/** Nom i cognoms (opcionals): el nom el veu qui rep un enllaç teu; els cognoms, només el metge. */
export function NameField({ value, surname, flat = false, onSaved }: { value: string; surname: string; flat?: boolean; onSaved?: () => void }) {
  const fields = [
    { key: 'name', value, max: 24, auto: 'given-name', label: 'El teu nom', icon: UserRound },
    { key: 'surname', value: surname, max: 48, auto: 'family-name', label: 'Cognoms (opcional)', icon: UsersRound },
  ] as const
  return (
    <div className="space-y-3">
      {fields.map((f) => (
        <label key={f.key} className={`flex min-h-14 items-center gap-3 rounded-card px-4 focus-within:ring-2 focus-within:ring-primary ${flat ? 'bg-bg' : 'bg-surface shadow-soft'}`}>
          <f.icon size={22} strokeWidth={2.2} className="shrink-0 text-primary" aria-hidden="true" />
          <input
            value={f.value}
            maxLength={f.max}
            autoComplete={f.auto}
            onChange={(e) => {
              setPrefs({ [f.key]: e.target.value })
              onSaved?.()
            }}
            placeholder={f.label}
            aria-label={f.label}
            className="min-w-0 flex-1 bg-transparent text-body font-semibold text-ink outline-none placeholder:text-muted"
          />
        </label>
      ))}
    </div>
  )
}

export const SENSITIVITY: { key: Sensitivity; label: string; icon: (size: number) => React.ReactNode }[] = [
  { key: 'none', label: 'No m’afecta', icon: (s) => <CircleOff size={s} strokeWidth={2.2} className="text-muted" aria-hidden="true" /> },
  { key: 'unknown', label: 'No ho sé', icon: (s) => <CircleHelp size={s} strokeWidth={2.2} className="text-muted" aria-hidden="true" /> },
  { key: 'heat', label: 'La calor', icon: (s) => <Sun size={s} strokeWidth={2.2} className="text-warn" aria-hidden="true" /> },
  { key: 'cold', label: 'El fred', icon: (s) => <Snowflake size={s} strokeWidth={2.2} className="text-weather" aria-hidden="true" /> },
  { key: 'swings', label: 'Canvis bruscos', icon: (s) => <ArrowDownUp size={s} strokeWidth={2.2} className="text-change" aria-hidden="true" /> },
  { key: 'humid', label: 'La humitat', icon: (s) => <Droplets size={s} strokeWidth={2.2} className="text-weather" aria-hidden="true" /> },
]

/** Toc a una opció: les combinables (quadrats) s'afegeixen o es treuen; «No m'afecta» i «No ho sé» (rodones) van soles. */
export function toggleSensitivity(list: Sensitivity[], k: Sensitivity): Sensitivity[] {
  if (EXCLUSIVE_SENSITIVITY.includes(k)) return [k]
  const rest = list.filter((x) => !EXCLUSIVE_SENSITIVITY.includes(x))
  const next = rest.includes(k) ? rest.filter((x) => x !== k) : [...rest, k]
  return next.length ? SENSITIVITY.map((o) => o.key).filter((x) => next.includes(x)) : ['none']
}

/**
 * «Quin clima t'afecta?»: desplegable de resposta múltiple. Tancat, mostra el que has triat;
 * obert, primer les que van soles (rodones) i després les combinables (quadrats).
 * Amb `expanded` (Ajustos) la llista hi és sempre i la capçalera no es plega.
 */
export function SensitivityPicker({ value, onChange, card = false, expanded = false }: { value: Sensitivity[]; onChange: (s: Sensitivity[]) => void; card?: boolean; expanded?: boolean }) {
  const [openState, setOpen] = useState(false)
  const open = expanded || openState
  const chosen = SENSITIVITY.filter((o) => value.includes(o.key))
  return (
    <div className={card ? 'rounded-card bg-surface px-4 shadow-soft' : ''}>
      {expanded ? (
        <div className="flex min-h-16 w-full items-center gap-3 py-2">
          <IconBubble icon={Thermometer} />
          <span className="text-body font-bold text-ink">Quin clima t’afecta?</span>
        </div>
      ) : (
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex min-h-16 w-full items-center gap-3 py-2 text-left">
        <IconBubble icon={Thermometer} />
        <span className="min-w-0 flex-1">
          <span className="block text-body font-bold text-ink">Quin clima t’afecta?</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-body font-bold text-primary">
            {chosen.map((o) => (
              <span key={o.key} className="flex items-center gap-1.5">
                {o.icon(20)}
                {o.label}
              </span>
            ))}
          </span>
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="shrink-0 text-muted">
          <ChevronDown size={22} strokeWidth={2.4} aria-hidden="true" />
        </motion.span>
      </button>
      )}
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul aria-label="Quin clima t’afecta?" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            {SENSITIVITY.map((o) => {
              const on = value.includes(o.key)
              const solo = EXCLUSIVE_SENSITIVITY.includes(o.key)
              return (
                <li key={o.key}>
                  <button
                    type="button"
                    role={solo ? 'radio' : 'checkbox'}
                    aria-checked={on}
                    onClick={() => {
                      onChange(toggleSensitivity(value, o.key))
                      if (solo && !expanded) setOpen(false)
                    }}
                    className={`mb-2 flex min-h-14 w-full items-center gap-3 rounded-inner px-4 text-left text-title font-bold text-ink ${on ? 'bg-primary-soft' : 'bg-bg'} ${o.key === 'heat' ? 'mt-4' : ''}`}
                  >
                    {o.icon(22)}
                    <span className="flex-1">{o.label}</span>
                    <span className={`grid size-7 shrink-0 place-items-center border-2 ${solo ? 'rounded-full' : 'rounded-md'} ${on ? 'border-primary bg-primary text-surface' : 'border-line bg-surface'}`} aria-hidden="true">
                      {on && <Check size={18} strokeWidth={3.2} />}
                    </span>
                  </button>
                </li>
              )
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

interface Place {
  id: number
  name: string
  admin1?: string
  country?: string
  country_code?: string
  latitude: number
  longitude: number
}

/** Cerca de ciutat (Open-Meteo, sense clau) o ubicació del mòbil arrodonida a 2 decimals (~1 km). */
export function CityPicker({ value, onPick }: { value: Prefs['location']; onPick: (l: Prefs['location']) => void }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [locating, setLocating] = useState(false)
  const [geoError, setGeoError] = useState(false)

  useEffect(() => {
    const name = q.trim()
    if (name.length < 2) return
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name, count: '5', language: 'ca' })}`
        const j = await (await fetch(url, { signal: ctrl.signal })).json()
        // Primer els llocs d'aquí: «Girona» abans que «Girón».
        const list: Place[] = j.results ?? []
        setResults([...list.filter((r) => r.country_code === 'ES'), ...list.filter((r) => r.country_code !== 'ES')])
      } catch {
        /* sense connexió: es queda la llista anterior */
      }
    }, 280)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [q])

  const shown = q.trim().length < 2 ? [] : results
  const pick = (l: Prefs['location']) => {
    if (l.name !== MY_AREA) setPrefs({ locationAuto: false })
    onPick(l)
    setQ('')
    setResults([])
  }
  // La ubicació del mòbil queda activada (es pot apagar a Ajustos, Privacitat); triar una ciutat l'apaga.
  const locate = async () => {
    setLocating(true)
    setGeoError(false)
    const ok = await setAutoLocation(true)
    setLocating(false)
    if (ok) pick(getPrefs().location)
    else setGeoError(true)
  }

  return (
    <div className="space-y-2">
      <div className="flex min-h-14 items-center gap-3 rounded-card bg-primary-soft px-4">
        <MapPin size={22} strokeWidth={2.4} className="shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-body font-bold">{value.name}</span>
        <Check size={22} strokeWidth={2.6} className="shrink-0 text-primary" aria-label="Triada" />
      </div>
      <label className="flex min-h-14 items-center gap-3 rounded-card bg-surface px-4 shadow-soft focus-within:ring-2 focus-within:ring-primary">
        <Search size={22} strokeWidth={2.2} className="shrink-0 text-muted" aria-hidden="true" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cerca la ciutat"
          aria-label="Cerca la ciutat"
          className="min-w-0 flex-1 bg-transparent text-body font-semibold text-ink outline-none placeholder:text-muted"
        />
      </label>
      <AnimatePresence initial={false}>
        {shown.length > 0 && (
          <motion.ul initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="overflow-hidden rounded-card bg-surface shadow-soft">
            {shown.map((r) => (
              <li key={r.id} className="border-b border-line last:border-0">
                <button onClick={() => pick({ lat: Math.round(r.latitude * 100) / 100, lon: Math.round(r.longitude * 100) / 100, name: r.name })} className="flex min-h-14 w-full items-center gap-3 px-4 text-left">
                  <MapPin size={22} strokeWidth={2.2} className="shrink-0 text-muted" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{r.name}</span>
                    <span className="block truncate text-caption text-muted">{[r.admin1, r.country].filter(Boolean).join(', ')}</span>
                  </span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
      <button onClick={locate} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full text-caption font-bold text-primary">
        {locating ? <LoaderCircle size={22} strokeWidth={2.4} className="animate-spin" aria-hidden="true" /> : <LocateFixed size={22} strokeWidth={2.4} aria-hidden="true" />}
        Fes servir la meva ubicació
      </button>
      {geoError && <p className="text-center text-caption text-muted">No s’ha pogut saber on ets. Cerca la ciutat.</p>}
    </div>
  )
}

export const WATCHES: { key: WearableKind; label: string; icon: LucideIcon }[] = [
  { key: 'apple', label: 'Apple Health', icon: Apple },
  { key: 'health-connect', label: 'Health Connect', icon: Activity },
  { key: 'garmin', label: 'Garmin', icon: Watch },
  { key: 'fitbit', label: 'Fitbit', icon: Footprints },
]

/** Connexió simulada per a la demo: dona permís, desa la marca i omple 30 dies de pols, son i passos. */
export async function connectWatch(kind: WearableKind | null) {
  if (!kind) {
    setPrefs({ wearable: null })
    if (getConsentWearable()) await setConsent('wearable', false)
    return
  }
  setPrefs({ wearable: kind })
  if (!getConsentWearable()) await setConsent('wearable', true)
  await new SimulatedWearable().connect()
}
const getConsentWearable = () => getPrefs().consents.wearable

export function WatchPicker() {
  const { wearable } = usePrefs()
  const [busy, setBusy] = useState<WearableKind | null>(null)
  return (
    <div role="radiogroup" aria-label="Rellotge" className="grid grid-cols-2 gap-2">
      {WATCHES.map((w) => {
        const on = wearable === w.key
        const loading = busy === w.key
        return (
          <motion.button
            key={w.key}
            role="radio"
            aria-checked={on}
            whileTap={TAP}
            onClick={async () => {
              if (on) return connectWatch(null)
              setBusy(w.key)
              await Promise.all([connectWatch(w.key), new Promise((r) => setTimeout(r, 700))])
              setBusy(null)
            }}
            className={`${tile} min-h-20 flex-row justify-start px-4 text-left text-caption leading-tight ${on ? tileOn : tileOff}`}
          >
            <span className={`grid size-12 shrink-0 place-items-center rounded-full ${on ? 'bg-primary text-white' : 'bg-bg text-primary'}`}>
              {loading ? <LoaderCircle size={22} strokeWidth={2.4} className="animate-spin" aria-hidden="true" /> : on ? <Check size={22} strokeWidth={3} aria-hidden="true" /> : <w.icon size={22} strokeWidth={2.2} aria-hidden="true" />}
            </span>
            {w.label}
          </motion.button>
        )
      })}
    </div>
  )
}

const AVATAR: Record<string, string> = { marta: 'bg-warn-soft text-warn', jordi: 'bg-night text-weather', nuria: 'bg-primary-soft text-primary', laia: 'bg-ink text-surface' }

/** Els perfils demo com a targetes grans. En tocar-ne un, es generen tres anys de dades. */
export function DemoPicker({ onLoaded }: { onLoaded?: () => void }) {
  const { demo } = usePrefs()
  const [busy, setBusy] = useState<string | null>(null)
  return (
    <div className="space-y-3">
      {PROFILES.map((p, i) => {
        const sens = SENSITIVITY.find((s) => p.sensitivity.includes(s.key) && !EXCLUSIVE_SENSITIVITY.includes(s.key))
        const loading = busy === p.id
        return (
          <motion.button
            key={p.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 + i * 0.07 }}
            whileTap={TAP}
            disabled={!!busy}
            onClick={async () => {
              setBusy(p.id)
              await Promise.all([loadDemo(p.id).catch(() => {}), new Promise((r) => setTimeout(r, 900))])
              setBusy(null)
              onLoaded?.()
            }}
            className={`relative flex min-h-24 w-full items-center gap-4 overflow-hidden rounded-card bg-surface p-4 text-left shadow-soft ${demo === p.id ? 'ring-2 ring-primary' : ''} ${busy && !loading ? 'opacity-50' : ''}`}
          >
            <span className={`grid size-14 shrink-0 place-items-center rounded-full text-headline font-bold ${AVATAR[p.id]}`} aria-hidden="true">
              {p.name[0]}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className="text-title font-bold text-ink">{p.name}</span>
                <span className="num text-caption text-muted">{p.age}</span>
              </span>
              <span className="block truncate text-caption font-semibold text-ink">{p.type}</span>
              <span className="mt-1 flex flex-wrap items-center gap-1.5 text-caption font-bold text-muted">
                {sens && <span className="grid size-7 place-items-center rounded-full bg-bg" title={sens.label}>{sens.icon(17)}</span>}
                <span className="flex items-center gap-1">
                  <MapPin size={16} strokeWidth={2.4} aria-hidden="true" />
                  {p.city.name}
                </span>
              </span>
            </span>
            <AnimatePresence>
              {loading && (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 flex items-center justify-center gap-3 bg-surface/95 font-bold text-primary">
                  <motion.img src="/sun.svg" alt="" className="size-10" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2.4, ease: 'linear' }} />
                  Preparant tres anys de dades
                </motion.span>
              )}
            </AnimatePresence>
            {demo === p.id && !loading && (
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-surface">
                <Check size={22} strokeWidth={3} aria-label="Carregat" />
              </span>
            )}
          </motion.button>
        )
      })}
    </div>
  )
}
