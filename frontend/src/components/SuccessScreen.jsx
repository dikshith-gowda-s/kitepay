import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, Copy, Check } from 'lucide-react'
import { inr } from '../api'
import { playPaymentSuccess } from '../sounds'
import Kite from './Kite'

const COLORS = ['#2FD3C1', '#FF9A4D', '#FFE27A', '#FFFFFF', '#7FF0E3']

/** 🎉 Full-screen celebration after a payment: confetti + kite flight + sound + receipt */
export default function SuccessScreen({ amount, name, to, refId, note, onDone, doneLabel = 'Done', title = 'Payment successful' }) {
  const played = useRef(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!played.current) {
      played.current = true
      playPaymentSuccess()
    }
  }, [])

  async function copyRef() {
    try {
      await navigator.clipboard.writeText(refId)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* ignore */
    }
  }

  const time = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

  return createPortal(
    <div
      role="dialog"
      aria-label={title}
      className="fixed inset-0 z-[70] flex flex-col items-center overflow-y-auto bg-page px-6 pb-10 text-white"
      style={{
        backgroundImage:
          'radial-gradient(80% 50% at 50% 0%, rgba(47,211,193,0.25), transparent 70%), radial-gradient(60% 40% at 50% 100%, rgba(255,154,77,0.18), transparent 70%)',
      }}
    >
      {/* Confetti */}
      {Array.from({ length: 28 }).map((_, i) => (
        <span
          key={i}
          className="confetti pointer-events-none absolute top-0 h-3 w-2 rounded-sm"
          style={{
            left: `${(i * 37) % 100}%`,
            background: COLORS[i % COLORS.length],
            animationDelay: `${(i % 7) * 0.12}s`,
            animationDuration: `${2.4 + (i % 5) * 0.3}s`,
          }}
        />
      ))}

      {/* 🪁 The kite flies up */}
      <div className="kite-fly mt-[8vh]">
        <Kite className="kite-float h-36 w-20 drop-shadow-2xl" style={{ animationDelay: '1.6s' }} />
      </div>

      {/* Receipt */}
      <div className="pop-in mt-6 w-full max-w-sm text-center" style={{ animationDelay: '0.9s' }}>
        <CheckCircle2 size={48} className="mx-auto text-teal" />
        <p className="mt-3 text-sm text-muted">{title}</p>
        <p className="mt-1 text-4xl font-bold tracking-tight">{inr(amount)}</p>
        <p className="mt-2 text-muted">
          sent to <span className="font-semibold text-white">{name}</span>
        </p>
        {to && to !== name && <p className="text-sm text-teal">{to}</p>}
        {note && <p className="mt-1 text-sm text-muted">“{note}”</p>}

        <div className="mt-6 space-y-2 rounded-2xl bg-card p-4 text-left text-sm shadow-sm">
          <div className="flex justify-between gap-4">
            <span className="text-muted">Reference</span>
            <button onClick={copyRef} className="flex items-center gap-1.5 font-medium">
              {refId} {copied ? <Check size={14} className="text-teal" /> : <Copy size={14} className="text-muted" />}
            </button>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted">Time</span>
            <span className="font-medium">{time}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted">Checked by</span>
            <span className="font-medium">🛡️ KiteGuard</span>
          </div>
        </div>

        <button onClick={onDone} className="mt-6 h-14 w-full rounded-full bg-teal text-lg font-semibold text-ink">
          {doneLabel}
        </button>
        <p className="mt-4 text-xs text-muted">Pay light. Fly far. 🪁</p>
      </div>
    </div>,
    document.body
  )
}