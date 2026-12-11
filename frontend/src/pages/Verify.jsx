import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ShieldCheck, ShieldAlert, ShieldX, ScanLine } from 'lucide-react'
import api, { errorMessage, inr } from '../api'
import PageHeader from '../components/PageHeader'
import { playPaymentSuccess, playPaymentFailed } from '../sounds'

const LOOK = {
  GENUINE: { Icon: ShieldCheck, color: 'text-teal', bg: 'bg-teal/10', title: 'Genuine payment' },
  GENUINE_NOT_YOURS: { Icon: ShieldAlert, color: 'text-kite', bg: 'bg-kite/10', title: 'Real payment, but not to you' },
  FAKE: { Icon: ShieldX, color: 'text-red-400', bg: 'bg-red-500/10', title: 'Fake receipt' },
}

export default function Verify() {
  const [params] = useSearchParams()
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const checked = useRef(false)

  useEffect(() => {
    if (checked.current) return
    checked.current = true
    api
      .post('/receipts/verify', { payload: params.get('p') ?? '' })
      .then(({ data }) => {
        setResult(data)
        data.status === 'GENUINE' ? playPaymentSuccess() : playPaymentFailed()
      })
      .catch((err) => setError(errorMessage(err)))
  }, [params])

  const look = result && LOOK[result.status]

  return (
    <div className="space-y-5 px-4 pb-10">
      <PageHeader title="Proof-of-Pay check" />

      {error && <p className="rounded-2xl bg-red-500/10 p-4 text-sm text-red-400">{error}</p>}
      {!result && !error && <p className="p-8 text-center text-muted">Checking signature and ledger…</p>}

      {result && (
        <section className={`pop-in flex flex-col items-center rounded-3xl p-8 text-center ${look.bg}`}>
          <look.Icon size={72} className={look.color} />
          <h2 className={`mt-4 text-2xl font-bold ${look.color}`}>{look.title}</h2>
          <p className="mt-2 text-sm leading-relaxed">{result.message}</p>

          {result.amount != null && (
            <div className="mt-6 w-full space-y-2 rounded-2xl bg-card p-4 text-left text-sm shadow-sm">
              <div className="flex justify-between"><span className="text-muted">Amount</span><b>{inr(result.amount)}</b></div>
              <div className="flex justify-between"><span className="text-muted">From</span><b>{result.fromName}</b></div>
              <div className="flex justify-between"><span className="text-muted">To</span><b>{result.toName}</b></div>
              <div className="flex justify-between"><span className="text-muted">Ref</span><b>{result.referenceId}</b></div>
            </div>
          )}
        </section>
      )}

      <Link to="/scan" className="flex h-12 items-center justify-center gap-2 rounded-full bg-teal font-semibold text-ink">
        <ScanLine size={20} /> Scan another
      </Link>
    </div>
  )
}