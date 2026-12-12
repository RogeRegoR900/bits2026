import {
  AppWindow,
  ArrowDown,
  ArrowDownRight,
  ArrowUpLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Ellipsis,
  EllipsisVertical,
  ExternalLink,
  House,
  Menu,
  MonitorDown,
  Plus,
  Share,
  SquarePlus,
  X,
  type LucideIcon,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '../../ui/kit'
import { detectBrowser, type Browser } from '../../core/pwa/platform'
import { promptInstall, useInstall } from '../../core/pwa/useInstall'
import { SHEET } from '../../ui/motion'

/*
 * Instal·lar en un toc. Si el navegador té diàleg propi (Chrome, Edge, Samsung a Android i
 * ordinador), s'obre aquest. Si no en té (iPhone, o si ja l'han rebutjat), surt una guia amb el
 * dibuix de cada botó que cal tocar i una fletxa que bota cap a on és el botó al navegador.
 */

type Arrow = 'top-right' | 'top-left' | 'bottom' | 'bottom-right'

interface Step {
  /** Què cal fer: "Toca", "Tria"... */
  verb: string
  /** Dibuix del botó o de l'opció del menú, tal com surt al navegador. */
  icon?: LucideIcon
  text?: string
  /** Pista curta si el botó pot ser en un altre lloc. */
  note?: string
}

interface Guide {
  arrow?: Arrow
  steps: Step[]
  /** Navegadors que no poden instal·lar: es dona l'enllaç per obrir-lo en un altre. */
  copyLink?: boolean
  lead?: string
}

const ADD_HOME: Step = { verb: 'Tria', icon: SquarePlus, text: "Afegeix a la pantalla d’inici", note: 'Si no el veus, baixa una mica la llista.' }
const CONFIRM = (text: string): Step => ({ verb: 'Toca', text })

const GUIDES: Record<Browser, Guide> = {
  'ios-safari': {
    arrow: 'bottom',
    steps: [{ verb: 'Toca', icon: Share, note: 'Si no el veus, toca primer ⋯' }, ADD_HOME, CONFIRM('Afegeix')],
  },
  'ipad-safari': {
    arrow: 'top-right',
    steps: [{ verb: 'Toca', icon: Share, note: 'Si no el veus, toca primer ⋯' }, ADD_HOME, CONFIRM('Afegeix')],
  },
  'ios-chrome': {
    arrow: 'top-right',
    steps: [{ verb: 'Toca', icon: Share, note: "És a la barra de l’adreça." }, ADD_HOME, CONFIRM('Afegeix')],
  },
  'ios-firefox': {
    arrow: 'bottom-right',
    steps: [{ verb: 'Toca', icon: Menu }, { verb: 'Tria', icon: Share, text: 'Comparteix' }, ADD_HOME, CONFIRM('Afegeix')],
  },
  'ios-edge': {
    arrow: 'bottom',
    steps: [{ verb: 'Toca', icon: Ellipsis }, { verb: 'Tria', icon: Share, text: 'Comparteix' }, ADD_HOME, CONFIRM('Afegeix')],
  },
  'android-chrome': {
    arrow: 'top-right',
    steps: [{ verb: 'Toca', icon: EllipsisVertical }, { verb: 'Tria', icon: Download, text: "Instal·la l’aplicació", note: "O bé «Afegeix a la pantalla d’inici»." }, CONFIRM('Instal·la')],
  },
  'android-samsung': {
    arrow: 'bottom-right',
    steps: [{ verb: 'Toca', icon: Menu }, { verb: 'Tria', icon: Plus, text: 'Afegeix la pàgina a' }, { verb: 'Tria', icon: House, text: "Pantalla d’inici" }],
  },
  'android-firefox': {
    arrow: 'top-right',
    steps: [{ verb: 'Toca', icon: EllipsisVertical, note: 'Pot ser a baix de tot, a la dreta.' }, { verb: 'Tria', icon: Download, text: 'Instal·la' }, CONFIRM('Afegeix')],
  },
  'android-edge': {
    arrow: 'bottom',
    steps: [{ verb: 'Toca', icon: Ellipsis }, { verb: 'Tria', icon: Download, text: 'Afegeix al telèfon' }, CONFIRM('Instal·la')],
  },
  'desktop-chrome': {
    arrow: 'top-right',
    steps: [{ verb: 'Toca', icon: MonitorDown, note: "Al final de la barra de l’adreça. O bé ⋮ → Desa i comparteix." }, CONFIRM('Instal·la')],
  },
  'desktop-edge': {
    arrow: 'top-right',
    steps: [{ verb: 'Toca', icon: AppWindow, note: "Al final de la barra de l’adreça. O bé ⋯ → Aplicacions." }, CONFIRM('Instal·la')],
  },
  'desktop-safari': {
    arrow: 'top-left',
    steps: [{ verb: 'Obre el menú', text: 'Arxiu' }, { verb: 'Tria', icon: AppWindow, text: 'Afegeix al Dock' }, CONFIRM('Afegeix')],
  },
  'in-app': {
    arrow: 'top-right',
    lead: "Des d’aquí no es pot instal·lar. Obre-la al navegador:",
    steps: [{ verb: 'Toca', icon: EllipsisVertical, note: 'Pot ser ⋯ o ⋮' }, { verb: 'Tria', icon: ExternalLink, text: 'Obre al navegador' }],
    copyLink: true,
  },
  other: {
    lead: 'Aquest navegador no instal·la apps. Copia l’enllaç i obre’l amb Chrome, Edge o Safari.',
    steps: [],
    copyLink: true,
  },
}

/** Botó "Instal·la l'app": obre el diàleg del navegador o, si no n'hi ha, la guia. */
export function useInstallAction() {
  const install = useInstall()
  const [guide, setGuide] = useState(false)
  return {
    installed: install.installed,
    start: async () => {
      if (install.canPrompt) {
        await promptInstall()
        return
      }
      setGuide(true)
    },
    guide: <InstallGuide open={guide} onClose={() => setGuide(false)} />,
  }
}

export function InstallGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [browser] = useState(() => detectBrowser())
  const g = GUIDES[browser]
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [open, onClose])

  // La targeta va a l'altra punta de la fletxa perquè no la tapi.
  const place = !g.arrow ? 'items-center' : g.arrow.startsWith('top') ? 'items-end' : 'items-start'

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={`fixed inset-0 z-[60] flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-[calc(env(safe-area-inset-top)+16px)] ${place}`}>
          <motion.button aria-label="Tanca" tabIndex={-1} className="absolute inset-0 bg-scrim/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          {g.arrow && <PointingArrow at={g.arrow} />}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Instal·la Clariana"
            className={`relative w-full max-w-md rounded-card bg-surface p-5 shadow-nav`}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={SHEET}
          >
            <div className="flex items-center gap-3">
              <img src="/favicon.svg" alt="" className="size-12 rounded-inner" />
              <h2 className="min-w-0 flex-1 text-title font-bold">Instal·la Clariana</h2>
              <button onClick={onClose} className="grid size-12 shrink-0 place-items-center rounded-full bg-bg text-ink" aria-label="Tanca">
                <X size={22} strokeWidth={2.4} aria-hidden="true" />
              </button>
            </div>
            {g.lead && <p className="mt-3 text-body text-muted">{g.lead}</p>}

            {g.steps.length > 0 && (
              <ol className="mt-4 space-y-3">
                {g.steps.map((s, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="mt-3 grid size-7 shrink-0 place-items-center rounded-full bg-primary text-caption font-bold text-surface" aria-hidden="true">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex min-h-12 flex-wrap items-center gap-2">
                        <span className="text-body font-bold">{s.verb}</span>
                        <BrowserControl icon={s.icon} text={s.text} />
                      </div>
                      {s.note && <p className="text-caption leading-snug text-muted">{s.note}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            )}

            <div className="mt-5 space-y-2">
              {g.copyLink && (
                <Button
                  kind="secondary"
                  icon={copied ? Check : Copy}
                  onClick={async () => {
                    await navigator.clipboard?.writeText(location.origin).catch(() => {})
                    setCopied(true)
                  }}
                >
                  {copied ? 'Copiat' : "Copia l’enllaç"}
                </Button>
              )}
              <Button onClick={onClose}>Entesos</Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/** Dibuix d'un botó o d'una opció de menú del navegador, perquè es reconegui d'un cop d'ull. */
function BrowserControl({ icon: Icon, text }: { icon?: LucideIcon; text?: string }) {
  if (!Icon && !text) return null
  return (
    <span className={`inline-flex min-h-11 items-center gap-2 rounded-inner border-2 border-line bg-bg text-ink ${text ? 'px-3' : 'w-11 justify-center'}`}>
      {Icon && <Icon size={22} strokeWidth={2.2} aria-hidden="true" className={text ? 'text-muted' : 'text-weather'} />}
      {text && <span className="text-body font-bold">{text}</span>}
      {Icon && !text && <span className="sr-only">el botó</span>}
    </span>
  )
}

const ARROWS: Record<Arrow, { icon: LucideIcon; cls: string; move: { x?: number[]; y?: number[] } }> = {
  'top-right': { icon: ArrowUpRight, cls: 'right-3 top-[calc(env(safe-area-inset-top)+8px)]', move: { x: [0, 6, 0], y: [0, -6, 0] } },
  'top-left': { icon: ArrowUpLeft, cls: 'left-3 top-[calc(env(safe-area-inset-top)+8px)]', move: { x: [0, -6, 0], y: [0, -6, 0] } },
  bottom: { icon: ArrowDown, cls: 'bottom-[calc(env(safe-area-inset-bottom)+8px)] left-1/2 -ml-8', move: { y: [0, 8, 0] } },
  'bottom-right': { icon: ArrowDownRight, cls: 'bottom-[calc(env(safe-area-inset-bottom)+8px)] right-3', move: { x: [0, 6, 0], y: [0, 6, 0] } },
}

/** Fletxa gran que bota cap al botó del navegador que cal tocar. */
function PointingArrow({ at }: { at: Arrow }) {
  const a = ARROWS[at]
  return (
    <motion.div
      aria-hidden="true"
      className={`pointer-events-none fixed z-10 grid size-16 place-items-center rounded-full bg-primary text-surface shadow-nav ring-4 ring-white/70 ${a.cls}`}
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: 1, scale: 1, ...a.move }}
      exit={{ opacity: 0 }}
      transition={{ opacity: { duration: 0.2 }, scale: { type: 'spring', damping: 14 }, x: { duration: 1, repeat: Infinity, ease: 'easeInOut' }, y: { duration: 1, repeat: Infinity, ease: 'easeInOut' } }}
    >
      <a.icon size={36} strokeWidth={3} />
    </motion.div>
  )
}
