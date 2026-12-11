import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import api, { errorMessage, inr } from '../api'
import { useAuth } from '../AuthContext'
import Field from '../components/Field'
import PageHeader from '../components/PageHeader'
import Row from '../components/Row'
import SuccessScreen from '../components/SuccessScreen'
import { playPaymentFailed } from '../sounds'

export default function Send() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { user, refreshUser } = useAuth()
  const [form, setForm] = useState({ toKitepayId: params.get('to') ?? '', amount: '', note: '' })
  const [step, setStep] = useState('form') // form | confirm | done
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
      playPaymentFailed()
    } finally {
      setBusy(false)
    }
  }

  // 🎉 Paid
  if (step === 'done') {
    return (
      <SuccessScreen
        amount={result.amount}
        name={result.counterpartyName}
        to={result.counterpartyKitepayId}
        refId={result.referenceId}
        note={form.note}
        onDone={() => navigate('/')}
      />
    )
  }

  if (step === 'confirm') {
    return (
      <div className="space-y-5 px-4 pb-8">
        <PageHeader title="Confirm payment" onBack={() => setStep('form')} />
        <section className="rounded-2xl bg-card p-5 text-sm shadow-sm">
          <Row label="To" value={form.toKitepayId} />
          <Row label="Amount" value={inr(form.amount)} bold />
          {form.note && <Row label="Note" value={form.note} />}
        </section>
        <p className="rounded-xl bg-teal/10 px-3 py-2 text-sm text-teal">🛡️ KiteGuard checks this payment before money moves.</p>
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
      {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
      <button className="h-12 w-full rounded-full bg-teal font-semibold text-ink">Continue</button>
    </form>
  )
}