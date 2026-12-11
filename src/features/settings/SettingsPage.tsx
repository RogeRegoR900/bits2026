import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { clearAll } from '../../core/db'
import { setPrefs, usePrefs, type Prefs } from '../../core/prefs/prefs'
import { useInstall } from '../../core/pwa/useInstall'
import { downloadJson, researchExport } from '../../core/research/export'
import { generateDemoPatient } from '../../core/synthetic/generate'

const CONSENTS: { key: keyof Prefs['consents']; label: string; detail: string }[] = [
  { key: 'weather', label: 'Meteorologia', detail: 'Envia la teva ciutat (no la ubicació exacta) a Open-Meteo.' },
  { key: 'wearable', label: 'Rellotge', detail: 'Llegeix pols, son i passos del rellotge.' },
  { key: 'friends', label: 'Amics i família', detail: 'Permet crear enllaços amb la previsió de les pròximes hores.' },
  { key: 'doctor', label: 'Metge', detail: "Permet generar l'informe complet." },
  { key: 'research', label: 'Recerca', detail: 'Permet exportar les teves dades anonimitzades per a estudis.' },
]

export function SettingsPage() {
  const prefs = usePrefs()
  const install = useInstall()
  const [status, setStatus] = useState('')
  const btn = 'min-h-12 rounded-xl border border-gray-300 px-4 dark:border-gray-700'
  return (
    <div className="space-y-10">
      <h1 className="text-3xl font-bold">Ajustos</h1>

      {!install.installed && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Instal·la l'app</h2>
          {install.canPrompt ? (
            <button className={btn} onClick={install.install}>Instal·la</button>
          ) : (
            <p className="text-sm text-gray-500">
              {install.isIos ? "A Safari: Comparteix → Afegeix a la pantalla d'inici." : "Al menú de Chrome: Instal·la l'aplicació."}
            </p>
          )}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Accessibilitat</h2>
        <div className="flex flex-wrap gap-2">
          {([1, 1.15, 1.3, 1.5] as const).map((s) => (
            <button key={s} aria-pressed={prefs.textScale === s} className={`${btn} ${prefs.textScale === s ? 'font-bold' : ''}`} onClick={() => setPrefs({ textScale: s })}>
              Text {Math.round(s * 100)}%
            </button>
          ))}
        </div>
        {([
          ['contrast', 'Alt contrast', prefs.contrast === 'high', () => setPrefs({ contrast: prefs.contrast === 'high' ? 'normal' : 'high' })],
          ['motion', 'Menys animacions', prefs.reduceMotion, () => setPrefs({ reduceMotion: !prefs.reduceMotion })],
          ['targets', 'Botons més grans (tremolor)', prefs.largeTargets, () => setPrefs({ largeTargets: !prefs.largeTargets })],
        ] as const).map(([k, label, on, toggle]) => (
          <label key={k} className="flex min-h-12 items-center justify-between">
            {label}
            <input type="checkbox" checked={on} onChange={toggle} className="size-6" />
          </label>
        ))}
        <label className="flex min-h-12 items-center justify-between">
          Tema
          <select value={prefs.theme} onChange={(e) => setPrefs({ theme: e.target.value as Prefs['theme'] })} className={btn}>
            <option value="system">Automàtic</option>
            <option value="light">Clar</option>
            <option value="dark">Fosc</option>
          </select>
        </label>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Privacitat i consentiments</h2>
        <p className="text-sm text-gray-500">Les teves dades es queden en aquest dispositiu. Tu decideixes què surt i cap a on.</p>
        {CONSENTS.map((c) => (
          <label key={c.key} className="flex min-h-12 items-center justify-between gap-4">
            <span>
              <span className="block font-medium">{c.label}</span>
              <span className="block text-sm text-gray-500">{c.detail}</span>
            </span>
            <input
              type="checkbox"
              className="size-6 shrink-0"
              checked={prefs.consents[c.key]}
              onChange={(e) => setPrefs((p) => ({ consents: { ...p.consents, [c.key]: e.target.checked } }))}
            />
          </label>
        ))}
        <button
          className={btn}
          disabled={!prefs.consents.research}
          onClick={async () => downloadJson(await researchExport(), 'dema-millor-recerca.json')}
        >
          Exporta dades anonimitzades
        </button>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Dades de demostració</h2>
        <p className="text-sm text-gray-500">Omple l'app amb 1 any d'un pacient sintètic. Substitueix les dades actuals.</p>
        <div className="flex flex-wrap gap-3">
          <button
            className="min-h-12 rounded-xl bg-gray-900 px-5 font-semibold text-white dark:bg-white dark:text-gray-900"
            onClick={async () => {
              setStatus('Generant…')
              const r = await generateDemoPatient()
              setStatus(`Fet: ${r.checkins} registres i ${r.episodes} episodis.`)
            }}
          >
            Carrega pacient demo
          </button>
          <button
            className={btn}
            onClick={async () => {
              await clearAll()
              setStatus('Dades esborrades.')
            }}
          >
            Esborra-ho tot
          </button>
        </div>
        <p aria-live="polite" className="text-sm">{status}</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Obre-la al mòbil</h2>
        <div className="inline-block rounded-xl bg-white p-3">
          <QRCodeSVG value={location.origin} size={160} />
        </div>
        <p className="text-sm text-gray-500">{location.origin}</p>
      </section>
    </div>
  )
}
