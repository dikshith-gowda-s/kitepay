import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Html5Qrcode } from 'html5-qrcode'
import { ImageUp, ShieldCheck, ScanLine, Store, Info, ExternalLink } from 'lucide-react'
import api, { errorMessage, inr } from '../api'
import PageHeader from '../components/PageHeader'
import SuccessScreen from '../components/SuccessScreen'
import { playPaymentFailed } from '../sounds'

/**
 * Understands 3 kinds of QR:
 *  - KitePay pay:     "kitepay://pay?to=amma@kite&name=Amma%20Gowda" (or plain "amma@kite")
 *  - KitePay receipt: "kitepay://verify?r=...&a=...&t=...&s=..."  (🔏 Proof-of-Pay)
 *  - UPI (shops):     "upi://pay?pa=shop@okaxis&pn=Sri%20Sai%20Stores&am=120"
 */
function parseQr(text) {
  const raw = text.trim()
  try {
    const url = new URL(raw)
    if (url.protocol === 'kitepay:' && url.hostname === 'verify') {
      return { kind: 'verify', raw }
    }
    if (url.protocol === 'kitepay:' && url.searchParams.get('to')) {
      return { kind: 'kitepay', to: url.searchParams.get('to').toLowerCase(), name: url.searchParams.get('name') }
    }
    if (url.protocol === 'upi:') {
      const p = url.searchParams
      const vpa = p.get('pa')
      if (!vpa) return null
      return { kind: 'upi', vpa, name: p.get('pn') || vpa, amount: p.get('am'), note: p.get('tn'), raw }
    }
  } catch {
    /* not a URL */
  }
  const id = raw.toLowerCase()
  if (/^[a-z0-9._-]+@kite$/.test(id)) return { kind: 'kitepay', to: id, name: null }
  return null
}

function Camera({ onResult, onError }) {
  useEffect(() => {
    let scanner = null
    let running = false
    let done = false

    // Small delay so React's dev double-mount doesn't start the camera twice
    const timer = setTimeout(async () => {
      scanner = new Html5Qrcode('qr-reader')
      const onScan = (text) => {
        if (done) return
        const result = parseQr(text)
        if (!result) {
          onError("This QR isn't a payment code.")
          return
        }
        done = true
        scanner.stop().catch(() => {}).finally(() => {
          running = false
          onResult(result)
        })
      }
      const config = { fps: 10 } // no qrbox: scan the whole camera view
      try {
        await scanner.start({ facingMode: 'environment' }, config, onScan, () => {})
        running = true
      } catch {
        try {
          await scanner.start({ facingMode: 'user' }, config, onScan, () => {})
          running = true
        } catch {
          onError('Camera not available. Allow camera access, or upload a QR image below.')
        }
      }
    }, 60)

    return () => {
      clearTimeout(timer)
      done = true
      if (scanner && running) scanner.stop().catch(() => {})
    }
  }, [onResult, onError])

  return (
    <div className="relative overflow-hidden rounded-3xl bg-black">
      <div id="qr-reader" className="aspect-square w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover" />
      {/* Corner frame */}
      <div className="pointer-events-none absolute inset-10">
        <span className="absolute top-0 left-0 h-8 w-8 rounded-tl-2xl border-t-4 border-l-4 border-teal" />
        <span className="absolute top-0 right-0 h-8 w-8 rounded-tr-2xl border-t-4 border-r-4 border-teal" />
        <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-2xl border-b-4 border-l-4 border-kite" />
        <span className="absolute right-0 bottom-0 h-8 w-8 rounded-br-2xl border-r-4 border-b-4 border-kite" />
      </div>
    </div>
  )
}

export default function Scan() {
  const navigate = useNavigate()
  const [target, setTarget] = useState(null) // { kind: 'kitepay' | 'upi', ... }
  const [error, setError] = useState('')
  const [manualId, setManualId] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [paid, setPaid] = useState(null)
  const [idemKey] = useState(() => crypto.randomUUID())

  const onResult = useCallback(
    (t) => {
      setError('')
      if (t.kind === 'verify') {
        navigate(`/verify?p=${encodeURIComponent(t.raw)}`) // 🔏 Proof-of-Pay check
        return
      }
      setTarget(t)
    },
    [navigate]
  )
  const onError = useCallback((msg) => setError(msg), [])

  async function onFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const fileScanner = new Html5Qrcode('qr-file')
      const text = await fileScanner.scanFile(file, false)
      fileScanner.clear()
      const t = parseQr(text)
      t ? onResult(t) : setError("This QR isn't a payment code.")
    } catch {
      setError("Couldn't find a QR code in that image.")
    }
  }

  function useManual(e) {
    e.preventDefault()
    const t = parseQr(manualId)
    t ? onResult(t) : setError('Enter a KitePay ID like amma@kite')
  }

  async function pay(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(
        '/payments/send',
        { toKitepayId: target.to, amount: Number(amount), note: note || undefined },
        { headers: { 'Idempotency-Key': idemKey } }
      )
      setPaid(data) // 🎉 SuccessScreen plays the Kite Rise sound
    } catch (err) {
      setError(errorMessage(err))
      playPaymentFailed()
    } finally {
      setBusy(false)
    }
  }

  // ✅ Paid: 🎉 celebration
  if (paid) {
    return (
      <SuccessScreen
        amount={amount}
        name={target.name || target.to}
        to={target.to}
        refId={paid.referenceId}
        note={note}
        onDone={() => navigate('/')}
      />
    )
  }

  // 🏪 A UPI shop QR: show the details and hand off to a UPI app
  if (target?.kind === 'upi') {
    return (
      <div className="px-4 pb-10">
        <PageHeader title="UPI shop QR" onBack={() => setTarget(null)} />
        <div className="mt-2 flex flex-col items-center gap-2 rounded-3xl bg-card p-6 text-center shadow-sm">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-kite/20 text-kite">
            <Store size={28} />
          </span>
          <p className="mt-2 text-lg font-semibold">{target.name}</p>
          <p className="text-sm text-muted">{target.vpa}</p>
          {target.amount && <p className="mt-2 text-3xl font-bold">{inr(target.amount)}</p>}
          {target.note && <p className="text-sm text-muted">“{target.note}”</p>}
        </div>

        <div className="mt-4 flex gap-3 rounded-2xl bg-kite/10 p-4 text-sm leading-relaxed">
          <Info size={18} className="mt-0.5 shrink-0 text-kite" />
          <p>
            This is a <b>UPI</b> QR. KitePay is a demo wallet, so it can't send real money over UPI yet (that needs an
            NPCI licence). You can pay this shop in your UPI app, with the details already filled in.
          </p>
        </div>

        <a
          href={target.raw}
          className="mt-5 flex h-14 items-center justify-center gap-2 rounded-full bg-teal text-lg font-semibold text-ink"
        >
          <ExternalLink size={20} /> Open in UPI app
        </a>
        <p className="mt-2 text-center text-xs text-muted">Works on phones with GPay, PhonePe, Paytm or BHIM installed</p>

        <button onClick={() => setTarget(null)} className="mt-4 h-12 w-full rounded-full bg-card font-medium shadow-sm hover:bg-card2">
          Scan again
        </button>
      </div>
    )
  }

  // 💸 A KitePay QR: pay instantly
  if (target?.kind === 'kitepay') {
    const name = target.name || target.to
    return (
      <div className="px-4 pb-10">
        <PageHeader title="Pay" onBack={() => setTarget(null)} />
        <form onSubmit={pay} className="mt-2 space-y-5">
          <div className="flex flex-col items-center gap-2 rounded-3xl bg-card p-6 text-center shadow-sm">
            <span className="flex h-16 w-16 rotate-45 items-center justify-center rounded-2xl bg-teal/20">
              <span className="-rotate-45 text-2xl font-bold text-teal">{name[0].toUpperCase()}</span>
            </span>
            <p className="mt-3 text-lg font-semibold">{name}</p>
            <p className="text-sm text-teal">{target.to}</p>
          </div>

          <label className="block">
            <span className="text-sm text-muted">Amount (₹)</span>
            <input
              type="number"
              min="1"
              max="100000"
              step="0.01"
              required
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mt-1 h-16 w-full rounded-2xl bg-card px-4 text-3xl font-bold outline-none focus:ring-1 focus:ring-teal"
              placeholder="0"
            />
          </label>
          <label className="block">
            <span className="text-sm text-muted">Note (optional)</span>
            <input
              value={note}
              maxLength={100}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 h-12 w-full rounded-2xl bg-card px-4 outline-none focus:ring-1 focus:ring-teal"
              placeholder="Chai, rent…"
            />
          </label>

          {error && <p className="rounded-2xl bg-red-500/10 p-4 text-sm text-red-400">{error}</p>}

          <button disabled={busy || !amount} className="h-14 w-full rounded-full bg-teal text-lg font-semibold text-ink disabled:opacity-50">
            {busy ? 'Paying…' : `Pay ${amount ? inr(amount) : ''}`}
          </button>
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
            <ShieldCheck size={14} /> Checked by KiteGuard before money moves
          </p>
        </form>
      </div>
    )
  }

  // 📷 Scanning
  return (
    <div className="px-4 pb-10">
      <PageHeader title="Scan & Pay" />
      <Camera onResult={onResult} onError={onError} />
      <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-muted">
        <ScanLine size={16} /> Scan a KitePay, UPI or receipt QR
      </p>

      {error && <p className="mt-4 rounded-2xl bg-red-500/10 p-4 text-sm text-red-400">{error}</p>}

      <label className="mt-5 flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-card font-medium shadow-sm hover:bg-card2">
        <ImageUp size={20} /> Upload QR image
        <input type="file" accept="image/*" onChange={onFile} className="hidden" />
      </label>
      <div id="qr-file" className="hidden" />

      <form onSubmit={useManual} className="mt-4 flex gap-2">
        <input
          value={manualId}
          onChange={(e) => setManualId(e.target.value)}
          placeholder="Or type a KitePay ID (amma@kite)"
          className="h-12 min-w-0 flex-1 rounded-full bg-card px-4 text-sm shadow-sm outline-none focus:ring-1 focus:ring-teal"
        />
        <button className="h-12 rounded-full bg-teal px-5 font-semibold text-ink">Go</button>
      </form>
    </div>
  )
}