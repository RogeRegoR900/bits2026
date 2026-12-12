/** On es troba l'app: decideix quina guia d'instal·lació cal i cap on apunta la fletxa. */
export type Browser =
  | 'ios-safari'
  | 'ipad-safari'
  | 'ios-chrome'
  | 'ios-firefox'
  | 'ios-edge'
  | 'android-chrome'
  | 'android-samsung'
  | 'android-firefox'
  | 'android-edge'
  | 'desktop-chrome'
  | 'desktop-edge'
  | 'desktop-safari'
  | 'in-app'
  | 'other'

export function detectBrowser(ua = navigator.userAgent): Browser {
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  const ios = ipad || /iPhone|iPod/.test(ua)
  // Navegadors dins d'altres apps (WhatsApp, Instagram, Facebook, Telegram...): no poden instal·lar res.
  if (/FBAN|FBAV|Instagram|Line\/|WhatsApp|Telegram|; wv\)/.test(ua)) return 'in-app'
  if (ios) {
    if (/CriOS/.test(ua)) return 'ios-chrome'
    if (/FxiOS/.test(ua)) return 'ios-firefox'
    if (/EdgiOS/.test(ua)) return 'ios-edge'
    if (!/Safari/.test(ua)) return 'in-app'
    return ipad ? 'ipad-safari' : 'ios-safari'
  }
  if (/Android/.test(ua)) {
    if (/SamsungBrowser/.test(ua)) return 'android-samsung'
    if (/Firefox/.test(ua)) return 'android-firefox'
    if (/EdgA/.test(ua)) return 'android-edge'
    if (/Chrome/.test(ua)) return 'android-chrome'
    return 'other'
  }
  if (/Edg\//.test(ua)) return 'desktop-edge'
  if (/Chrome/.test(ua) && !/OPR\//.test(ua)) return 'desktop-chrome'
  if (/Safari/.test(ua) && !/Chrome|Firefox/.test(ua)) return 'desktop-safari'
  return 'other'
}
