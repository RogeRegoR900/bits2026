import { useLiveQuery } from 'dexie-react-hooks'
import {
  Eye,
  Bell,
  BellRing,
  CircleCheck,
  CircleHelp,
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
  KeyRound,
  MapPin,
  Minus,
  Moon,
  MoonStar,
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
  Thermometer,
  Trash2,
  Mic,
  Volume2,
  Type,
  UserRound,
  Watch,
  type LucideIcon,
  RefreshCw,
  Check,
  CloudOff,
  LoaderCircle,
  RotateCw,
} from 'lucide-react'
import { Tired } from '../../core/icons'
import { AnimatePresence, motion } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { HeaderCenter } from '../../app/HeaderSlot'
import { forgetKeys, hasPin, removePin, setPin } from '../../core/crypto/keys'
import { clearAll, db, type ConsentPurpose } from '../../core/db'
import { askPermission, EXAMPLES, forgetSent, permission, show, type NotifyKind } from '../../core/notify/notify'
import { resetPrefs, setPrefs, usePrefs, type FontKind, type Prefs, type TextSize } from '../../core/prefs/prefs'
import { setConsent } from '../../core/privacy/consent'
import { canListen, hasVoices, listensLocally } from '../../core/speech/speech'
import { useInstallAction } from '../install/InstallGuide'
import { APP_BUILD, checkForUpdate, forceReload, type UpdateResult } from '../../core/pwa/update'
import { downloadJson, researchExport } from '../../core/research/export'
import { Button, Dropdown, Group, Row, Segmented } from '../../ui/kit'
import { PinPad } from '../../ui/PinPad'
import { Sheet } from '../../ui/Sheet'
import { Switch } from '../../ui/Switch'
import { CityPicker, connectWatch, DemoPicker, NameField, SENSITIVITY, WATCHES } from '../welcome/pickers'
import { GLIDE } from '../../ui/motion'

/*
 * Ajustos (12/12): 4 pestanyes (Perfil, Dades, Accés, App) i, dins de cada una, grups de files iguals (vegeu src/ui/kit.tsx).
 * Cada ajust ocupa una fila de 64 px amb el control sempre al mateix lloc, a la dreta. El que
 * necessita més espai (ciutat, PIN, historial, hores de silenci, QR) s'obre en un full.
 */

type Tab = 'accessibilitat' | 'perfil' | 'dades' | 'app'
const TABS: { key: Tab; label: string; icon: LucideIcon }[] = [
  { key: 'perfil', label: 'Perfil', icon: UserRound },
  { key: 'dades', label: 'Dades', icon: ShieldCheck },
  { key: 'accessibilitat', label: 'Accés', icon: Eye },
  { key: 'app', label: 'App', icon: Smartphone },
]

/* ---------- Accessibilitat ---------- */

const SIZES: { key: TextSize; label: string; px: number }[] = [
  { key: 'S', label: 'Petita', px: 16 },
  { key: 'M', label: 'Mitjana', px: 20 },
  { key: 'L', label: 'Gran', px: 25 },
]

const FONTS: { key: FontKind; label: string; family: string }[] = [
  { key: 'system', label: 'Sistema', family: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  { key: 'atkinson', label: 'Atkinson', family: "'Atkinson Hyperlegible Next'" },
  { key: 'lexend', label: 'Lexend', family: "'Lexend'" },
  { key: 'dyslexic', label: 'OpenDyslexic', family: "'OpenDyslexic'" },
]

const THEMES: { key: Prefs['theme']; label: string; icon: LucideIcon }[] = [
  { key: 'system', label: 'Sistema', icon: SunMoon },
  { key: 'light', label: 'Clar', icon: Sun },
  { key: 'dark', label: 'Fosc', icon: Moon },
]

function AccessibilityTab({ prefs }: { prefs: Prefs }) {
  return (
    <>
      <Group title="Text">
        <div className="py-4">
          <Segmented
            label="Mida del text"
            value={prefs.textSize}
            onChange={(s) => setPrefs({ textSize: s })}
            options={SIZES.map((s) => ({ key: s.key, label: s.label, icon: <span className="block font-bold leading-none" style={{ fontSize: s.px }} aria-hidden="true">Aa</span> }))}
          />
        </div>
        <Dropdown icon={Type} title="Lletra" value={prefs.font} onChange={(f) => setPrefs({ font: f })} options={FONTS.map((f) => ({ key: f.key, label: f.label, style: { fontFamily: f.family } }))} />
      </Group>
      <Group title="Aspecte" footer="Sistema: el mateix que el teu mòbil.">
        <div className="py-4">
          <Segmented
            label="Aspecte"
            value={prefs.theme}
            onChange={(theme) => setPrefs({ theme, themeSet: true })}
            options={THEMES.map(({ key, label, icon: Icon }) => ({ key, label, icon: <Icon size={24} strokeWidth={2.2} aria-hidden="true" /> }))}
          />
        </div>
      </Group>
      <Group title="Veure i tocar">
        <Row icon={Contrast} title="Contrast alt" sub="Text i vores més marcats" trailing={<Switch label="Contrast alt" on={prefs.contrast === 'high'} onChange={(v) => setPrefs({ contrast: v ? 'high' : 'normal' })} />} />
        <Row icon={Hand} title="Botons grans" sub="Si et tremola la mà" trailing={<Switch label="Botons grans" on={prefs.largeTargets} onChange={(v) => setPrefs({ largeTargets: v })} />} />
        <Row icon={Snail} title="Menys animacions" sub="Res es mou sol" trailing={<Switch label="Menys animacions" on={prefs.reduceMotion} onChange={(v) => setPrefs({ reduceMotion: v })} />} />
      </Group>
      <VoiceGroup prefs={prefs} />
    </>
  )
}

/** Veu: llegir la pantalla i respondre el «Com estàs?» parlant. Només surt el que el navegador sap fer. */
function VoiceGroup({ prefs }: { prefs: Prefs }) {
  const [local, setLocal] = useState<boolean | null>(null)
  const [voice, setVoice] = useState(false)
  useEffect(() => {
    if (canListen) listensLocally().then(setLocal)
    hasVoices().then(setVoice)
  }, [])
  if (!voice && !canListen) return null
  const footer = !canListen
    ? null
    : local
      ? 'El que dius s’entén dins del mòbil.'
      : 'Per entendre el que dius, el navegador envia l’àudio al seu servei de veu (Google, a Chrome). Només mentre el micro és obert.'
  return (
    <Group title="Veu" footer={footer}>
      {voice && <Row icon={Volume2} title="Llegeix en veu alta" sub="Amb la veu del teu mòbil" trailing={<Switch label="Llegeix en veu alta" on={prefs.readAloud} onChange={(v) => setPrefs({ readAloud: v })} />} />}
      {canListen && <Row icon={Mic} title="Respon amb la veu" sub="Al «Com estàs?», digues els números" trailing={<Switch label="Respon amb la veu" on={prefs.voiceInput} onChange={(v) => setPrefs({ voiceInput: v })} />} />}
    </Group>
  )
}

/* ---------- Perfil ---------- */

function ProfileTab({ prefs }: { prefs: Prefs }) {
  return (
    <>
      <Group title="El teu nom" footer="El veu qui rep un enllaç teu.">
        <div className="py-4">
          <NameField flat value={prefs.name} />
        </div>
      </Group>
      <Group title="Malaltia">
        <div className="py-4">
          <Segmented
            label="Malaltia"
            value={prefs.condition}
            onChange={(c) => setPrefs({ condition: c })}
            options={[
              { key: 'EM', label: 'Esclerosi múltiple' },
              { key: 'ELA', label: 'ELA' },
            ]}
          />
        </div>
        <Dropdown
          icon={Thermometer}
          title="Què et va pitjor?"
          value={prefs.sensitivity}
          onChange={(s) => setPrefs({ sensitivity: s })}
          options={[
            ...SENSITIVITY.map((s) => ({ key: s.key, label: s.label, icon: s.icon(22) })),
            { key: 'unknown' as const, label: 'No ho sé', icon: <CircleHelp size={22} strokeWidth={2.2} className="text-muted" aria-hidden="true" /> },
          ]}
        />
      </Group>
      <NotifyGroup prefs={prefs} />
    </>
  )
}

/** On vius i el rellotge: connexions de l'aparell, a App. */
function ContextGroup({ prefs }: { prefs: Prefs }) {
  const [city, setCity] = useState(false)
  const [watch, setWatch] = useState(false)
  const watchName = WATCHES.find((w) => w.key === prefs.wearable)?.label
  return (
    <>
      <Group title="Connexions">
        <Row icon={MapPin} title={prefs.location.name} sub="La meteo és d’aquí" onClick={() => setCity(true)} />
        <Row icon={Watch} title={watchName ?? 'Sense rellotge'} sub={watchName ? 'Pols, son i passos (simulats)' : 'Connecta’n un'} onClick={() => setWatch(true)} />
      </Group>

      <Sheet open={city} title="On vius" onClose={() => setCity(false)}>
        <CityPicker
          value={prefs.location}
          onPick={(l) => {
            setPrefs({ location: l })
            setCity(false)
          }}
        />
      </Sheet>
      <Sheet open={watch} title="Rellotge" onClose={() => setWatch(false)}>
        <div className="divide-y divide-line">
          {WATCHES.map((w) => (
            <Row key={w.key} icon={w.icon} title={w.label} trailing={<Switch label={w.label} on={prefs.wearable === w.key} onChange={(v) => connectWatch(v ? w.key : null)} />} />
          ))}
        </div>
        <p className="mt-3 text-caption text-muted">Per a la demo, les dades del rellotge són simulades.</p>
      </Sheet>
    </>
  )
}

/* ---------- Dades ---------- */

const CONSENTS: { key: ConsentPurpose; label: string; sub: string; icon: LucideIcon }[] = [
  { key: 'weather', label: 'Meteo', sub: 'Només la ciutat, a Open-Meteo', icon: CloudSun },
  { key: 'wearable', label: 'Rellotge', sub: 'Pols, son i passos', icon: Watch },
  { key: 'doctor', label: 'Metge', sub: "L’informe complet", icon: Stethoscope },
  { key: 'research', label: 'Recerca', sub: 'Dades anònimes per a estudis', icon: FlaskConical },
]
// «Amics i família» ja no és un interruptor (compartir ja és el permís), però pot sortir a l'historial antic.
const consentLabel = (k: ConsentPurpose) => CONSENTS.find((c) => c.key === k)?.label ?? (k === 'friends' ? 'Amics i família' : k)
const when = (iso: string) => new Date(iso).toLocaleString('ca', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

const NOTIFY: { key: NotifyKind; label: string; icon: LucideIcon }[] = [
  { key: 'morning', label: 'Millor moment del dia', icon: Sunrise },
  { key: 'ahead', label: 'Calor o canvi brusc', icon: CloudAlert },
  { key: 'hardTomorrow', label: 'Dia difícil demà', icon: Tired },
  { key: 'evening', label: 'Com ha anat el dia?', icon: MoonStar },
  { key: 'streak', label: 'Ratxa', icon: Flame },
  { key: 'aids', label: 'Terminis dels ajuts', icon: FileClock },
]

/** Quins avisos vols i quan no: va amb el perfil. El permís del mòbil és a App. */
function NotifyGroup({ prefs }: { prefs: Prefs }) {
  const [quiet, setQuiet] = useState(false)
  const n = prefs.notify
  const setN = (patch: Partial<Prefs['notify']>) => setPrefs((p) => ({ notify: { ...p.notify, ...patch } }))
  return (
    <>
      <Group title="Avisos">
        {NOTIFY.map((t) => (
          <Row key={t.key} icon={t.icon} title={t.label} sub={EXAMPLES[t.key].body} trailing={<Switch label={t.label} on={n[t.key]} onChange={(v) => setN({ [t.key]: v })} />} />
        ))}
        <Row icon={Moon} title="Silenci" sub={`De ${n.quiet[0]} h a ${n.quiet[1]} h`} onClick={() => setQuiet(true)} />
      </Group>
      <Sheet open={quiet} title="Silenci" onClose={() => setQuiet(false)}>
        <Hour label="Des de" value={n.quiet[0]} onChange={(h) => setN({ quiet: [h, n.quiet[1]] })} />
        <Hour label="Fins a" value={n.quiet[1]} onChange={(h) => setN({ quiet: [n.quiet[0], h] })} />
      </Sheet>
    </>
  )
}

/** Permís de notificacions del mòbil i prova: va a App. */
function NotifyPermissionGroup() {
  const [perm, setPerm] = useState(permission)
  const [tested, setTested] = useState(false)
  const blocked = perm === 'denied' || perm === 'unsupported'
  const test = async () => {
    const p = await askPermission()
    setPerm(p)
    if (p === 'granted' && (await show('morning', EXAMPLES.morning))) {
      setTested(true)
      setTimeout(() => setTested(false), 2500)
    }
  }
  return (
    <Group title="Notificacions" footer="De moment arriben amb l’app oberta o en segon pla. Quines vols, a Perfil.">
      {perm === 'granted' ? (
        <Row icon={BellRing} title="Notificacions activades" sub="El mòbil et pot avisar" />
      ) : (
        <Row
          icon={blocked ? CircleX : BellRing}
          title={blocked ? 'Notificacions bloquejades' : 'Activa les notificacions'}
          sub={blocked ? 'Activa-les als permisos del navegador' : 'El mòbil et pregunta un cop'}
          onClick={blocked ? undefined : async () => setPerm(await askPermission())}
        />
      )}
      {!blocked && <Row icon={tested ? CircleCheck : Bell} title={tested ? 'Enviat' : 'Prova un avís'} sub="Te n’arriba un ara mateix" onClick={test} />}
    </Group>
  )
}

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
          error={error}
          errorText="Els dos PIN no coincideixen. Torna a triar-lo."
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

function Hour({ value, onChange, label }: { value: number; onChange: (h: number) => void; label: string }) {
  return (
    <div className="flex min-h-16 items-center gap-2" role="group" aria-label={label}>
      <span className="flex-1 text-body font-bold">{label}</span>
      <button onClick={() => onChange((value + 23) % 24)} aria-label={`${label}: una hora abans`} className="grid size-12 place-items-center rounded-full bg-bg">
        <Minus size={22} strokeWidth={2.4} aria-hidden="true" />
      </button>
      <span className="num w-20 text-center text-headline" aria-live="polite">
        {value} h
      </span>
      <button onClick={() => onChange((value + 1) % 24)} aria-label={`${label}: una hora després`} className="grid size-12 place-items-center rounded-full bg-bg">
        <Plus size={22} strokeWidth={2.4} aria-hidden="true" />
      </button>
    </div>
  )
}

function DataTab({ prefs }: { prefs: Prefs }) {
  const [pinOn, setPinOn] = useState(hasPin)
  const [sheet, setSheet] = useState<null | 'pin' | 'log' | 'wipe'>(null)
  const log = useLiveQuery(() => db.consentLog.orderBy('at').reverse().limit(30).toArray()) ?? []
  const close = () => setSheet(null)

  return (
    <>
      <Group title="Privadesa" footer="Tot es guarda xifrat al teu mòbil. Només surt el que actives aquí.">
        <Row
          icon={KeyRound}
          title="Bloqueig amb PIN"
          sub={pinOn ? 'Es demana en obrir l’app' : 'Sense PIN, les dades només es protegeixen de còpies. Activa-lo per a més protecció'}
          trailing={
            <Switch
              label="Bloqueig amb PIN"
              on={pinOn}
              onChange={(v) => {
                if (v) setSheet('pin')
                else {
                  removePin()
                  setPinOn(false)
                }
              }}
            />
          }
        />
        {CONSENTS.map((c) => (
          <Row key={c.key} icon={c.icon} title={c.label} sub={c.sub} trailing={<Switch label={c.label} on={prefs.consents[c.key]} onChange={(v) => setConsent(c.key, v)} />} />
        ))}
        <Row icon={History} title="Historial de permisos" sub={`${log.length} canvis`} onClick={() => setSheet('log')} />
      </Group>

      <Group title="Les teves dades">
        <Row
          icon={FlaskConical}
          title="Exporta per a recerca"
          sub={prefs.consents.research ? 'Sense nom, lloc ni notes' : 'Activa abans el permís de Recerca'}
          trailing={
            <button
              disabled={!prefs.consents.research}
              onClick={async () => downloadJson(await researchExport(), 'clariana-recerca.json')}
              aria-label="Descarrega l’exportació anònima"
              className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-surface disabled:bg-track disabled:text-muted"
            >
              <Download size={22} strokeWidth={2.4} aria-hidden="true" />
            </button>
          }
        />
        <Row icon={Trash2} tone="danger" title="Esborra-ho tot" sub="Registres, despeses, ajuts i ajustos" onClick={() => setSheet('wipe')} />
      </Group>

      <PinSheet
        open={sheet === 'pin'}
        onClose={() => {
          close()
          setPinOn(hasPin())
        }}
      />
      <Sheet open={sheet === 'log'} title="Historial" onClose={close}>
        {log.length === 0 && <p className="py-3 text-center text-caption text-muted">Encara cap canvi.</p>}
        <ul className="divide-y divide-line">
          {log.map((e) => (
            <li key={e.id} className="flex min-h-12 items-center gap-3">
              {e.granted ? <CircleCheck size={22} strokeWidth={2.4} className="shrink-0 text-good" aria-label="Activat" /> : <CircleX size={22} strokeWidth={2.4} className="shrink-0 text-danger" aria-label="Desactivat" />}
              <span className="flex-1 text-body font-bold">{consentLabel(e.purpose)}</span>
              <span className="num text-caption text-muted">{when(e.at)}</span>
            </li>
          ))}
        </ul>
      </Sheet>
      <Sheet open={sheet === 'wipe'} title="Esborrar-ho tot?" onClose={close}>
        <p className="mb-5 text-body">Registres, despeses, ajuts i ajustos. No es pot desfer.</p>
        <Button
          kind="danger"
          icon={Trash2}
          onClick={async () => {
            await clearAll()
            forgetKeys()
            forgetSent()
            resetPrefs()
            location.assign('/')
          }}
        >
          Sí, esborra-ho
        </Button>
      </Sheet>
    </>
  )
}

/* ---------- App ---------- */

function AppTab({ prefs }: { prefs: Prefs }) {
  const install = useInstallAction()
  const navigate = useNavigate()
  const [qr, setQr] = useState(false)
  const [update, setUpdate] = useState(false)
  return (
    <>
      <Group title="Aquest mòbil">
        {install.installed ? (
          <Row icon={CircleCheck} title="App instal·lada" sub="La trobaràs a la pantalla d’inici" />
        ) : (
          <Row icon={Download} title="Instal·la l’app" sub="Com una app més, i sense connexió" onClick={install.start} />
        )}
        <Row icon={RefreshCw} title="Actualitza" sub={`Versió ${APP_BUILD}`} onClick={() => setUpdate(true)} />
        <Row icon={QrCode} title="Obre-la en un altre mòbil" sub={location.host} onClick={() => setQr(true)} />
        <Row
          icon={RotateCcw}
          title="Torna a la benvinguda"
          sub="Les teves dades no es toquen"
          onClick={() => {
            setPrefs({ onboarded: false })
            location.assign('/')
          }}
        />
      </Group>

      <ContextGroup prefs={prefs} />
      <NotifyPermissionGroup />

      <Group title="Perfils demo" footer="Persones inventades, amb un any de dades i la meteo real de la seva ciutat.">
        <div className="py-4">
          <DemoPicker onLoaded={() => navigate('/')} />
        </div>
      </Group>

      {install.guide}
      <UpdateSheet open={update} onClose={() => setUpdate(false)} />

      <Sheet open={qr} title="Escaneja-ho" onClose={() => setQr(false)}>
        <div className="mx-auto w-fit rounded-inner bg-white p-4">
          <QRCodeSVG value={location.origin} size={220} />
        </div>
        <p className="mt-3 text-center text-caption text-muted">{location.host}</p>
      </Sheet>
    </>
  )
}

export function SettingsPage() {
  const prefs = usePrefs()
  const [params, setParams] = useSearchParams()
  const asked = params.get('tab') === 'avisos' ? 'perfil' : params.get('tab')
  const tab = (TABS.find((t) => t.key === asked)?.key ?? 'perfil') as Tab
  return (
    <div className="space-y-5 pt-1">
      <HeaderCenter>
        <h1 className="text-title">Ajustos</h1>
      </HeaderCenter>
      {/* Quatre en línia si hi caben; amb text gran en un mòbil estret, dues files. */}
      <div className="@container">
        <div role="tablist" aria-label="Seccions" className="grid grid-cols-2 gap-1 rounded-card bg-track p-1 @min-[17rem]:grid-cols-4">
          {TABS.map((t) => {
            const on = t.key === tab
            return (
              <button
                key={t.key}
                role="tab"
                aria-selected={on}
                onClick={() => setParams({ tab: t.key }, { replace: true })}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-seg text-caption font-bold ${on ? 'text-primary' : 'text-muted'}`}
              >
                {on && <motion.span layoutId="settings-tab" className="absolute inset-0 rounded-seg bg-surface shadow-soft" transition={GLIDE} />}
                <t.icon size={22} strokeWidth={2.2} className="relative" aria-hidden="true" />
                <span className="relative">{t.label}</span>
              </button>
            )
          })}
        </div>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} role="tabpanel" aria-label={TABS.find((t) => t.key === tab)!.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16 }} className="space-y-6">
          {tab === 'accessibilitat' && <AccessibilityTab prefs={prefs} />}
          {tab === 'perfil' && <ProfileTab prefs={prefs} />}
          {tab === 'dades' && <DataTab prefs={prefs} />}
          {tab === 'app' && <AppTab prefs={prefs} />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

const UPDATE_LABEL: Record<UpdateResult | 'idle' | 'checking', string> = {
  idle: 'Busca actualitzacions',
  checking: 'Buscant…',
  updating: 'Actualitzant…',
  latest: "Ja tens l’última",
  offline: 'Sense connexió',
}

function UpdateSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [state, setState] = useState<UpdateResult | 'idle' | 'checking'>('idle')
  const icon = { idle: RefreshCw, checking: LoaderCircle, updating: LoaderCircle, latest: Check, offline: CloudOff }[state]
  return (
    <Sheet open={open} title="Actualitza" onClose={onClose}>
      <p className="text-caption text-muted">
        Versió <span className="font-bold text-ink">{APP_BUILD}</span>. S’actualitza sola cada cop que l’obres.
      </p>
      <div className="mt-4 space-y-2">
        <Button
          icon={icon}
          disabled={state === 'checking' || state === 'updating'}
          onClick={async () => {
            setState('checking')
            setState(await checkForUpdate().catch(() => 'offline' as const))
          }}
        >
          {UPDATE_LABEL[state]}
        </Button>
        <Button kind="quiet" icon={RotateCw} onClick={forceReload}>
          Torna-la a baixar
        </Button>
        <p className="px-1 text-caption text-muted">Si alguna cosa no canvia. Les teves dades no es toquen.</p>
      </div>
    </Sheet>
  )
}
