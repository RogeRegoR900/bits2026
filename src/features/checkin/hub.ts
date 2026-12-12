export type SheetKind = 'hub' | 'symptom' | 'relapse' | 'expense' | 'aid' | 'aidEdit'
export interface SheetState {
  kind: SheetKind
  /** Per a 'hub': ho demana el Pronòstic perquè fa més de 2 h que no dius com estàs (es pot ometre). */
  asked?: boolean
  /** Per a 'aid': ajut del catàleg ja triat. Per a 'aidEdit': id de l'ajut. */
  aidKind?: string
  id?: number
}
