import { Brain, ChartSpline, ChevronDown, HeartHandshake, LockKeyhole, MessageCircleOff, ShieldQuestion, type LucideIcon } from 'lucide-react'
import { Tired } from '../../core/icons'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useState, type ReactNode } from 'react'
import type { Condition } from '../../core/prefs/prefs'

/**
 * Preguntes freqüents per a qui rep l'enllaç (família, amics, també infants i gent gran).
 * Xifres de docs/repte.md. Frases curtes, to proper i sense alarmar.
 */

interface Item {
  icon: LucideIcon
  q: string
  a: ReactNode
}

const List = ({ items }: { items: string[] }) => (
  <ul className="grid gap-2">
    {items.map((t) => (
      <li key={t} className="flex gap-2.5">
        <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
        <span>{t}</span>
      </li>
    ))}
  </ul>
)

/** Com es llegeix el gràfic: cada peça amb un dibuix petit al costat. */
function ChartHelp() {
  const row = (mark: ReactNode, text: string) => (
    <li className="flex items-center gap-3">
      <span className="grid h-8 w-11 shrink-0 place-items-center" aria-hidden="true">
        {mark}
      </span>
      <span>{text}</span>
    </li>
  )
  return (
    <ul className="grid gap-3">
      {row(
        <span className="num text-title" style={{ color: 'var(--color-good)' }}>
          72
        </span>,
        'El número és com està ara, sobre 100. Verd: bé. Groc: a mig gas. Vermell: dia difícil.',
      )}
      {row(
        <svg viewBox="0 0 44 24" className="w-11">
          <path d="M2 8 C12 4 18 6 24 12 S36 20 42 16" fill="none" stroke="var(--color-curve)" strokeWidth="8" strokeLinecap="round" opacity={0.28} />
        </svg>,
        'La franja és l’energia prevista per a cada hora: com més amunt, més energia, i com més ampla, menys segura. Els punts són com ha estat fins ara.',
      )}
      {row(
        <svg viewBox="0 0 44 24" className="w-11">
          <path d="M2 14 C10 4 18 4 24 12 S36 20 42 18 V24 H2 Z" fill="var(--color-good-soft)" />
          <path d="M2 14 C10 4 18 4 24 12 S36 20 42 18" fill="none" stroke="var(--color-curve)" strokeWidth="2.5" />
        </svg>,
        'On la línia és més amunt és el millor moment per quedar o trucar.',
      )}
      {row(<span className="h-7 w-[3px] rounded bg-ink" />, 'La ratlla fosca és ara mateix. Es mou sola.')}
      {row(
        <span className="grid size-7 place-items-center rounded-full bg-danger-soft text-danger">
          <Tired size={16} strokeWidth={2.4} />
        </span>,
        'Si hi ha icones, és el que més li afecta. Toca-les per saber-ne més.',
      )}
    </ul>
  )
}

const PRIVACY: Item = {
  icon: LockKeyhole,
  q: 'Què veig i què no?',
  a: 'Només el que ha volgut compartir, i fins al dia que ha triat. Les dades no passen per cap servidor: viuen dins d’aquest enllaç.',
}

const CHART: Item = {
  icon: ChartSpline,
  q: 'Com es llegeix el gràfic?',
  a: <ChartHelp />,
}

const FAQ: Record<Condition, Item[]> = {
  EM: [
    {
      icon: Brain,
      q: 'Què és l’esclerosi múltiple?',
      a: 'És una malaltia dels nervis. Les defenses del cos, que ens haurien de protegir, ataquen per error la capa que cobreix els nervis. Llavors els missatges del cervell al cos van més lents o es perden pel camí. No es contagia i no és culpa de ningú. A Catalunya la tenen 11.736 persones, i 2 de cada 3 són dones.',
    },
    {
      icon: Tired,
      q: 'Per què uns dies està pitjor?',
      a: 'El símptoma més habitual és la fatiga: un cansament que no es veu i que no marxa dormint. A més, entre 6 i 8 de cada 10 persones amb EM es troben pitjor amb la calor (es diu fenomen d’Uhthoff). Els canvis bruscos de temperatura, dormir malament o l’estrès també hi compten. Per això un dia pot fer plans i l’endemà no.',
    },
    {
      icon: ShieldQuestion,
      q: 'Un dia difícil vol dir que empitjora?',
      a: 'Normalment no. Un dia difícil per calor o cansament és un pseudobrot: dura menys de 24 hores, passa quan el cos es refreda i no fa cap mal nou. Un brot és una altra cosa: dura més de 24 hores i l’ha de veure l’equip mèdic. Avui els brots són poc freqüents: abans n’hi havia un cada 2 anys i ara, un cada 10.',
    },
    CHART,
    {
      icon: HeartHandshake,
      q: 'Com puc ajudar?',
      a: (
        <List
          items={[
            'Proposa plans quan la línia està més amunt: és el seu millor moment.',
            'Si fa calor, millor un lloc fresc o a l’ombra.',
            'Fes plans fàcils de canviar: si cal anul·lar, que no passi res.',
            'Pregunta abans d’ajudar: «Vols que t’hi ajudi?».',
            'Fer companyia, de vegades, ja és molt.',
          ]}
        />
      ),
    },
    {
      icon: MessageCircleOff,
      q: 'Què és millor no dir?',
      a: (
        <List
          items={[
            '«Doncs fas bona cara»: la fatiga no es veu, però hi és.',
            '«Jo també estic cansat»: no és el mateix cansament.',
            '«Hauries d’esforçar-te més»: descansar també és cuidar-se.',
            'Millor: «Com et puc ajudar avui?».',
          ]}
        />
      ),
    },
    PRIVACY,
  ],
  ELA: [
    {
      icon: Brain,
      q: 'Què és l’ELA?',
      a: 'L’esclerosi lateral amiotròfica és una malaltia dels nervis que mouen els músculs. A poc a poc, aquests nervis deixen de funcionar i costa més moure’s, parlar, empassar o respirar. La persona entén i sent com sempre. No es contagia. A Catalunya la tenen unes 800 persones, i cada any se’n diagnostiquen 140.',
    },
    {
      icon: Tired,
      q: 'Per què uns dies està pitjor?',
      a: 'Els músculs que encara funcionen fan la feina dels que no, i això cansa molt. Dormir malament, l’esforç del dia abans, l’estrès o els canvis de temperatura fan que l’energia s’acabi abans. Per això un dia pot fer plans i l’endemà no.',
    },
    {
      icon: ShieldQuestion,
      q: 'Un dia difícil vol dir que empitjora?',
      a: 'No necessàriament. Molts dies difícils són cansament que es recupera descansant. Si un símptoma nou dura més de 24 hores, o li costa més respirar o empassar, l’ha de veure l’equip mèdic.',
    },
    CHART,
    {
      icon: HeartHandshake,
      q: 'Com puc ajudar?',
      a: (
        <List
          items={[
            'Proposa plans quan la línia està més amunt: és el seu millor moment.',
            'Dona-li temps per parlar i no acabis les seves frases.',
            'Pregunta abans d’ajudar: «Vols que t’hi ajudi?».',
            'Fes plans fàcils de canviar: si cal anul·lar, que no passi res.',
            'Fer companyia, de vegades, ja és molt.',
          ]}
        />
      ),
    },
    {
      icon: MessageCircleOff,
      q: 'Què és millor no dir?',
      a: (
        <List
          items={[
            '«Doncs fas bona cara»: el cansament no es veu, però hi és.',
            '«Ja ho faig jo», sense preguntar: millor que decideixi.',
            'Parlar-li com a un infant: entén tot el que dius.',
            'Millor: «Com et puc ajudar avui?».',
          ]}
        />
      ),
    },
    PRIVACY,
  ],
}

function Row({ item, open, onToggle }: { item: Item; open: boolean; onToggle: () => void }) {
  const id = useId()
  const Icon = item.icon
  return (
    <li className="rounded-card bg-surface shadow-soft">
      <button aria-expanded={open} aria-controls={id} onClick={onToggle} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
          <Icon size={22} strokeWidth={2.2} aria-hidden="true" />
        </span>
        <span className="flex-1 text-body font-bold leading-snug text-ink">{item.q}</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-muted">
          <ChevronDown size={22} strokeWidth={2.4} aria-hidden="true" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={id} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
            <div className="px-4 pb-4 text-body leading-relaxed text-ink">{item.a}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}

export function Faq({ condition }: { condition: Condition }) {
  const [open, setOpen] = useState<number | null>(null)
  const items = FAQ[condition] ?? FAQ.EM
  return (
    <section aria-labelledby="faq" className="mt-8">
      <h2 id="faq" className="mb-3 text-title">
        Preguntes freqüents
      </h2>
      <ul className="grid gap-2.5">
        {items.map((it, i) => (
          <Row key={it.q} item={it} open={open === i} onToggle={() => setOpen(open === i ? null : i)} />
        ))}
      </ul>
    </section>
  )
}
