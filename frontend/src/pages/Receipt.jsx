import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { ShieldCheck, FlaskConical, Lock, Copy, Check } from 'lucide-react'
import api, { errorMessage, inr } from '../api'
import PageHeader from '../components/PageHeader'
import Kite from '../components/Kite'

/** UTR-format 12-digit reference. DEMO: real UTRs are issued only by NPCI/banks for UPI payments */
function demoUtr(ref) {
  let h = 7n
  for (const c of ref) h = (h * 131n + BigInt(c.charCodeAt(0))) % 1000000000000n
  return String(h).padStart(12, '0')
}

function IdRow({ label, value, note }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* ignore */
    }
  }
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-muted">
        {label}
        {note && <span className="ml-1 rounded bg-kite/15 px-1.5 py-0.5 text-[10px] font-semibold text-kite">{note}</span>}
      </span>
      <button onClick={copy} className="flex items-center gap-1.5 font-mono text-sm font-medium">
        {value} {copied ? <Check size={14} className="text-teal" /> : <Copy size={14} className="text-muted" />}
      </button>
    </div>
  )
}

export default function Receipt() {
  const { ref } = useParams()
  const [receipt, setReceipt] = useState(null)
  const [error, setError] = useState('')
  const [forged, setForged] = useState(false)

  useEffect(() => {
    api.get(`/receipts/${ref}`).then((res) => setReceipt(res.data)).catch((err) => setError(errorMessage(err)))
  }, [ref])

  if (error) {
    return (
      <div className="px-4">
        <PageHeader title="Receipt" />
        <p className="rounded-2xl bg-red-500/10 p-4 text-sm text-red-400">{error}</p>
      </div>
    )
  }
  if (!receipt) return <div className="p-8 text-muted">Loading receipt…</div>

  // 🧪 Demo only: the same QR with the amount changed ×10, to show a forgery being caught
  const qr = forged
    ? receipt.qr.replace(/([?&]a=)[^&]+/, (_, p) => `${p}${(Number(receipt.amount) * 10).toFixed(2)}`)
    : receipt.qr
  const paidAt = new Date(receipt.paidAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

  return (
    <div className="space-y-5 px-4 pb-10">
      <PageHeader title="Proof-of-Pay receipt" />

      <section className="rounded-3xl bg-card p-6 shadow-sm">
        <div className="flex items-center justify-center gap-2 text-sm font-semibold">
          <Kite className="h-7 w-4" /> Kite<span className="-ml-2 text-teal">Pay</span> receipt
        </div>
        <p className="mt-4 text-center text-4xl font-bold tracking-tight">{inr(forged ? receipt.amount * 10 : receipt.amount)}</p>
        <p className="mt-1 text-center text-sm font-medium text-teal">✓ Paid successfully</p>

        <div className="mt-5 divide-y divide-card2 rounded-2xl bg-page px-4 text-sm">
          <div className="flex justify-between gap-3 py-2">
            <span className="text-muted">From</span>
            <span className="text-right"><b>{receipt.fromName}</b><br /><span className="text-muted">{receipt.fromKitepayId}</span></span>
          </div>
          <div className="flex justify-between gap-3 py-2">
            <span className="text-muted">To</span>
            <span className="text-right"><b>{receipt.toName}</b><br /><span className="text-muted">{receipt.toKitepayId}</span></span>
          </div>
          <div className="flex justify-between gap-3 py-2">
            <span className="text-muted">Date & time</span>
            <b>{paidAt}</b>
          </div>
          <IdRow label="KitePay Txn ID" value={receipt.referenceId} />
          <IdRow label="UPI Ref (UTR)" value={demoUtr(receipt.referenceId)} note="DEMO" />
        </div>

        <div className={`relative mx-auto mt-6 w-fit rounded-3xl p-4 shadow-xl ${forged ? 'ring-4 ring-red-500' : ''}`} style={{ background: '#ffffff' }}>
          <QRCodeSVG value={qr} size={200} level="M" fgColor="#0E1116" bgColor="#FFFFFF" />
        </div>
        {forged ? (
          <p className="mt-3 text-center text-sm font-semibold text-red-400">🧪 DEMO: forged copy (amount edited)</p>
        ) : (
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
            <Lock size={14} /> Signed with HMAC-SHA256 · any edit breaks the signature
          </p>
        )}
        <p className="mt-2 text-center text-[11px] text-muted">
          UPI Ref is a demo: real UTRs are issued only by NPCI/banks for UPI payments.
        </p>
      </section>

      <div className="flex gap-3 rounded-2xl bg-teal/10 p-4 text-sm leading-relaxed">
        <ShieldCheck size={20} className="mt-0.5 shrink-0 text-teal" />
        <p>Show this QR instead of a screenshot. The receiver scans it with <b>KitePay → Scan</b> and instantly sees whether the payment is genuine.</p>
      </div>

      <button
        onClick={() => setForged((f) => !f)}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-dashed border-muted/50 text-sm font-medium text-muted hover:border-kite hover:text-kite"
      >
        <FlaskConical size={18} /> {forged ? 'Show the real receipt' : 'Demo: show a forged copy'}
      </button>
    </div>
  )
}