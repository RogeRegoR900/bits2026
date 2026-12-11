import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'

/** Estat que veuen amics i família. Va dins del fragment (#) de l'URL: no arriba mai a cap servidor. */
export interface SharedStatus {
  v: 1
  name: string
  createdAt: string
  /** Risc per franges de les pròximes hores (0-1). */
  outlook: { label: string; risk: number }[]
  message?: string
  howToHelp: string[]
}

export const encodeStatus = (s: SharedStatus) => compressToEncodedURIComponent(JSON.stringify(s))

export function decodeStatus(hash: string): SharedStatus | null {
  try {
    const json = decompressFromEncodedURIComponent(hash.replace(/^#/, ''))
    return json ? (JSON.parse(json) as SharedStatus) : null
  } catch {
    return null
  }
}

export const shareUrl = (s: SharedStatus) => `${location.origin}/compartit#${encodeStatus(s)}`
