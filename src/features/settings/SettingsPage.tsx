import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { clearAll } from '../../core/db'
import { generateDemoPatient } from '../../core/synthetic/generate'

export function SettingsPage() {
  const [status, setStatus] = useState('')
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Ajustos</h1>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Dades de demostració</h2>
        <p className="text-sm text-gray-500">Omple l'app amb 1 any d'un pacient sintètic. Substitueix les dades actuals.</p>
        <div className="flex gap-3">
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
            className="min-h-12 rounded-xl border border-gray-300 px-5 dark:border-gray-700"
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
