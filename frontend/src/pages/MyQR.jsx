import { useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { Copy, Check, ScanLine, ShieldCheck } from 'lucide-react'
import { useAuth } from '../AuthContext'
import PageHeader from '../components/PageHeader'
import Kite from '../components/Kite'

export default function MyQR() {
  const { user } = useAuth()
  const [copied, setCopied] = useState(false)
  const payload = `kitepay://pay?to=${encodeURIComponent(user.kitepayId)}&name=${encodeURIComponent(user.fullName)}`

  async function copyId() {
    try {
      await navigator.clipboard.writeText(user.kitepayId)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="px-4 pb-10">
      <PageHeader title="My QR" />

      <section className="mt-2 rounded-3xl bg-card p-6 text-center shadow-sm">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-kite text-2xl font-bold text-ink">
          {user.fullName[0]}
        </span>
        <p className="mt-3 text-lg font-semibold">{user.fullName}</p>
        <button onClick={copyId} className="mx-auto mt-1 flex items-center gap-1.5 text-sm text-teal">
          {user.kitepayId} {copied ? <Check size={14} /> : <Copy size={14} />}
        </button>

        <div className="relative mx-auto mt-6 w-fit rounded-3xl p-4 shadow-xl" style={{ background: '#ffffff' }}>
          <QRCodeSVG value={payload} size={220} level="H" fgColor="#0E1116" bgColor="#FFFFFF" />
          <span
            className="absolute top-1/2 left-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-2xl shadow"
            style={{ background: '#ffffff' }}
          >
            <Kite className="h-11 w-7" />
          </span>
        </div>

        <p className="mt-5 text-sm text-muted">Scan with KitePay to pay {user.fullName.split(' ')[0]}</p>
        <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted">
          <ShieldCheck size={14} /> Every payment is checked by KiteGuard
        </p>
      </section>

      <Link to="/scan" className="mt-5 flex h-12 items-center justify-center gap-2 rounded-full bg-teal font-semibold text-ink">
        <ScanLine size={20} /> Scan a QR to pay
      </Link>
    </div>
  )
}