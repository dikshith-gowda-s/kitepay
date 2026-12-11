import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff } from 'lucide-react'

const SpeechRecognition =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

/** 🎙️ Speak instead of typing (Web Speech API). Hidden in browsers that don't support it. */
export default function VoiceButton({ onText, onInterim }) {
  const [listening, setListening] = useState(false)
  const recRef = useRef(null)

  useEffect(() => () => recRef.current?.abort(), [])

  if (!SpeechRecognition) return null

  function toggle() {
    if (listening) {
      recRef.current?.stop()
      return
    }
    const rec = new SpeechRecognition()
    rec.lang = 'en-IN' // Indian English: understands "rupees", Indian names
    rec.interimResults = true
    rec.onresult = (e) => {
      let text = ''
      let isFinal = false
      for (const result of e.results) {
        text += result[0].transcript
        if (result.isFinal) isFinal = true
      }
      if (isFinal) onText(text.trim())
      else onInterim?.(text)
    }
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    recRef.current = rec
    rec.start()
    setListening(true)
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={listening ? 'Stop listening' : 'Speak to KiteAI'}
      title={listening ? 'Listening… tap to stop' : 'Speak to KiteAI'}
      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${
        listening ? 'bg-kite text-ink' : 'text-teal hover:bg-teal/10'
      }`}
    >
      {listening && <span className="absolute inset-0 animate-ping rounded-full bg-kite/40" />}
      {listening ? <MicOff size={18} /> : <Mic size={18} />}
    </button>
  )
}