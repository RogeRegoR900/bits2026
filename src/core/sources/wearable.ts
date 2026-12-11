import type { WearableDay } from '../db'

/** Font de dades de rellotge. Per a la demo és simulada; una font real (Web Bluetooth, Health Connect...) implementaria el mateix. */
export interface WearableSource {
  readonly name: string
  connect(): Promise<void>
  getDays(from: string, to: string): Promise<WearableDay[]>
}
