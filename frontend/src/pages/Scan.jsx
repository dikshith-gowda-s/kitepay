import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Html5Qrcode } from 'html5-qrcode'
import { ImageUp, ShieldCheck, CheckCircle2, ScanLine } from 'lucide-react'
import api, { errorMessage, inr } from '../api'
import PageHeader from '../components/PageHeader'
import { playPaymentSuccess, playPaymentFailed } from '../sounds'

/** Read a KitePay QR: "kitepay://pay?to=amma@kite&name=Amma%20Gowda", or a plain "amma@kite" */
function parseKitePayQr(text) {
  try {
    const url = new URL(text)
    if (url.protocol === 'kitepay:' && url.searchParams.get('to')) {
      return { to: url.searchParams.get('to').toLowerCase(), name: url.searchParams.get('name') }
    }
  } catch {
    /* not a URL */
  }
  const id = text.trim().toLowerCase()
  if (/^[a-z0-9._-]+@kite$/.test(id)) return { to: id, name: null }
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
        const target = parseKitePayQr(text)
        if (!target) {
          onError("That QR isn't a KitePay code.")
          return
        }
        done = true
        scanner.stop().catch(() => {}).finally(() => {
          running = false
          onResult(target)
        })
      }
      const config = { fps: 10, qrbox: { width: 220, height: 220 } }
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
  const [target, setTarget] = useState(null) // { to, name }
  const [error, setError] = useState('')
  const [manualId, setManualId] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [paid, setPaid] = useState(null)
  const [idemKey] = useState(() => crypto.randomUUID())

  const onResult = useCallback((t) => {
    setError('')
    setTarget(t)
  }, [])
  const onError = useCallback((msg) => setError(msg), [])

  async function onFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const fileScanner = new Html5Qrcode('qr-file')
      const text = await fileScanner.scanFile(file, false)
      fileScanner.clear()
      const t = parseKitePayQr(text)
      t ? onResult(t) : setError("That QR isn't a KitePay code.")
    } catch {
      setError("Couldn't find a QR code in that image.")
    }
  }

  function useManual(e) {
    e.preventDefault()
    const t = parseKitePayQr(manualId)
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
      setPaid(data)
      playPaymentSuccess()
    } catch (err) {
      setError(errorMessage(err))
      playPaymentFailed()
    } finally {
      setBusy(false)
    }
  }

  const name = target?.name || target?.to

  // ✅ Paid
  if (paid) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <CheckCircle2 size={72} className="text-teal" />
        <p className="text-3xl font-bold">{inr(amount)}</p>
        <p className="text-muted">sent to <span className="font-semibold text-white">{name}</span></p>
        <p className="text-xs text-muted">Ref {paid.referenceId}</p>
        <div className="mt-6 flex w-full gap-3">
          <button onClick={() => navigate('/')} className="h-12 flex-1 rounded-full bg-teal font-semibold text-ink">Done</button>
          <button onClick={() => window.location.reload()} className="h-12 flex-1 rounded-full bg-card font-semibold">Scan again</button>
        </div>
      </div>
    )
  }

  // 💸 Pay the scanned person
  if (target) {
    return (
      <div className="px-4 pb-10">
        <PageHeader title="Pay" onBack={() => setTarget(null)} />
        <form onSubmit={pay} className="mt-2 space-y-5">
          <div className="flex flex-col items-center gap-2 rounded-3xl bg-card p-6 text-center">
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

          {error && <p className="rounded-2xl bg-red-500/10 p-4 text-sm text-red-300">{error}</p>}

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
        <ScanLine size={16} /> Point at a KitePay QR code
      </p>

      {error && <p className="mt-4 rounded-2xl bg-red-500/10 p-4 text-sm text-red-300">{error}</p>}

      <label className="mt-5 flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-card font-medium hover:bg-card2">
        <ImageUp size={20} /> Upload QR image
        <input type="file" accept="image/*" onChange={onFile} className="hidden" />
      </label>
      <div id="qr-file" className="hidden" />

      <form onSubmit={useManual} className="mt-4 flex gap-2">
        <input
          value={manualId}
          onChange={(e) => setManualId(e.target.value)}
          placeholder="Or type a KitePay ID (amma@kite)"
          className="h-12 min-w-0 flex-1 rounded-full bg-card px-4 text-sm outline-none focus:ring-1 focus:ring-teal"
        />
        <button className="h-12 rounded-full bg-teal px-5 font-semibold text-ink">Go</button>
      </form>
    </div>
  )
}