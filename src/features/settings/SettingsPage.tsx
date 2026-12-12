import { useLiveQuery } from 'dexie-react-hooks'
import {
  Accessibility,
  BatteryLow,
  Bell,
  BellOff,
  BellRing,
  CircleCheck,
  CircleX,
  CloudAlert,
  CloudSun,
  Contrast,
  Download,
  FileClock,
  Flame,
  FlaskConical,
  Hand,
  History,
  Info,
  KeyRound,
  MapPin,
  Minus,
  Moon,
  MoonStar,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Snail,
  Stethoscope,
  Sun,
  SunMoon,
  Sunrise,
  ThermometerSun,
  Trash2,
  Type,
  UserRound,
  UsersRound,
  Watch,
  type LucideIcon,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import { useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { HeaderCenter } from '../../app/HeaderSlot'
import { hasPin, removePin, setPin, forgetKeys } from '../../core/crypto/keys'
import { clearAll, db, type ConsentPurpose } from '../../core/db'
import { askPermission, EXAMPLES, forgetSent, permission, show, type NotifyKind } from '../../core/notify/notify'
import { resetPrefs, setPrefs, usePrefs, type Prefs, type TextSize } from '../../core/prefs/prefs'
import { setConsent } from '../../core/privacy/consent'
import { useInstall } from '../../core/pwa/useInstall'
import { downloadJson, researchExport } from '../../core/research/export'
import { PinPad } from '../../ui/PinPad'
import { Sheet } from '../../ui/Sheet'
import { Switch } from '../../ui/Switch'
import { CityPicker, ConditionPicker, DemoPicker, SensitivityPicker, WatchPicker } from '../welcome/pickers'

const card = 'rounded-[24px] bg-surface p-4 shadow-soft'

type Tab = 'accessibilitat' | 'perfil' | 'dades' | 'avisos' | 'app'
const TABS: { key: Tab; label: string; icon: LucideIcon }[] = [
  { key: 'accessibilitat', label: 'Accessibilitat', icon: Accessibility },
  { key: 'perfil', label: 'Perfil', icon: UserRound },
  { key: 'dades', label: 'Dades', icon: ShieldCheck },
  { key: 'avisos', label: 'Avisos', icon: Bell },
  { key: 'app', label: 'App', icon: Smartphone },
]

/** Icona rodona + títol (+ detail) a l'esquerra i el control a la dreta. */
function Row({ icon: Icon, title, sub, children }: { icon: LucideIcon; title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-bg text-primary">
        <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold leading-tight">{title}</span>
        {sub && <span className="block text-[14px] leading-snug text-muted">{sub}</span>}
      </span>
      {children}
    </div>
  )
}

function Title({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <h2 className="mb-3 flex items-center gap-2 text-[18px]">
      <Icon size={20} strokeWidth={2.4} aria-hidden="true" />
      {children}
    </h2>
  )
}

/** Control segmentat amb icona i text. */
function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { key: T; label: string; icon: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-1 rounded-3xl bg-track p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o) => {
        const on = o.key === value
        return (
          <button key={o.key} role="radio" aria-checked={on} onClick={() => onChange(o.key)} className={`relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-[20px] px-1 text-[14px] font-bold ${on ? 'text-ink' : 'text-muted'}`}>
            {on && <motion.span layoutId={`seg-${label}`} className="absolute inset-0 rounded-[20px] bg-surface shadow-soft" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
            <span className="relative">{o.icon}</span>
            <span className="relative leading-tight">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/* ---------- Accessibilitat ---------- */

const SIZES: { key: TextSize; label: string; px: number }[] = [
  { key: 'S', label: 'Petita', px: 18 },
  { key: 'M', label: 'Mitjana', px: 22 },
  { key: 'L', label: 'Gran', px: 27 },
]

function AccessibilityTab({ prefs }: { prefs: Prefs }) {
  return (
    <>
      <section className={card}>
        <Title icon={Type}>Mida del text</Title>
        <Segmented
          label="Mida del text"
          value={prefs.textSize}
          onChange={(s) => setPrefs({ textSize: s })}
          options={SIZES.map((s) => ({ key: s.key, label: s.label, icon: <span className="block font-bold leading-none" style={{ fontSize: s.px }} aria-hidden="true">Aa</span> }))}
        />
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-bg p-3" aria-hidden="true">
          <span className="num text-[2.25rem] leading-none text-good">72</span>
          <span className="text-[1rem] leading-snug">Avui el millor moment és de 9 a 13 h.</span>
        </div>
        <p className="mt-3 text-[14px] leading-snug text-muted">Lletra Atkinson Hyperlegible, pensada per a persones amb baixa visió.</p>
      </section>

      <section className={card}>
        <Title icon={SunMoon}>Tema</Title>
        <Segmented
          label="Tema"
          value={prefs.theme}
          onChange={(t) => setPrefs({ theme: t })}
          options={[
            { key: 'system', label: 'Automàtic', icon: <SunMoon size={22} strokeWidth={2.2} aria-hidden="true" /> },
            { key: 'light', label: 'Clar', icon: <Sun size={22} strokeWidth={2.2} aria-hidden="true" /> },
            { key: 'dark', label: 'Fosc', icon: <Moon size={22} strokeWidth={2.2} aria-hidden="true" /> },
          ]}
        />
      </section>

      <section className={`${card} space-y-1`}>
        <Row icon={Contrast} title="Contrast alt">
          <Switch label="Contrast alt" on={prefs.contrast === 'high'} onChange={(v) => setPrefs({ contrast: v ? 'high' : 'normal' })} />
        </Row>
        <Row icon={Hand} title="Botons grans" sub="Si et tremola la mà">
          <Switch label="Botons grans" on={prefs.largeTargets} onChange={(v) => setPrefs({ largeTargets: v })} />
        </Row>
        <Row icon={Snail} title="Menys animacions">
          <Switch label="Menys animacions" on={prefs.reduceMotion} onChange={(v) => setPrefs({ reduceMotion: v })} />
        </Row>
      </section>
    </>
  )
}

/* ---------- Perfil ---------- */

function ProfileTab({ prefs }: { prefs: Prefs }) {
  return (
    <>
      <section className={card}>
        <Title icon={ThermometerSun}>Què et va pitjor?</Title>
        <SensitivityPicker value={prefs.sensitivity} onChange={(s) => setPrefs({ sensitivity: s })} />
        <div className="mt-2 border-t border-line pt-4">
          <ConditionPicker value={prefs.condition} onChange={(c) => setPrefs({ condition: c })} />
        </div>
      </section>
      <section className={card}>
        <Title icon={MapPin}>On vius</Title>
        <CityPicker value={prefs.location} onPick={(l) => setPrefs({ location: l })} />
      </section>
      <section className={card}>
        <Title icon={Watch}>Rellotge</Title>
        <WatchPicker />
        <p className="mt-3 text-[14px] leading-snug text-muted">Per a la demo, les dades del rellotge són simulades.</p>
      </section>
    </>
  )
}

/* ---------- Dades ---------- */

const CONSENTS: { key: ConsentPurpose; label: string; sub: string; icon: LucideIcon }[] = [
  { key: 'weather', label: 'Meteo', sub: 'Només la ciutat, a Open-Meteo', icon: CloudSun },
  { key: 'wearable', label: 'Rellotge', sub: 'Pols, son i passos', icon: Watch },
  { key: 'friends', label: 'Amics i família', sub: 'Enllaços del teu estat', icon: UsersRound },
  { key: 'doctor', label: 'Metge', sub: "L'informe complet", icon: Stethoscope },
  { key: 'research', label: 'Recerca', sub: 'Dades anònimes per a estudis', icon: FlaskConical },
]
const consentLabel = (k: ConsentPurpose) => CONSENTS.find((c) => c.key === k)?.label ?? k
const when = (iso: string) => new Date(iso).toLocaleString('ca', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function PinSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [first, setFirst] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const close = () => {
    setFirst(null)
    setError(false)
    onClose()
  }
  return (
    <Sheet open={open} title={first ? 'Repeteix el PIN' : 'Tria un PIN'} onClose={close}>
      <div className="mx-auto max-w-xs pb-2">
        <PinPad
          key={first ?? 'new'}
          error={error}
          onTyping={() => setError(false)}
          onComplete={async (pin) => {
            if (!first) return setFirst(pin)
            if (pin !== first) {
              setError(true)
              setFirst(null)
              return
            }
            await setPin(pin)
            close()
          }}
        />
      </div>
    </Sheet>
  )
}

function DataTab({ prefs }: { prefs: Prefs }) {
  const [pinOn, setPinOn] = useState(hasPin)
  const [pinSheet, setPinSheet] = useState(false)
  const [wipe, setWipe] = useState(false)
  const [showLog, setShowLog] = useState(false)
  const log = useLiveQuery(() => db.consentLog.orderBy('at').reverse().limit(20).toArray()) ?? []
  return (
    <>
      <section className="flex items-center gap-3 rounded-[24px] bg-primary-soft p-4">
        <ShieldCheck size={30} strokeWidth={2.2} className="shrink-0 text-primary" aria-hidden="true" />
        <span>
          <span className="block font-bold">Al teu mòbil, xifrat</span>
          <span className="block text-[14px] leading-snug text-muted">Només surt el que tu actives aquí.</span>
        </span>
      </section>

      <section className={card}>
        <Row icon={KeyRound} title="Bloqueig amb PIN" sub={pinOn ? 'Es demana en obrir l’app' : 'Sense PIN, s’obre sola'}>
          <Switch
            label="Bloqueig amb PIN"
            on={pinOn}
            onChange={(v) => {
              if (v) setPinSheet(true)
              else {
                removePin()
                setPinOn(false)
              }
            }}
          />
        </Row>
      </section>
      <PinSheet
        open={pinSheet}
        onClose={() => {
          setPinSheet(false)
          setPinOn(hasPin())
        }}
      />

      <section className={`${card} space-y-1`}>
        <Title icon={CircleCheck}>Permisos</Title>
        {CONSENTS.map((c) => (
          <Row key={c.key} icon={c.icon} title={c.label} sub={c.sub}>
            <Switch label={c.label} on={prefs.consents[c.key]} onChange={(v) => setConsent(c.key, v)} />
          </Row>
        ))}
        <button onClick={() => setShowLog((s) => !s)} aria-expanded={showLog} className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-bg text-[15px] font-bold text-ink">
          <History size={18} strokeWidth={2.4} aria-hidden="true" />
          Historial
          <span className="num text-muted">{log.length}</span>
        </button>
        <AnimatePresence initial={false}>
          {showLog && (
            <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              {log.length === 0 && <li className="py-3 text-center text-[14px] text-muted">Encara cap canvi.</li>}
              {log.map((e) => (
                <li key={e.id} className="flex min-h-11 items-center gap-2 border-b border-line text-[15px] last:border-0">
                  {e.granted ? <CircleCheck size={18} strokeWidth={2.4} className="shrink-0 text-good" aria-label="Activat" /> : <CircleX size={18} strokeWidth={2.4} className="shrink-0 text-danger" aria-label="Desactivat" />}
                  <span className="flex-1 font-semibold">{consentLabel(e.purpose)}</span>
                  <span className="num text-[14px] font-semibold text-muted">{when(e.at)}</span>
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </section>

      <section className={card}>
        <Row icon={FlaskConical} title="Exporta per a recerca" sub={prefs.consents.research ? 'Sense nom, sense lloc, sense notes' : 'Activa el permís de Recerca'}>
          <button
            disabled={!prefs.consents.research}
            onClick={async () => downloadJson(await researchExport(), 'clariana-recerca.json')}
            aria-label="Descarrega l'exportació anònima"
            className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-white disabled:bg-track disabled:text-muted"
          >
            <Download size={22} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </Row>
      </section>

      <button onClick={() => setWipe(true)} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-danger-soft text-[17px] font-bold text-danger">
        <Trash2 size={22} strokeWidth={2.4} aria-hidden="true" />
        Esborra-ho tot
      </button>
      <Sheet open={wipe} title="Esborrar-ho tot?" onClose={() => setWipe(false)}>
        <p className="text-[17px]">Registres, despeses, ajuts i ajustos. No es pot desfer.</p>
        <button
          onClick={async () => {
            await clearAll()
            forgetKeys()
            forgetSent()
            resetPrefs()
            location.assign('/')
          }}
          className="mt-5 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-danger text-[17px] font-bold text-white"
        >
          <Trash2 size={22} strokeWidth={2.4} aria-hidden="true" />
          Sí, esborra-ho
        </button>
      </Sheet>
    </>
  )
}

/* ---------- Avisos ---------- */

const NOTIFY: { key: NotifyKind; label: string; icon: LucideIcon }[] = [
  { key: 'morning', label: 'Millor moment del dia', icon: Sunrise },
  { key: 'ahead', label: 'Calor o canvi brusc', icon: CloudAlert },
  { key: 'hardTomorrow', label: 'Demà pot costar', icon: BatteryLow },
  { key: 'evening', label: 'Com ha anat el dia?', icon: MoonStar },
  { key: 'streak', label: 'Ratxa', icon: Flame },
  { key: 'aids', label: 'Terminis dels ajuts', icon: FileClock },
]

/** Com es veurà l'avís al mòbil. */
function Preview({ kind }: { kind: NotifyKind }) {
  const m = EXAMPLES[kind]
  return (
    <div className="mt-3 flex gap-3 rounded-2xl bg-bg p-3" aria-label={`Exemple: ${m.title}. ${m.body}`}>
      <img src="/icon-192.png" alt="" className="size-9 shrink-0 rounded-[10px]" />
      <span className="min-w-0 text-[14px] leading-snug">
        <span className="block font-bold">{m.title}</span>
        <span className="block text-muted">{m.body}</span>
      </span>
    </div>
  )
}

function Hour({ value, onChange, label }: { value: number; onChange: (h: number) => void; label: string }) {
  return (
    <div className="flex min-h-14 items-center gap-1" role="group" aria-label={label}>
      <span className="flex-1 font-bold">{label}</span>
      <button onClick={() => onChange((value + 23) % 24)} aria-label={`${label}: una hora abans`} className="grid size-12 place-items-center rounded-full bg-bg">
        <Minus size={20} strokeWidth={2.6} aria-hidden="true" />
      </button>
      <span className="num w-16 text-center text-[22px]" aria-live="polite">
        {value} h
      </span>
      <button onClick={() => onChange((value + 1) % 24)} aria-label={`${label}: una hora després`} className="grid size-12 place-items-center rounded-full bg-bg">
        <Plus size={20} strokeWidth={2.6} aria-hidden="true" />
      </button>
    </div>
  )
}

function NotifyTab({ prefs }: { prefs: Prefs }) {
  const [perm, setPerm] = useState(permission)
  const [picked, setPicked] = useState<NotifyKind>('morning')
  const [tested, setTested] = useState(false)
  const n = prefs.notify
  const setN = (patch: Partial<Prefs['notify']>) => setPrefs((p) => ({ notify: { ...p.notify, ...patch } }))
  const test = async () => {
    const p = await askPermission()
    setPerm(p)
    if (p === 'granted' && (await show(picked, EXAMPLES[picked]))) {
      setTested(true)
      setTimeout(() => setTested(false), 2000)
    }
  }
  const blocked = perm === 'denied' || perm === 'unsupported'
  return (
    <>
      {perm !== 'granted' && (
        <section className={card}>
          {blocked ? (
            <div className="flex items-center gap-3">
              <BellOff size={28} strokeWidth={2.2} className="shrink-0 text-muted" aria-hidden="true" />
              <span className="text-[15px] leading-snug">{perm === 'denied' ? 'Avisos bloquejats. Activa’ls als permisos del navegador.' : 'Aquest navegador no pot mostrar avisos.'}</span>
            </div>
          ) : (
            <button onClick={async () => setPerm(await askPermission())} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-[17px] font-bold text-white">
              <BellRing size={22} strokeWidth={2.4} aria-hidden="true" />
              Activa els avisos
            </button>
          )}
        </section>
      )}

      <section className={card}>
        {NOTIFY.map((t) => {
          const on = picked === t.key
          return (
            <div key={t.key} className={`-mx-2 flex items-center gap-1 rounded-2xl px-2 transition-colors ${on ? 'bg-bg' : ''}`}>
              <button onClick={() => setPicked(t.key)} aria-pressed={on} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left">
                <span className={`grid size-11 shrink-0 place-items-center rounded-full ${on ? 'bg-primary text-white' : 'bg-bg text-primary'}`}>
                  <t.icon size={22} strokeWidth={2.2} aria-hidden="true" />
                </span>
                <span className="font-bold leading-tight">{t.label}</span>
              </button>
              <Switch label={t.label} on={n[t.key]} onChange={(v) => setN({ [t.key]: v })} />
            </div>
          )
        })}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={picked} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            <Preview kind={picked} />
          </motion.div>
        </AnimatePresence>
        {!blocked && (
          <button onClick={test} className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold text-primary">
            {tested ? <CircleCheck size={20} strokeWidth={2.4} aria-hidden="true" /> : <Play size={20} strokeWidth={2.4} aria-hidden="true" />}
            {tested ? 'Enviada' : 'Prova-la'}
          </button>
        )}
      </section>

      <section className={card}>
        <Title icon={Moon}>Silenci</Title>
        <Hour label="Des de" value={n.quiet[0]} onChange={(h) => setN({ quiet: [h, n.quiet[1]] })} />
        <Hour label="Fins a" value={n.quiet[1]} onChange={(h) => setN({ quiet: [n.quiet[0], h] })} />
      </section>

      <p className="flex items-start gap-2 px-2 text-[14px] leading-snug text-muted">
        <Info size={18} strokeWidth={2.4} className="mt-0.5 shrink-0" aria-hidden="true" />
        De moment, els avisos arriben quan l’app és oberta o en segon pla.
      </p>
    </>
  )
}

/* ---------- App ---------- */

function AppTab() {
  const install = useInstall()
  const navigate = useNavigate()
  return (
    <>
      <section className={card}>
        {install.installed ? (
          <Row icon={CircleCheck} title="App instal·lada" />
        ) : (
          <Row icon={Download} title="Instal·la l'app" sub={install.canPrompt ? 'Com una app més, i sense connexió' : install.isIos ? 'Safari: Comparteix → Afegeix a la pantalla d’inici' : 'Menú de Chrome → Instal·la l’aplicació'}>
            {install.canPrompt && (
              <button onClick={install.install} className="min-h-12 shrink-0 rounded-full bg-primary px-5 font-bold text-white">
                Instal·la
              </button>
            )}
          </Row>
        )}
      </section>

      <section>
        <h2 className="mb-3 flex items-center gap-2 px-1 text-[18px]">
          <UsersRound size={20} strokeWidth={2.4} aria-hidden="true" />
          Perfils demo
        </h2>
        <DemoPicker onLoaded={() => navigate('/')} />
      </section>

      <section className={`${card} flex items-center gap-4`}>
        <div className="shrink-0 rounded-2xl bg-white p-2">
          <QRCodeSVG value={location.origin} size={112} />
        </div>
        <span className="min-w-0">
          <span className="flex items-center gap-2 font-bold">
            <QrCode size={20} strokeWidth={2.4} aria-hidden="true" />
            Obre-la al mòbil
          </span>
          <span className="mt-1 block break-all text-[14px] text-muted">{location.host}</span>
        </span>
      </section>

      <button
        onClick={() => {
          setPrefs({ onboarded: false })
          location.assign('/')
        }}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold text-muted"
      >
        <RotateCcw size={18} strokeWidth={2.4} aria-hidden="true" />
        Torna a veure la benvinguda
      </button>
    </>
  )
}

export function SettingsPage() {
  const prefs = usePrefs()
  const [params, setParams] = useSearchParams()
  const tab = (TABS.find((t) => t.key === params.get('tab'))?.key ?? 'accessibilitat') as Tab
  const current = TABS.find((t) => t.key === tab)!
  return (
    <div className="space-y-4 pt-1">
      <HeaderCenter>
        <h1 className="text-[22px]">Ajustos</h1>
      </HeaderCenter>
      <div role="tablist" aria-label="Seccions" className="grid grid-cols-5 gap-1 rounded-3xl bg-track p-1">
        {TABS.map((t) => {
          const on = t.key === tab
          return (
            <button key={t.key} role="tab" aria-selected={on} aria-label={t.label} title={t.label} onClick={() => setParams({ tab: t.key }, { replace: true })} className={`relative grid min-h-14 place-items-center rounded-[20px] ${on ? 'text-primary' : 'text-muted'}`}>
              {on && <motion.span layoutId="settings-tab" className="absolute inset-0 rounded-[20px] bg-surface shadow-soft" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
              <t.icon size={26} strokeWidth={2.2} className="relative" aria-hidden="true" />
            </button>
          )
        })}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} role="tabpanel" aria-label={current.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16 }} className="space-y-4">
          <h2 className="px-1 text-[26px]">{current.label}</h2>
          {tab === 'accessibilitat' && <AccessibilityTab prefs={prefs} />}
          {tab === 'perfil' && <ProfileTab prefs={prefs} />}
          {tab === 'dades' && <DataTab prefs={prefs} />}
          {tab === 'avisos' && <NotifyTab prefs={prefs} />}
          {tab === 'app' && <AppTab />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
