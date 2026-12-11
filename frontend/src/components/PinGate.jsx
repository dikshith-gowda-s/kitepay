import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Lock, Delete, X, ShieldCheck } from 'lucide-react'
import api, { errorMessage, inr } from '../api'
import { registerPinPrompt } from '../pinGuard'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']

export default function PinGate() {
  const [req, setReq] = useState(null) // { details, resolve }
  const [mode, setMode] = useState('enter') // enter | create | confirm
  const [pin, setPin] = useState('')
  const [first, setFirst] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Let pinGuard.js open this pad whenever a payment is sent
  useEffect(
    () =>
      registerPinPrompt(async (details) => {
        let isSet = true
        try {
          isSet = (await api.get('/pin/status')).data.set
        } catch {
          /* assume a PIN exists */
        }
        return new Promise((resolve) => {
          setMode(isSet ? 'enter' : 'create')
          setPin('')
          setFirst('')
          setError(details.error || '')
          setReq({ details, resolve })
        })
      }),
    []
  )

  const finish = useCallback(
    (value) => {
      req?.resolve(value)
      setReq(null)
      setPin('')
    },
    [req]
  )

  async function complete(p) {
    if (mode === 'enter') return finish(p)
    if (mode === 'create') {
      setFirst(p)
      setPin('')
      setError('')
      setMode('confirm')
      return
    }
    // confirm
    if (p !== first) {
      setError("PINs didn't match. Let's try again.")
      setPin('')
      setFirst('')
      setMode('create')
      return
    }
    setBusy(true)
    try {
      await api.post('/pin', { pin: p })
      finish(p) // PIN created: continue with the payment
    } catch (err) {
      setError(errorMessage(err))
      setPin('')
      setFirst('')
      setMode('create')
    } finally {
      setBusy(false)
    }
  }

  const press = useCallback(
    (k) => {
      if (busy) return
      if (k === 'del') return setPin((p) => p.slice(0, -1))
      setPin((p) => {
        if (p.length >= 4) return p
        const next = p + k
        if (next.length === 4) setTimeout(() => complete(next), 150)
        return next
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [busy, mode, first, req]
  )

  // Keyboard: digits, Backspace, Escape
  useEffect(() => {
    if (!req) return
    const onKey = (e) => {
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') press('del')
      else if (e.key === 'Escape') finish(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [req, press, finish])

  if (!req) return null
  const { details } = req
  const title =
    mode === 'enter' ? 'Enter your KitePay PIN' : mode === 'create' ? 'Create a 4-digit KitePay PIN' : 'Confirm your new PIN'

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center">
      <div className="pop-in w-full max-w-md rounded-t-3xl bg-page p-6 text-white shadow-2xl sm:rounded-3xl">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal/15 text-teal"><Lock size={20} /></span>
          <p className="flex-1 font-semibold">{title}</p>
          <button onClick={() => finish(null)} aria-label="Cancel" className="rounded-full p-2 text-muted hover:bg-card hover:text-white">
            <X size={20} />
          </button>
        </div>

        {mode !== 'enter' ? (
          <p className="mt-3 text-sm text-muted">
            You'll use this PIN to approve every payment. Never share it: KitePay will never ask for it by call, SMS or chat.
          </p>
        ) : (
          details.amount != null && (
            <p className="mt-3 text-sm text-muted">
              {details.autopay ? 'Authorise AutoPay of ' : 'Paying '}
              <b className="text-white">{inr(details.amount)}</b>
              {details.to && <> to <b className="text-white">{details.to}</b></>}
            </p>
          )
        )}

        {/* PIN dots */}
        <div className="mt-6 flex justify-center gap-4">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`h-4 w-4 rounded-full border-2 transition ${i < pin.length ? 'scale-110 border-teal bg-teal' : 'border-muted'}`}
            />
          ))}
        </div>
        <p className="mt-3 min-h-5 text-center text-sm text-red-400" role="alert">{error}</p>

        {/* Keypad */}
        <div className="mt-2 grid grid-cols-3 gap-3">
          {KEYS.map((k, i) =>
            k === '' ? (
              <span key={i} />
            ) : (
              <button
                key={i}
                onClick={() => press(k)}
                disabled={busy}
                aria-label={k === 'del' ? 'Delete' : k}
                className="flex h-16 items-center justify-center rounded-2xl bg-card text-2xl font-semibold shadow-sm transition active:scale-95 hover:bg-card2 disabled:opacity-50"
              >
                {k === 'del' ? <Delete size={24} /> : k}
              </button>
            )
          )}
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-muted">
          <ShieldCheck size={14} /> Checked on KitePay's server · 3 wrong tries locks payments for 5 min
        </p>
      </div>
    </div>,
    document.body
  )
}