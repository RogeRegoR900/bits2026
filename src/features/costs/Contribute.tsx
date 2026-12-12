import { CircleCheck, Lock, Scale, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { aidInfo } from '../../core/costs/aidCatalog'
import { eur } from '../../core/costs/categories'
import { saveContribution, savedContribution, type Contribution } from '../../core/costs/community'
import type { AidWait } from '../../core/costs/hiddenCost'
import { setConsent } from '../../core/privacy/consent'
import { usePrefs } from '../../core/prefs/prefs'
import { Sheet } from '../../ui/Sheet'

/**
 * Aportar les xifres del cost ocult a la recerca i a les polítiques públiques.
 * Abans d'enviar, la persona veu exactament què surt: tipus d'ajut, dies d'espera,
 * import arrodonit a 100 € i el mes (no el dia) de la sol·licitud. Res més.
 */
export function ContributeSheet({ open, onClose, waits, advanced }: { open: boolean; onClose: () => void; waits: AidWait[]; advanced: number }) {
  const { condition, consents } = usePrefs()
  const [done, setDone] = useState(!!savedContribution())
  const rows: Contribution[] = waits.map((w) => ({
    condition,
    kind: w.aid.kind,
    waitDays: w.days,
    pending: w.pending,
    advanced: Math.round(w.advanced / 100) * 100,
    appliedMonth: (w.aid.appliedAt ?? '').slice(0, 7),
  }))
  return (
    <Sheet open={open} title="Aporta les teves xifres" onClose={onClose}>
      <p className="text-caption leading-snug text-muted">Ajuden a demostrar quant es triga i quant paguen les famílies. Això és tot el que s’envia:</p>
      <ul className="mt-3 divide-y divide-line rounded-card bg-bg px-4">
        {rows.map((r, i) => (
          <li key={i} className="flex min-h-12 items-center justify-between gap-3 py-2 text-caption">
            <span className="font-semibold text-ink">{aidInfo(r.kind)?.short ?? 'Ajut'}</span>
            <span className="num text-right text-ink">
              {r.waitDays} dies · {eur(r.advanced)}
            </span>
          </li>
        ))}
        <li className="flex min-h-12 items-center justify-between py-2 text-caption">
          <span className="font-semibold text-ink">Malaltia</span>
          <span className="num text-ink">{condition}</span>
        </li>
      </ul>
      <p className="mt-3 flex items-start gap-2 text-caption leading-snug text-muted">
        <Lock size={16} strokeWidth={2.4} className="mt-0.5 shrink-0" aria-hidden="true" />
        Sense nom, ni data exacta, ni lloc. Imports arrodonits a 100 €. Total avançat: {eur(Math.round(advanced / 100) * 100)}.
      </p>
      <p className="mt-3 text-caption leading-snug text-muted">En aportar-les, acceptes que s’usin per a recerca i polítiques públiques. Les pots retirar quan vulguis.</p>
      {done ? (
        <>
          <p className="mt-4 flex items-center justify-center gap-2 font-bold text-good">
            <CircleCheck size={22} strokeWidth={2.4} aria-hidden="true" />
            Aportat. Gràcies.
          </p>
          <button
            onClick={() => {
              saveContribution(null)
              setDone(false)
            }}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-bg font-bold text-ink"
          >
            <Undo2 size={22} strokeWidth={2.4} aria-hidden="true" />
            Retira-les
          </button>
        </>
      ) : (
        <button
          onClick={async () => {
            if (!consents.research) await setConsent('research', true)
            saveContribution(rows)
            setDone(true)
          }}
          className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-primary text-title font-bold text-surface"
        >
          <Scale size={22} strokeWidth={2.4} aria-hidden="true" />
          Hi estic d’acord, aporta-les
        </button>
      )}
    </Sheet>
  )
}
