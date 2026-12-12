export type SheetKind = 'hub' | 'symptom' | 'relapse' | 'expense' | 'aid' | 'aidEdit'
export interface SheetState {
  kind: SheetKind
  /** Per a 'aid': ajut del catàleg ja triat. Per a 'aidEdit': id de l'ajut. */
  aidKind?: string
  id?: number
}
