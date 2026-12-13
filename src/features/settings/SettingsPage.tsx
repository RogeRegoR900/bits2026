import {
  ChevronRight,
  CirclePlay,
  Eye,
  Bell,
  BellOff,
  LocateFixed,
  LocateOff,
  CircleCheck,
  CircleHelp,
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
  Cpu,
} from 'lucide-react'
import { Tired } from '../../core/icons'
import { AnimatePresence, motion } from 'motion/react'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { HeaderCenter } from '../../app/HeaderSlot'
import { forgetKeys, hasPin, removePin, setPin } from '../../core/crypto/keys'
import { clearAll } from '../../core/db'
import { askPermission, forgetSent, permission, type NotifyKind } from '../../core/notify/notify'
import { resetPrefs, setPrefs, usePrefs, type FontKind, type Prefs, type TextSize } from '../../core/prefs/prefs'
import { setConsent } from '../../core/privacy/consent'
import { canListen, hasVoices, listensLocally } from '../../core/speech/speech'
import { enableLocalModel, localModelState, type ModelState } from '../../core/speech/smart'
import { useInstallAction } from '../install/InstallGuide'
import { APP_BUILD, checkForUpdate, forceReload, type UpdateResult } from '../../core/pwa/update'
import { downloadJson, researchExport } from '../../core/research/export'
import { Button, Dropdown, Group, IconBubble, Row, Segmented, useFitGroup } from '../../ui/kit'
import { PinPad } from '../../ui/PinPad'
import { Sheet } from '../../ui/Sheet'
import { Switch } from '../../ui/Switch'
import { CityPicker, connectWatch, DemoPicker, NameField, SensitivityPicker, WATCHES } from '../welcome/pickers'
import { MAIN_TOUR, QUESTIONS, startTour, type Step } from '../tutorial/tour'
import { GLIDE, POP } from '../../ui/motion'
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

const FONTS: { key: FontKind; label: string; family: string; hint?: string; size?: string }[] = [
  { key: 'system', label: 'Sistema', family: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", },
  { key: 'atkinson', label: 'Atkinson', family: "'Atkinson Hyperlegible Next'", hint: 'poca visió' },
  { key: 'lexend', label: 'Lexend', family: "'Lexend'", hint: 'antiestrés' },
  // És molt ampla: més petita perquè hi càpiga al costat de la pista.
  { key: 'dyslexic', label: 'OpenDyslexic', family: "'OpenDyslexic'", hint: 'dislèxia', size: '0.8em' },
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
        <Dropdown icon={Type} title="Lletra" value={prefs.font} onChange={(f) => setPrefs({ font: f, fontSet: true })} options={FONTS.map((f) => ({ key: f.key, label: f.label, hint: f.hint, style: { fontFamily: f.family, fontSize: f.size } }))} />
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
  const [model, setModel] = useState<ModelState>('none')
  const [loading, setLoading] = useState<number | null>(null)
  useEffect(() => {
    if (canListen) listensLocally().then(setLocal)
    hasVoices().then(setVoice)
    localModelState().then(setModel)
  }, [])
  // Activar-la pot baixar el model (una vegada); si no surt bé, es queda apagada.
  const toggleAI = async (v: boolean) => {
    if (!v) return setPrefs({ localAI: false })
    setLoading(0)
    const ok = await enableLocalModel(setLoading)
    setLoading(null)
    if (ok) setModel('ready')
    setPrefs({ localAI: ok })
  }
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
      {model !== 'none' && (prefs.readAloud || prefs.voiceInput || prefs.localAI) && (
        <Row
          icon={Cpu}
          title="IA del mòbil"
          sub={loading !== null ? `Baixant… ${Math.round(loading * 100)} %` : 'Entén frases com «molt cansat» i explica la pantalla en poques frases. Res surt del mòbil'}
          trailing={<Switch label="IA del mòbil" on={prefs.localAI || loading !== null} onChange={toggleAI} />}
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

/** Tot es desa sol: això ho diu. Amb `wait`, espera que paris (d'escriure) i s'esvaeix al cap de 2 s. */
function useSaved(wait = 0) {
  const [on, setOn] = useState(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const clear = () => timers.current.forEach(clearTimeout)
  useEffect(() => clear, [])
  const flash = () => {
    clear()
    if (wait) setOn(false)
    timers.current = [setTimeout(() => setOn(true), wait), setTimeout(() => setOn(false), wait + 2000)]
  }
  return [on, flash] as const
}

function Saved({ on }: { on: boolean }) {
  return (
    <span role="status" className="mb-2 px-1">
      <AnimatePresence>
        {on && (
          <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={POP} className="flex items-center gap-1.5 text-body font-bold text-primary">
            <Check size={20} strokeWidth={3} aria-hidden="true" />
            Desat
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

function ProfileTab({ prefs }: { prefs: Prefs }) {
  const [nameSaved, flashName] = useSaved(700)
  const [climateSaved, flashClimate] = useSaved()
  return (
    <>
      <Group title="El teu nom" aside={<Saved on={nameSaved} />}>
        <div className="py-4">
          <NameField flat value={prefs.name} surname={prefs.surname} onSaved={flashName} />
        </div>
      </Group>
      <Group title="El clima" aside={<Saved on={climateSaved} />}>
        <SensitivityPicker
          expanded
          value={prefs.sensitivity}
          onChange={(s) => {
            setPrefs({ sensitivity: s })
            flashClimate()
          }}
        />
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
  const [policy, setPolicy] = useState(false)
  const locate = async () => {
    setGeo('busy')
    setGeo((await setAutoLocation(true)) ? 'idle' : 'denied')
  }

  // Apagar la meteo també deixa de mirar la ubicació del mòbil.
  const setWeather = async (on: boolean) => {
    if (!on) {
      await setAutoLocation(false)
      setGeo('idle')
    }
    await setConsent('weather', on)
  }

  return (
    <>
      <Group title="Ubicació per a la meteo">
        <Row icon={CloudSun} title="Meteo" sub="Només la teva zona, mai el lloc exacte" trailing={<Switch label="Meteo de la teva ciutat" on={prefs.consents.weather} onChange={setWeather} />} />
        {prefs.consents.weather && (
          <>
            <div className="py-4">
              <Segmented
                label="Ubicació per a la meteo"
                value={prefs.locationAuto || geo !== 'idle' ? 'auto' : 'city'}
                onChange={async (k) => {
                  if (k === 'city') {
                    await setAutoLocation(false)
                    setGeo('idle')
                    if (prefs.location.name === MY_AREA) setCity(true)
                    return
                  }
                  locate()
                }}
                options={[
                  { key: 'auto', label: 'Ubicació del mòbil', icon: <LocateFixed size={22} strokeWidth={2.2} aria-hidden="true" /> },
                  { key: 'city', label: 'Una ciutat', icon: <MapPin size={22} strokeWidth={2.2} aria-hidden="true" /> },
                ]}
              />
            </div>
            {geo === 'denied' ? (
              <div role="alert">
                <Row
                  icon={LocateOff}
                  tone="danger"
                  title="Permís denegat"
                  sub="Torna-ho a provar"
                  trailing={
                    <button type="button" onClick={locate} aria-label="Torna a demanar la ubicació" className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-surface">
                      <RotateCw size={22} strokeWidth={2.4} aria-hidden="true" />
                    </button>
                  }
                />
              </div>
            ) : prefs.locationAuto || geo === 'busy' ? (
              <Row icon={geo === 'busy' ? LoaderCircle : LocateFixed} title={geo === 'busy' ? 'Buscant on ets…' : 'On ets ara'} sub="Es torna a mirar cada cop que obres l’app" />
            ) : (
              <Row icon={MapPin} title={prefs.location.name === MY_AREA ? 'Tria la ciutat' : prefs.location.name} sub="La teva ciutat" onClick={() => setCity(true)} />
            )}
          </>
        )}
      </Group>

      <Group title="Bloqueig">
        <Row
          icon={KeyRound}
          title="Bloqueig amb PIN"
          sub={pinOn ? 'Es demana en obrir l’app' : 'Apagat'}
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
      <YourDataGroup prefs={prefs} />

      <button type="button" onClick={() => setPolicy(true)} className="flex min-h-16 w-full items-center justify-center gap-3 rounded-card bg-primary-soft px-5 text-title font-bold text-primary">
        <ShieldCheck size={24} strokeWidth={2.4} aria-hidden="true" />
        Política de privacitat
      </button>
      <PolicySheet open={policy} onClose={() => setPolicy(false)} />

      <Sheet open={city} title="On vius" onClose={() => setCity(false)}>
        <CityPicker
          value={prefs.location}
          onPick={(l) => {
            setPrefs({ location: l })
            setGeo('idle')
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

/* ---------- Política de privacitat ---------- */

/** Tot el que abans eren avisos escampats, en un sol lloc: una idea per bloc, amb icona i un paràgraf curt. */
const POLICY: { icon: LucideIcon; title: string; text: string; tone?: 'danger' }[] = [
  { icon: Smartphone, title: 'Tot es queda al teu mòbil', text: 'Registres, episodis, despeses i ajuts es guarden només en aquest dispositiu. Clariana no té cap servidor amb les teves dades ni comptes d’usuari.' },
  { icon: KeyRound, title: 'Xifrat', text: 'Les dades de salut es guarden xifrades (XSalsa20-Poly1305). Sense PIN, això les protegeix de còpies de seguretat i d’eines que llegeixen el navegador. Amb PIN, la clau només existeix mentre l’app és oberta: qui agafi el mòbil desbloquejat tampoc les pot llegir.' },
  { icon: CloudSun, title: 'Meteo', text: 'Per saber el temps, s’envia a Open-Meteo el lloc arrodonit a uns 1 km (o la ciutat que hagis triat). Res més: ni qui ets ni com estàs.' },
  { icon: Watch, title: 'Rellotge', text: 'Si en connectes un, l’app fa servir el pols, el son i els passos per a la predicció, sempre dins del mòbil. A la demo, les dades del rellotge són simulades.' },
  { icon: Mic, title: 'Veu', text: 'Llegir en veu alta es fa al mòbil. Per respondre parlant, alguns navegadors (Chrome) envien l’àudio al seu servei de veu només mentre el micro és obert.' },
  { icon: QrCode, title: 'Enllaços que comparteixes', text: 'L’estat que comparteixes viatja dins de l’enllaç mateix, en una part que els servidors no reben. Quan atures un enllaç, només es guarda que està aturat, sense cap dada de salut.' },
  { icon: FlaskConical, title: 'Recerca', text: 'Només si l’actives. L’exportació no porta nom, lloc ni notes, i les dates es compten des del primer registre. Tu decideixes a qui l’envies.' },
  { icon: Trash2, title: 'Tu manes', text: 'Pots apagar qualsevol permís quan vulguis. «Esborra-ho tot» elimina totes les dades del mòbil i no es pot desfer.', tone: 'danger' },
  { icon: ShieldCheck, title: 'No substitueix el metge', text: 'La predicció parla de mals dies i pseudobrots. Si uns símptomes nous duren més de 24 h, pot ser un brot: parla amb el teu equip clínic.' },
]

function PolicySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} title="Política de privacitat" onClose={onClose}>
      <ul className="space-y-5 pb-2">
        {POLICY.map((p) => (
          <li key={p.title} className="flex items-start gap-3">
            <IconBubble icon={p.icon} tone={p.tone} />
            <div className="min-w-0">
              <h3 className="text-body font-bold text-ink">{p.title}</h3>
              <p className="mt-1 text-caption leading-snug text-muted">{p.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}

/* ---------- App ---------- */

function AppTab({ prefs }: { prefs: Prefs }) {
  const install = useInstallAction()
  const navigate = useNavigate()
  const [qr, setQr] = useState(false)
  const [update, setUpdate] = useState(false)
  const [tutorial, setTutorial] = useState(false)
  const tour = (steps: Step[]) => {
    setTutorial(false)
    startTour(steps)
  }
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
        <Row icon={CircleHelp} title="Tutorial" sub="Com es fa cada cosa" onClick={() => setTutorial(true)} />
      </Group>

      <WatchGroup prefs={prefs} />

      <Group title="Perfils demo" footer="Persones inventades, amb tres anys de dades i la meteo real de la seva ciutat.">
        <div className="py-4">
          <DemoPicker onLoaded={() => navigate('/')} />
        </div>
      </Group>

      {install.guide}
      <Sheet open={tutorial} title="Com es fa?" onClose={() => setTutorial(false)}>
        <div className="space-y-2 pb-2">
          <Button icon={CirclePlay} onClick={() => tour(MAIN_TOUR)}>
            Ensenya-m’ho tot
          </Button>
          {QUESTIONS.map((x) => (
            <button key={x.q} onClick={() => tour(x.steps)} className="flex min-h-14 w-full items-center gap-3 rounded-card bg-bg px-4 py-2 text-left text-body font-bold">
              <span className="min-w-0 flex-1">{x.q}</span>
              <ChevronRight size={22} strokeWidth={2.4} className="shrink-0 text-muted" aria-hidden="true" />
            </button>
          ))}
        </div>
      </Sheet>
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
