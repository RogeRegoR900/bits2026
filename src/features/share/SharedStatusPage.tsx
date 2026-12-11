import { decodeStatus } from '../../core/share/link'

export function SharedStatusPage() {
  const s = decodeStatus(location.hash)
  if (!s) return <p className="p-5">Aquest enllaç no és vàlid o ha caducat.</p>
  return (
    <div className="mx-auto max-w-xl space-y-4 p-5">
      <h1 className="text-3xl font-bold">Com està {s.name}</h1>
      <ul>
        {s.outlook.map((o) => (
          <li key={o.label}>{o.label}: {Math.round(o.risk * 100)}%</li>
        ))}
      </ul>
    </div>
  )
}
