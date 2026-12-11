import { shareUrl, type SharedStatus } from '../../core/share/link'
import type { Prediction } from '../../core/predictor/types'

export function buildSharedStatus(name: string, today: Prediction, tomorrow: Prediction, message?: string): SharedStatus {
  const high = Math.max(today.risk, tomorrow.risk) > 0.6
  return {
    v: 1,
    name: name || 'La teva persona',
    createdAt: new Date().toISOString(),
    outlook: [
      { label: 'Avui', risk: today.risk },
      { label: 'Demà', risk: tomorrow.risk },
    ],
    message,
    howToHelp: high
      ? ["Ajuda'm amb la compra o els encàrrecs", 'Millor plans tranquils i a prop de casa', 'Truca abans de venir']
      : ['Fem plans!', 'Si quedem, millor al matí'],
  }
}

export async function shareStatus(s: SharedStatus) {
  const url = shareUrl(s)
  if (navigator.share) {
    await navigator.share({ title: `Com està ${s.name}`, url })
  } else {
    await navigator.clipboard.writeText(url)
  }
  return url
}
