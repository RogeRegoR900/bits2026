import { Square, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { usePrefs } from '../core/prefs/prefs'
import { hasVoices, speak, stopSpeaking } from '../core/speech/speech'
import { screenText } from '../core/speech/readScreen'
import { smartRead } from '../core/speech/smart'

/**
 * Botó «Llegeix»: diu en veu alta el que hi ha a la pantalla (o al full obert). Només surt si la
 * persona ho ha activat a Ajustos i el dispositiu té alguna veu. Tornar-lo a tocar atura la lectura.
 */
export function ReadAloudButton({ className = '', flat }: { className?: string; flat?: boolean }) {
  const { readAloud, localAI } = usePrefs()
  const wait = useRef<AbortController | null>(null)
  const [on, setOn] = useState(false)
  const [voice, setVoice] = useState(false)
  const loc = useLocation()
  useEffect(() => {
    if (readAloud) hasVoices().then(setVoice)
  }, [readAloud])
  // Canviar de pantalla atura la lectura.
  useEffect(() => () => stopSpeaking(), [loc.pathname])
  if (!readAloud || !voice) return null
  return (
    <button
      type="button"
      aria-label={on ? 'Atura la lectura' : 'Llegeix la pantalla en veu alta'}
      aria-pressed={on}
      onClick={async () => {
        if (on) return (wait.current?.abort(), stopSpeaking(), setOn(false))
        setOn(true)
        const text = screenText()
        // Amb la IA del mòbil, primer l'explica en poques frases; si no surt, es llegeix tal qual.
        const ctl = (wait.current = new AbortController())
        const plain = localAI ? await smartRead(text, ctl.signal) : undefined
        if (ctl.signal.aborted) return
        await speak(plain ?? text)
        setOn(false)
      }}
      className={`grid size-12 shrink-0 place-items-center rounded-full ${flat ? '' : 'shadow-soft'} ${on ? 'bg-primary text-surface' : flat ? 'bg-bg text-primary' : 'bg-surface text-primary'} ${className}`}
    >
      {on ? <Square size={20} strokeWidth={2.6} fill="currentColor" aria-hidden="true" /> : <Volume2 size={22} strokeWidth={2.4} aria-hidden="true" />}
    </button>
  )
}
