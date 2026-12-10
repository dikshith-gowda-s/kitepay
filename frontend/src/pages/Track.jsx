import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { errorMessage, inr } from '../api'
import PageHeader from '../components/PageHeader'
import Row from '../components/Row'

export default function Track() {
  const { ref } = useParams()
  const [t, setT] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = () =>
      api.get(`/international/transfers/${ref}`)
        .then((res) => setT(res.data))
        .catch((err) => setError(errorMessage(err)))
    load()
    const timer = setInterval(load, 10000)   // polling: refresh every 10 s
    return () => clearInterval(timer)
  }, [ref])

  if (error) {
    return (
      <div className="px-4">
        <PageHeader title="Transfer" />
        <p className="text-red-300">{error}</p>
      </div>
    )
  }
  if (!t) return <div className="p-8 text-muted">Loading…</div>

  const delivered = t.currentStatus === 'Delivered'

  return (
    <div className="space-y-5 px-4 pb-8">
      <PageHeader title="Transfer status" />

      <div className="text-center">
        <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full text-3xl font-bold text-ink ${delivered ? 'bg-teal' : 'bg-kite'}`}>
          {delivered ? '✓' : '→'}
        </div>
        <h2 className="mt-3 text-2xl font-bold">{inr(t.totalDebit)} sent</h2>
        <p className="text-muted">
          {t.recipientName} receives <span className="font-semibold text-kite">{t.receiveAmount} {t.toCurrency}</span>
        </p>
        <p className="mt-1 text-xs text-muted">Ref {t.referenceId}</p>
      </div>

      <section className="rounded-2xl bg-card p-4">
        <h3 className="mb-3 font-semibold">Live tracking</h3>
        <ol>
          {t.timeline.map((s, i) => (
            <li key={s.name} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span className={`h-5 w-5 rounded-full border-2 ${s.done ? 'border-teal bg-teal' : 'border-card2'}`} />
                {i < t.timeline.length - 1 && (
                  <span className={`w-0.5 flex-1 ${s.done ? 'bg-teal' : 'bg-card2'}`} style={{ minHeight: 24 }} />
                )}
              </div>
              <p className={`pb-4 text-sm ${s.done ? 'font-medium' : 'text-muted'}`}>{s.name}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl bg-card p-4 text-sm">
        <Row label="Bank" value={`${t.recipientBank} ••${t.accountLast4}`} />
        <Row label="Rate" value={`1 INR = ${t.rate} ${t.toCurrency}`} />
        <Row label="Fee" value={inr(t.fee)} />
        <Row label="Speed" value={t.speed === 'EXPRESS' ? 'Express' : 'Economy'} />
        <Row label="Purpose" value={t.purpose} />
      </section>

      <Link to="/" className="flex h-12 items-center justify-center rounded-full bg-teal font-semibold text-ink">Done</Link>
    </div>
  )
}