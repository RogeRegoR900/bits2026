import { db, type ConsentPurpose } from '../db'
import { setPrefs } from '../prefs/prefs'

/** Canvia un consentiment i en deixa constància (RGPD: qui, què i quan). */
export async function setConsent(purpose: ConsentPurpose, granted: boolean) {
  setPrefs((p) => ({ consents: { ...p.consents, [purpose]: granted } }))
  const at = new Date().toISOString()
  await db.consentLog.add({ purpose, granted, at })
  await db.consents.put({ purpose, granted, at })
}
