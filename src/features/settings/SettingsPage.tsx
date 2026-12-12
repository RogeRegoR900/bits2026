import {
  Eye,
  Bell,
  BellOff,
  LocateFixed,
  CircleCheck,
  CloudAlert,
  CloudSun,
  Contrast,
  Download,
  FileClock,
  Flame,
  FlaskConical,
  Hand,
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
  CloudUpload,
  Sunrise,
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
import { clearAll, type ConsentPurpose } from '../../core/db'
import { askPermission, forgetSent, permission, type NotifyKind } from '../../core/notify/notify'
import { resetPrefs, setPrefs, usePrefs, type FontKind, type Prefs, type TextSize } from '../../core/prefs/prefs'
import { setConsent } from '../../core/privacy/consent'
import { canListen, hasVoices, listensLocally } from '../../core/speech/speech'
import { useInstallAction } from '../install/InstallGuide'
import { APP_BUILD, checkForUpdate, forceReload, type UpdateResult } from '../../core/pwa/update'
import { downloadJson, researchExport } from '../../core/research/export'
import { Button, Dropdown, Group, IconBubble, Row, Segmented, useFitGroup } from '../../ui/kit'
import { PinPad } from '../../ui/PinPad'
import { Sheet } from '../../ui/Sheet'
import { Switch } from '../../ui/Switch'
import { CityPicker, connectWatch, DemoPicker, NameField, SensitivityPicker, WATCHES } from '../welcome/pickers'
import { GLIDE } from '../../ui/motion'
import { MY_AREA, setAutoLocation } from '../../core/sources/location'

/*
 * Ajustos (12/12): 5 pestanyes (Perfil, Pantalla, Avisos, Privacitat, App) i, dins de cada una, grups de files iguals (vegeu src/ui/kit.tsx).
 * Cada ajust ocupa una fila de 64 px amb el control sempre al mateix lloc, a la dreta. El que
 * necessita més espai (ciutat, PIN, historial, hores de silenci, QR) s'obre en un full.
 */

type Tab = 'perfil' | 'pantalla' | 'avisos' | 'privadesa' | 'app'
const TABS: { key: Tab; label: string; icon: LucideIcon }[] = [
  { key: 'perfil', label: 'Perfil', icon: UserRound },
  { key: 'pantalla', label: 'Pantalla', icon: Eye },
  { key: 'avisos', label: 'Avisos', icon: Bell },
  { key: 'privadesa', label: 'Privacitat', icon: ShieldCheck },
  { key: 'app', label: 'App', icon: Smartphone },
]
/** Enllaços antics (?tab=dades, ?tab=accessibilitat) cap a la pestanya d'ara. */
const OLD_TABS: Record<string, Tab> = { dades: 'privadesa', accessibilitat: 'pantalla' }

/* ---------- Pantalla ---------- */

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

/** Com es veu l'app: text i mode fosc a dalt, i a sota l'apartat d'accessibilitat. */
function ScreenTab({ prefs }: { prefs: Prefs }) {
  return (
    <>
      <Group title="Text i color">
        <div className="py-4">
          <Segmented
            label="Mida del text"
            value={prefs.textSize}
            onChange={(s) => setPrefs({ textSize: s })}
            options={SIZES.map((s) => ({ key: s.key, label: s.label, icon: <span className="block font-bold leading-none" style={{ fontSize: s.px }} aria-hidden="true">Aa</span> }))}
          />
        </div>
        <Dropdown icon={Type} title="Lletra" value={prefs.font} onChange={(f) => setPrefs({ font: f, fontSet: true })} options={FONTS.map((f) => ({ key: f.key, label: f.label, style: { fontFamily: f.family } }))} />
        <Row icon={Moon} title="Mode fosc" sub="Fons fosc, menys llum" trailing={<Switch label="Mode fosc" on={prefs.theme === 'dark'} onChange={(v) => setPrefs({ theme: v ? 'dark' : 'light', themeSet: true })} />} />
      </Group>
      <Group title="Accessibilitat">
        <Row icon={Contrast} title="Contrast alt" sub="Text i vores més marcats" trailing={<Switch label="Contrast alt" on={prefs.contrast === 'high'} onChange={(v) => setPrefs({ contrast: v ? 'high' : 'normal' })} />} />
        <Row icon={Hand} title="Botons grans" sub="Si et tremola la mà" trailing={<Switch label="Botons grans" on={prefs.largeTargets} onChange={(v) => setPrefs({ largeTargets: v })} />} />
        <Row icon={Snail} title="Menys animacions" sub="Res es mou sol" trailing={<Switch label="Menys animacions" on={prefs.reduceMotion} onChange={(v) => setPrefs({ reduceMotion: v })} />} />
        <VoiceRows prefs={prefs} />
      </Group>
    </>
  )
}

/** Veu, dins d'Accessibilitat: llegir la pantalla i respondre el «Com estàs?» parlant. Només surt el que el navegador sap fer. */
function VoiceRows({ prefs }: { prefs: Prefs }) {
  const [local, setLocal] = useState<boolean | null>(null)
  const [voice, setVoice] = useState(false)
  const [ask, setAsk] = useState(false)
  const [denied, setDenied] = useState(false)
  useEffect(() => {
    if (canListen) listensLocally().then(setLocal)
    hasVoices().then(setVoice)
  }, [])
  if (!voice && !canListen) return null
  // En activar-la, un full explica el micròfon i demana el permís en aquell moment.
  const allowMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach((t) => t.stop())
      setPrefs({ voiceInput: true })
      setAsk(false)
    } catch {
      setDenied(true)
    }
  }
  return (
    <>
      {voice && <Row icon={Volume2} title="Llegeix en veu alta" sub="Amb la veu del teu mòbil" trailing={<Switch label="Llegeix en veu alta" on={prefs.readAloud} onChange={(v) => setPrefs({ readAloud: v })} />} />}
      {canListen && (
        <Row
          icon={Mic}
          title="Respon amb la veu"
          sub="Al «Com estàs?», digues els números"
          trailing={
            <Switch
              label="Respon amb la veu"
              on={prefs.voiceInput}
              onChange={(v) => {
                if (!v) return setPrefs({ voiceInput: false })
                setDenied(false)
                setAsk(true)
              }}
            />
          }
        />
      )}
      <Sheet open={ask} title="Respondre amb la veu" onClose={() => setAsk(false)}>
        <div className="flex items-start gap-3">
          <IconBubble icon={Mic} />
          <p className="text-body leading-snug">El mòbil et demanarà permís per fer servir el micròfon.</p>
        </div>
        <div className="mt-3 flex items-start gap-3">
          <IconBubble icon={local ? Smartphone : CloudUpload} />
          <p className="text-body leading-snug">
            {local ? 'El que dius s’entén dins del mòbil.' : 'Per entendre’t, el navegador envia l’àudio al seu servei de veu (Google, a Chrome), només mentre el micro és obert.'}
          </p>
        </div>
        {denied && (
          <p role="alert" className="mt-4 text-body font-bold text-danger">
            El mòbil no ha donat permís. Permet el micròfon als permisos del navegador.
          </p>
        )}
        <div className="mt-5">
          <Button icon={Mic} onClick={allowMic}>
            Activa el micròfon
          </Button>
        </div>
      </Sheet>
    </>
  )
}

/* ---------- Perfil ---------- */

function ProfileTab({ prefs }: { prefs: Prefs }) {
  return (
    <>
      <Group title="El teu nom">
        <div className="py-4">
          <NameField flat value={prefs.name} surname={prefs.surname} />
        </div>
      </Group>
      <Group title="El clima">
        <SensitivityPicker expanded value={prefs.sensitivity} onChange={(s) => setPrefs({ sensitivity: s })} />
      </Group>
    </>
  )
}

/** El rellotge: una connexió de l'aparell, a App. */
function WatchGroup({ prefs }: { prefs: Prefs }) {
  const [watch, setWatch] = useState(false)
  const watchName = WATCHES.find((w) => w.key === prefs.wearable)?.label
  return (
    <>
      <Group title="Rellotge">
        <Row icon={Watch} title={watchName ?? 'Sense rellotge'} sub={watchName ? 'Pols, son i passos (simulats)' : 'Connecta’n un'} onClick={() => setWatch(true)} />
      </Group>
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

/* ---------- Privadesa ---------- */

const CONSENTS: { key: ConsentPurpose; label: string; sub: string; icon: LucideIcon }[] = [
  { key: 'weather', label: 'Meteo', sub: 'Només el lloc, a Open-Meteo', icon: CloudSun },
  { key: 'wearable', label: 'Rellotge', sub: 'Pols, son i passos', icon: Watch },
]

const NOTIFY: { key: NotifyKind; label: string; sub: string; icon: LucideIcon }[] = [
  { key: 'morning', label: 'Millor moment del dia', sub: 'Cada matí', icon: Sunrise },
  { key: 'ahead', label: 'Calor o canvi brusc', sub: '2 h abans', icon: CloudAlert },
  { key: 'hardTomorrow', label: 'Dia difícil demà', sub: 'El vespre abans', icon: Tired },
  { key: 'evening', label: 'Com ha anat el dia?', sub: 'Per anotar-lo al vespre', icon: MoonStar },
  { key: 'streak', label: 'Ratxa', sub: 'Abans de perdre-la', icon: Flame },
  { key: 'aids', label: 'Terminis dels ajuts', sub: 'Quan pots reclamar', icon: FileClock },
]

/* ---------- Avisos ---------- */

/** Un sol interruptor per als avisos: en encendre'l, el mòbil demana permís; si dius que no, es queda apagat. */
function NotifyTab({ prefs }: { prefs: Prefs }) {
  const [perm, setPerm] = useState(permission)
  const [quiet, setQuiet] = useState(false)
  const blocked = perm === 'denied' || perm === 'unsupported'
  const n = prefs.notify
  const on = n.enabled && perm === 'granted'
  const setN = (patch: Partial<Prefs['notify']>) => setPrefs((p) => ({ notify: { ...p.notify, ...patch } }))
  const toggle = async (v: boolean) => {
    if (!v) return setN({ enabled: false })
    const p = await askPermission()
    setPerm(p)
    setN({ enabled: p === 'granted' })
    return p === 'granted'
  }
  // Els avisos es veuen sempre. Encendre'n un amb les notificacions apagades les encén: només aquell queda actiu.
  const toggleKind = async (k: NotifyKind, v: boolean) => {
    if (on || !v) return setN({ [k]: v })
    if (!(await toggle(true))) return
    setN(Object.fromEntries(NOTIFY.map((t) => [t.key, t.key === k])) as Partial<Prefs['notify']>)
  }
  return (
    <>
      <Group>
        <Row
          icon={blocked ? BellOff : Bell}
          title="Notificacions"
          sub={perm === 'unsupported' ? 'Aquest navegador no en pot enviar' : blocked ? 'Les has bloquejat: permet-les als permisos del navegador' : on ? 'El mòbil et pot avisar' : 'Apagades'}
          trailing={<Switch label="Notificacions" on={on} disabled={blocked} onChange={toggle} />}
        />
      </Group>
      <Group title="Quins avisos">
        {NOTIFY.map((t) => (
          <Row key={t.key} oneLine icon={t.icon} title={t.label} sub={t.sub} trailing={<Switch label={t.label} on={on && n[t.key]} disabled={blocked} onChange={(v) => toggleKind(t.key, v)} />} />
        ))}
      </Group>
      <Group title="Quan no">
        <Row icon={Moon} title="Silenci" sub={`De ${n.quiet[0]} h a ${n.quiet[1]} h`} onClick={() => setQuiet(true)} />
      </Group>
      <Sheet open={quiet} title="Silenci" onClose={() => setQuiet(false)}>
        <Hour label="Des de" value={n.quiet[0]} onChange={(h) => setN({ quiet: [h, n.quiet[1]] })} />
        <Hour label="Fins a" value={n.quiet[1]} onChange={(h) => setN({ quiet: [n.quiet[0], h] })} />
      </Sheet>
    </>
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

function PrivacyTab({ prefs }: { prefs: Prefs }) {
  const [pinOn, setPinOn] = useState(hasPin)
  const [pin, setPinSheet] = useState(false)
  const [city, setCity] = useState(false)
  const [geo, setGeo] = useState<'idle' | 'busy' | 'denied'>('idle')

  return (
    <>
      <Group title="D’on és la meteo" footer="Una cosa o l’altra: la ubicació del mòbil (arrodonida a uns 1 km) o una ciutat que triïs tu. Només serveix per a la meteo.">
        <div className="py-4">
          <Segmented
            label="D’on és la meteo"
            value={prefs.locationAuto || geo === 'busy' ? 'auto' : 'city'}
            onChange={async (k) => {
              if (k === 'city') {
                await setAutoLocation(false)
                setGeo('idle')
                if (prefs.location.name === MY_AREA) setCity(true)
                return
              }
              setGeo('busy')
              setGeo((await setAutoLocation(true)) ? 'idle' : 'denied')
            }}
            options={[
              { key: 'auto', label: 'Ubicació del mòbil', icon: <LocateFixed size={22} strokeWidth={2.2} aria-hidden="true" /> },
              { key: 'city', label: 'Una ciutat', icon: <MapPin size={22} strokeWidth={2.2} aria-hidden="true" /> },
            ]}
          />
        </div>
        {prefs.locationAuto || geo === 'busy' ? (
          <Row icon={geo === 'busy' ? LoaderCircle : LocateFixed} title={geo === 'busy' ? 'Buscant on ets…' : 'On ets ara'} sub="Es torna a mirar cada cop que obres l’app" />
        ) : (
          <Row
            icon={MapPin}
            title={prefs.location.name === MY_AREA ? 'Tria la ciutat' : prefs.location.name}
            sub={geo === 'denied' ? 'El mòbil no ha donat permís: tria la ciutat' : 'La teva ciutat'}
            onClick={() => setCity(true)}
          />
        )}
      </Group>

      <Group title="Bloqueig">
        <Row
          icon={KeyRound}
          title="Bloqueig amb PIN"
          sub={pinOn ? 'Es demana en obrir l’app' : 'Sense PIN, les dades només es protegeixen de còpies. Activa-lo per a més protecció'}
          trailing={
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
          }
        />
      </Group>
      <Group title="Permisos" footer="Tot es guarda xifrat al teu mòbil. Només surt el que actives aquí.">
        {CONSENTS.map((c) => (
          <Row key={c.key} icon={c.icon} title={c.label} sub={c.sub} trailing={<Switch label={c.label} on={prefs.consents[c.key]} onChange={(v) => setConsent(c.key, v)} />} />
        ))}
      </Group>

      <YourDataGroup prefs={prefs} />

      <Sheet open={city} title="On vius" onClose={() => setCity(false)}>
        <CityPicker
          value={prefs.location}
          onPick={(l) => {
            setPrefs({ location: l })
            setCity(false)
          }}
        />
      </Sheet>
      <PinSheet
        open={pin}
        onClose={() => {
          setPinSheet(false)
          setPinOn(hasPin())
        }}
      />
    </>
  )
}

/** Exportar i esborrar: el que fas amb les teves dades, a Privadesa. */
function YourDataGroup({ prefs }: { prefs: Prefs }) {
  const [wipe, setWipe] = useState(false)
  return (
    <>
      <Group title="Les teves dades">
        <Row icon={FlaskConical} title="Recerca" sub="Dades anònimes per a estudis" trailing={<Switch label="Recerca" on={prefs.consents.research} onChange={(v) => setConsent('research', v)} />} />
        {prefs.consents.research && (
        <Row
          icon={Download}
          title="Exporta per a recerca"
          sub="Sense nom, lloc ni notes"
          trailing={
            <button
              onClick={async () => downloadJson(await researchExport(), 'clariana-recerca.json')}
              aria-label="Descarrega l’exportació anònima"
              className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-surface"
            >
              <Download size={22} strokeWidth={2.4} aria-hidden="true" />
            </button>
          }
        />
        )}
        <Row icon={Trash2} tone="danger" title="Esborra-ho tot" sub="Registres, despeses, ajuts i ajustos" onClick={() => setWipe(true)} />
      </Group>
      <Sheet open={wipe} title="Esborrar-ho tot?" onClose={() => setWipe(false)}>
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
        <Row icon={QrCode} title="Comparteix l’app" sub="Amb un codi QR" onClick={() => setQr(true)} />
        <Row
          icon={RotateCcw}
          title="Torna a reproduir el tutorial"
          sub="Les teves dades no es toquen"
          onClick={() => location.assign('/?tutorial')}
        />
      </Group>

      <WatchGroup prefs={prefs} />

      <Group title="Perfils demo" footer="Persones inventades, amb un any de dades i la meteo real de la seva ciutat.">
        <div className="py-4">
          <DemoPicker onLoaded={() => navigate('/')} />
        </div>
      </Group>

      {install.guide}
      <UpdateSheet open={update} onClose={() => setUpdate(false)} />

      <Sheet open={qr} title="Comparteix l’app" onClose={() => setQr(false)}>
        <div className="mx-auto w-fit rounded-inner bg-white p-4">
          <QRCodeSVG value={location.origin} size={220} />
        </div>
        <p className="mt-4 text-center text-caption text-muted">Escaneja el codi o entra a</p>
        <p className="mt-1 text-center text-headline font-bold text-ink [overflow-wrap:anywhere]">{location.host}</p>
      </Sheet>
    </>
  )
}

export function SettingsPage() {
  const prefs = usePrefs()
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab') ?? ''
  const asked = OLD_TABS[raw] ?? raw
  const tab = (TABS.find((t) => t.key === asked)?.key ?? 'perfil') as Tab
  // Totes amb la mateixa lletra; si el nom triat no hi cap, s'encongeixen igual.
  const tabsRef = useFitGroup<HTMLDivElement>()
  return (
    <div className="space-y-5 pt-1">
      <HeaderCenter>
        <h1 className="text-title">Ajustos</h1>
      </HeaderCenter>
      {/* Cinc iguals en línia, amb la mateixa lletra (s'encongeix si cal). Si no hi caben (text gran), files de tres i la segona centrada, sempre de la mateixa amplada. */}
      <div className="@container">
        <div ref={tabsRef} role="tablist" aria-label="Seccions" className="flex flex-wrap justify-center gap-1 rounded-card bg-track p-1 @min-[19rem]:flex-nowrap">
          {TABS.map((t) => {
            const on = t.key === tab
            return (
              <button
                key={t.key}
                role="tab"
                aria-selected={on}
                onClick={() => setParams({ tab: t.key }, { replace: true })}
                className={`relative flex min-h-16 min-w-0 basis-[calc((100%-0.5rem)/3)] flex-col items-center @min-[19rem]:flex-1 @min-[19rem]:basis-0 justify-center gap-1 rounded-seg text-caption font-bold ${on ? 'text-primary' : 'text-muted'}`}
              >
                {on && <motion.span layoutId="settings-tab" className="absolute inset-0 rounded-seg bg-surface shadow-soft" transition={GLIDE} />}
                <t.icon size={22} strokeWidth={2.2} className="relative" aria-hidden="true" />
                <span data-fit className="relative block w-full whitespace-nowrap px-0.5 text-center">{t.label}</span>
              </button>
            )
          })}
        </div>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} role="tabpanel" aria-label={TABS.find((t) => t.key === tab)!.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16 }} className="space-y-6">
          {tab === 'perfil' && <ProfileTab prefs={prefs} />}
          {tab === 'pantalla' && <ScreenTab prefs={prefs} />}
          {tab === 'avisos' && <NotifyTab prefs={prefs} />}
          {tab === 'privadesa' && <PrivacyTab prefs={prefs} />}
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
