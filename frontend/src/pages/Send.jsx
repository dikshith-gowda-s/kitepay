import { useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage, inr } from '../api'
import { useAuth } from '../AuthContext'
import Field from '../components/Field'
import PageHeader from '../components/PageHeader'
import Row from '../components/Row'

export default function Send() {
  const { user, refreshUser } = useAuth()
  const [form, setForm] = useState({ toKitepayId: '', amount: '', note: '' })
  const [step, setStep] = useState('form')            // form | confirm | done
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [idemKey] = useState(() => crypto.randomUUID()) // one key per payment = no double charge
  const set = (key) => (v) => setForm({ ...form, [key]: v })

  const review = (e) => {
    e.preventDefault()
    setError('')
    if (Number(form.amount) > Number(user.balance)) return setError('Insufficient balance')
    setStep('confirm')
  }

  const pay = async () => {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(
        '/payments/send',
        { toKitepayId: form.toKitepayId.trim(), amount: Number(form.amount), note: form.note || null },
        { headers: { 'Idempotency-Key': idemKey } }
      )
      setResult(data)
      setStep('done')
      refreshUser()
    } catch (err) {
      setError(errorMessage(err))
      setStep('form')
    } finally {
      setBusy(false)
    }
  }

  if (step === 'done') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-teal text-3xl font-bold text-ink">✓</div>
        <h1 className="mt-4 text-2xl font-bold">{inr(result.amount)} sent</h1>
        <p className="text-muted">to {result.counterpartyName} ({result.counterpartyKitepayId})</p>
        <p className="mt-1 text-xs text-muted">Ref {result.referenceId}</p>
        <Link to="/" className="mt-8 flex h-12 w-full items-center justify-center rounded-full bg-teal font-semibold text-ink">Done</Link>
      </div>
    )
  }

  if (step === 'confirm') {
    return (
      <div className="space-y-5 px-4 pb-8">
        <PageHeader title="Confirm payment" onBack={() => setStep('form')} />
        <section className="rounded-2xl bg-card p-5 text-sm">
          <Row label="To" value={form.toKitepayId} />
          <Row label="Amount" value={inr(form.amount)} bold />
          {form.note && <Row label="Note" value={form.note} />}
        </section>
        <button onClick={pay} disabled={busy} className="h-12 w-full rounded-full bg-teal font-semibold text-ink disabled:opacity-60">
          {busy ? 'Paying…' : `Pay ${inr(form.amount)}`}
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={review} className="space-y-4 px-4 pb-8">
      <PageHeader title="Pay anyone" />
      <p className="text-sm text-muted">Balance: {inr(user.balance)}</p>
      <Field label="KitePay ID" value={form.toKitepayId} onChange={set('toKitepayId')} placeholder="e.g. amma@kite" />
      <Field label="Amount (₹)" type="number" min="1" step="0.01" value={form.amount} onChange={set('amount')} />
      <Field label="Note (optional)" required={false} value={form.note} onChange={set('note')} placeholder="Dinner, rent…" />
      {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
      <button className="h-12 w-full rounded-full bg-teal font-semibold text-ink">Continue</button>
    </form>
  )
}