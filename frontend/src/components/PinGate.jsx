import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Lock, Delete, X, ShieldCheck, Fingerprint } from 'lucide-react'
import api, { errorMessage, inr } from '../api'
import { registerPinPrompt } from '../pinGuard'
import { passkeySupported, listPasskeys, approveWithPasskey } from '../passkey'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'finger', '0', 'del']

export default function PinGate() {
  const [req, setReq] = useState(null) // { details, resolve, canFinger }
  const [mode, setMode] = useState('enter') // enter | create | confirm
  const [pin, setPin] = useState('')
  const [first, setFirst] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const autoTried = useRef(false)

  useEffect(
    () =>
      registerPinPrompt(async (details) => {
        let isSet = true
        let canFinger = false
        try {
          isSet = (await api.get('/pin/status')).data.set
        } catch {
          /* assume a PIN exists */
        }
        if (isSet && !details.addingPasskey) {
          try {
            canFinger = (await passkeySupported()) && (await listPasskeys()).length > 0
          } catch {
            canFinger = false
          }
        }
        return new Promise((resolve) => {
          autoTried.current = false
          setMode(isSet ? 'enter' : 'create')
          setPin('')
          setFirst('')
          setError(details.error || '')
          setReq({ details, resolve, canFinger })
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

  const fingerprint = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      finish({ passkey: await approveWithPasskey() })
    } catch (e) {
      setError(e?.name === 'NotAllowedError' ? 'Fingerprint cancelled. You can use your PIN.' : errorMessage(e))
    } finally {
      setBusy(false)
    }
  }, [finish])

  // Like GPay: ask for the fingerprint straight away, PIN as backup
  useEffect(() => {
    if (req?.canFinger && mode === 'enter' && !autoTried.current && !req.details.error) {
      autoTried.current = true
      fingerprint()
    }
  }, [req, mode, fingerprint])

  async function complete(p) {
    if (mode === 'enter') return finish({ pin: p })
    if (mode === 'create') {
      setFirst(p)
      setPin('')
      setError('')
      setMode('confirm')
      return
    }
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
      finish({ pin: p })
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
      if (k === 'finger') return fingerprint()
      if (k === 'del') return setPin((p) => p.slice(0, -1))
      setPin((p) => {
        if (p.length >= 4) return p
        const next = p + k
        if (next.length === 4) setTimeout(() => complete(next), 150)
        return next
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [busy, mode, first, req, fingerprint]
  )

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
  const { details, canFinger } = req
  const title = details.addingPasskey
    ? 'Enter your PIN to add a fingerprint'
    : mode === 'enter'
      ? 'Enter your KitePay PIN'
      : mode === 'create'
        ? 'Create a 4-digit KitePay PIN'
        : 'Confirm your new PIN'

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

        <div className="mt-6 flex justify-center gap-4">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`h-4 w-4 rounded-full border-2 transition ${i < pin.length ? 'scale-110 border-teal bg-teal' : 'border-muted'}`} />
          ))}
        </div>
        <p className="mt-3 min-h-5 text-center text-sm text-red-400" role="alert">{error}</p>

        <div className="mt-2 grid grid-cols-3 gap-3">
          {KEYS.map((k, i) => {
            if (k === 'finger') {
              return canFinger && mode === 'enter' ? (
                <button key={i} onClick={() => press('finger')} disabled={busy} aria-label="Use fingerprint"
                  className="flex h-16 items-center justify-center rounded-2xl bg-teal/15 text-teal shadow-sm transition active:scale-95 hover:bg-teal/25 disabled:opacity-50">
                  <Fingerprint size={28} />
                </button>
              ) : (
                <span key={i} />
              )
            }
            return (
              <button key={i} onClick={() => press(k)} disabled={busy} aria-label={k === 'del' ? 'Delete' : k}
                className="flex h-16 items-center justify-center rounded-2xl bg-card text-2xl font-semibold shadow-sm transition active:scale-95 hover:bg-card2 disabled:opacity-50">
                {k === 'del' ? <Delete size={24} /> : k}
              </button>
            )
          })}
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-muted">
          <ShieldCheck size={14} className="shrink-0" />
          {canFinger ? 'Touch ID or PIN · verified on KitePay’s server' : 'Checked on KitePay’s server · 3 wrong tries locks payments for 5 min'}
        </p>
      </div>
    </div>,
    document.body
  )
}