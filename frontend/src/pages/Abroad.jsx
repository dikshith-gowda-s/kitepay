import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { errorMessage, inr } from '../api'
import { useAuth } from '../AuthContext'
import Field from '../components/Field'
import PageHeader from '../components/PageHeader'
import Row from '../components/Row'
import SuccessScreen from '../components/SuccessScreen'
import { playPaymentFailed } from '../sounds'

const DESTINATIONS = [
  { currency: 'USD', country: 'US', label: 'USA' },
  { currency: 'GBP', country: 'GB', label: 'UK' },
  { currency: 'EUR', country: 'DE', label: 'Europe' },
  { currency: 'CAD', country: 'CA', label: 'Canada' },
  { currency: 'AUD', country: 'AU', label: 'Australia' },
  { currency: 'SGD', country: 'SG', label: 'Singapore' },
]
const PURPOSES = ['Family support', 'Education fees', 'Gift', 'Medical', 'Travel']
const SPEEDS = [
  ['EXPRESS', 'Express', 'Minutes · ₹199 fee'],
  ['ECONOMY', 'Economy', '1-2 days · No fee'],
]

export default function Abroad() {
  const navigate = useNavigate()
  const { user, refreshUser } = useAuth()
  const [dest, setDest] = useState(DESTINATIONS[0])
  const [amount, setAmount] = useState('5000')
  const [speed, setSpeed] = useState('EXPRESS')
  const [quote, setQuote] = useState(null)
  const [quoteError, setQuoteError] = useState('')
  const [step, setStep] = useState('amount') // amount | recipient | done
  const [recipient, setRecipient] = useState({ recipientName: '', recipientBank: '', accountNumber: '', purpose: PURPOSES[0] })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(null)
  const [idemKey] = useState(() => crypto.randomUUID())
  const setR = (key) => (v) => setRecipient({ ...recipient, [key]: v })

  // Get a fresh live quote 400 ms after the user stops typing (debounce)
  useEffect(() => {
    if (step === 'done') return
    setQuote(null)
    setQuoteError('')
    const value = Number(amount)
    if (!value || value < 500) {
      setQuoteError('Minimum is ₹500')
      return
    }
    const timer = setTimeout(() => {
      api
        .get('/international/quote', { params: { currency: dest.currency, amount: value, speed } })
        .then((res) => setQuote(res.data))
        .catch((err) => setQuoteError(errorMessage(err)))
    }, 400)
    return () => clearTimeout(timer)
  }, [dest, amount, speed])

  const canContinue = quote && Number(quote.totalDebit) <= Number(user.balance)

  const send = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(
        '/international/send',
        { toCurrency: dest.currency, amount: Number(amount), speed, recipientCountry: dest.country, ...recipient },
        { headers: { 'Idempotency-Key': idemKey } }
      )
      setSent({ referenceId: data.referenceId, receive: `${quote.receiveAmount} ${dest.currency}`, total: quote.totalDebit })
      setStep('done')
      refreshUser()
    } catch (err) {
      setError(errorMessage(err))
      playPaymentFailed()
    } finally {
      setBusy(false)
    }
  }

  // 🎉 Sent: celebrate, then track
  if (step === 'done') {
    return (
      <SuccessScreen
        title="Transfer started 🌍"
        amount={sent.total}
        name={recipient.recipientName}
        to={`${sent.receive} · ${dest.label}`}
        refId={sent.referenceId}
        note={recipient.purpose}
        doneLabel="Track transfer"
        onDone={() => navigate(`/track/${sent.referenceId}`)}
      />
    )
  }

  if (step === 'recipient') {
    return (
      <form onSubmit={send} className="space-y-4 px-4 pb-8">
        <PageHeader title="Recipient details" onBack={() => setStep('amount')} />
        <p className="text-sm text-muted">
          Sending <span className="font-semibold text-kite">{quote.receiveAmount} {dest.currency}</span> to {dest.label}
        </p>
        <Field label="Recipient's full name" value={recipient.recipientName} onChange={setR('recipientName')} />
        <Field label="Bank name" value={recipient.recipientBank} onChange={setR('recipientBank')} placeholder="e.g. Chase Bank" />
        <Field label="Account number" inputMode="numeric" value={recipient.accountNumber} onChange={setR('accountNumber')} placeholder="6 to 20 digits" />
        <label className="block">
          <span className="mb-1 block text-sm text-muted">Purpose of transfer (required by RBI)</span>
          <select
            value={recipient.purpose}
            onChange={(e) => setR('purpose')(e.target.value)}
            className="h-12 w-full rounded-xl border border-card2 bg-card px-4 outline-none focus:border-teal"
          >
            {PURPOSES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <p className="rounded-xl bg-teal/10 px-3 py-2 text-sm text-teal">🛡️ KiteGuard checks every transfer for fraud.</p>
        {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
        <button disabled={busy} className="h-12 w-full rounded-full bg-teal font-semibold text-ink disabled:opacity-60">
          {busy ? 'Sending…' : `Pay ${inr(quote.totalDebit)}`}
        </button>
      </form>
    )
  }

  return (
    <div className="space-y-5 px-4 pb-8">
      <PageHeader title="Send abroad" />

      <div>
        <p className="mb-2 text-sm text-muted">Sending to</p>
        <div className="flex flex-wrap gap-2">
          {DESTINATIONS.map((d) => (
            <button
              key={d.currency}
              onClick={() => setDest(d)}
              className={`rounded-full px-4 py-2 text-sm ${
                dest.currency === d.currency ? 'bg-kite/20 font-semibold text-kite' : 'bg-card text-muted shadow-sm'
              }`}
            >
              {d.label} · {d.currency}
            </button>
          ))}
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl bg-card shadow-sm">
        <label className="block p-4">
          <span className="text-sm text-muted">You send (INR)</span>
          <input
            type="number"
            min="500"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="mt-1 w-full bg-transparent text-3xl font-bold outline-none"
          />
        </label>
        <div className="border-y border-card2 px-4 py-2 text-xs text-muted">
          {quote ? `1 INR = ${quote.kitepayRate} ${dest.currency} · live rate` : quoteError || 'Fetching live rate…'}
        </div>
        <div className="p-4">
          <span className="text-sm text-muted">They receive</span>
          <p className="mt-1 text-3xl font-bold text-kite">{quote ? `${quote.receiveAmount} ${dest.currency}` : '—'}</p>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        {SPEEDS.map(([value, label, sub]) => (
          <button
            key={value}
            onClick={() => setSpeed(value)}
            className={`rounded-2xl border p-4 text-left ${speed === value ? 'border-teal bg-teal/10' : 'border-card2 bg-card shadow-sm'}`}
          >
            <p className="font-semibold">{label}</p>
            <p className="text-xs text-muted">{sub}</p>
          </button>
        ))}
      </div>

      {quote && (
        <section className="rounded-2xl bg-card p-4 text-sm shadow-sm">
          <Row label="Fee" value={inr(quote.fee)} />
          <Row label="Total from wallet" value={inr(quote.totalDebit)} bold />
          <Row label="Arrives" value={quote.estimatedDelivery} />
        </section>
      )}
      {quote && !canContinue && <p className="text-sm text-red-400">Not enough balance ({inr(user.balance)})</p>}

      <button
        disabled={!canContinue}
        onClick={() => setStep('recipient')}
        className="h-12 w-full rounded-full bg-teal font-semibold text-ink disabled:opacity-40"
      >
        Continue
      </button>
    </div>
  )
}