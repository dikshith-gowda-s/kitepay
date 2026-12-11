import { useEffect, useState } from 'react'
import { Landmark, Plus, Trash2, Info, Wallet, CheckCircle2 } from 'lucide-react'
import api, { errorMessage, inr } from '../api'
import { useAuth } from '../AuthContext'
import PageHeader from '../components/PageHeader'
import { playPaymentSuccess, playPaymentFailed } from '../sounds'

const BANKS = [
  'State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank',
  'Bank of Baroda', 'Canara Bank', 'Punjab National Bank', 'Union Bank of India', 'Yes Bank',
]
const QUICK = [500, 1000, 2000, 5000]
const input = 'h-12 w-full rounded-xl border border-card2 bg-card px-4 outline-none focus:border-teal'

export default function Banks() {
  const { user, refreshUser } = useAuth()
  const [banks, setBanks] = useState([])
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ bankName: BANKS[0], holderName: user.fullName, accountNumber: '', ifsc: '' })
  const [bankId, setBankId] = useState(null)
  const [amount, setAmount] = useState('1000')
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const [busy, setBusy] = useState(false)

  function load() {
    api.get('/banks').then((res) => {
      setBanks(res.data)
      setBankId((cur) => cur ?? (res.data.find((b) => b.primary) ?? res.data[0])?.id ?? null)
      if (res.data.length === 0) setShowAdd(true)
    })
  }
  useEffect(load, [])

  async function link(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api.post('/banks', { ...form, ifsc: form.ifsc.toUpperCase() })
      setForm({ ...form, accountNumber: '', ifsc: '' })
      setShowAdd(false)
      load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove(b) {
    if (!window.confirm(`Remove ${b.bankName} ••${b.last4}?`)) return
    await api.delete(`/banks/${b.id}`)
    if (bankId === b.id) setBankId(null)
    load()
  }

  async function topup(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setDone('')
    try {
      const { data } = await api.post('/wallet/topup', { bankId, amount: Number(amount) })
      setDone(`${inr(data.amount)} added from ${data.bankName} ••${data.last4}`)
      playPaymentSuccess()
      refreshUser()
    } catch (err) {
      setError(errorMessage(err))
      playPaymentFailed()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5 px-4 pb-10">
      <PageHeader title="Bank accounts" />

      <div className="flex gap-3 rounded-2xl bg-kite/10 p-4 text-sm leading-relaxed">
        <Info size={18} className="mt-0.5 shrink-0 text-kite" />
        <p>Demo banking: no real bank is connected and only test money moves. KitePay stores just the <b>last 4 digits</b> of your account number.</p>
      </div>

      {/* Add money */}
      {banks.length > 0 && (
        <form onSubmit={topup} className="space-y-4 rounded-3xl bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 font-semibold"><Wallet size={18} className="text-teal" /> Add money to wallet</p>
            <p className="text-sm text-muted">Balance {inr(user.balance)}</p>
          </div>
          <select value={bankId ?? ''} onChange={(e) => setBankId(Number(e.target.value))} className={input}>
            {banks.map((b) => (
              <option key={b.id} value={b.id}>{b.bankName} ••{b.last4}</option>
            ))}
          </select>
          <input type="number" min="1" max="50000" required value={amount} onChange={(e) => setAmount(e.target.value)}
            className="h-14 w-full rounded-xl border border-card2 bg-page px-4 text-2xl font-bold outline-none focus:border-teal" />
          <div className="flex gap-2">
            {QUICK.map((q) => (
              <button type="button" key={q} onClick={() => setAmount(String(q))}
                className={`flex-1 rounded-full py-2 text-sm ${Number(amount) === q ? 'bg-teal/20 font-semibold text-teal' : 'bg-card2'}`}>
                ₹{q.toLocaleString('en-IN')}
              </button>
            ))}
          </div>
          {done && <p className="flex items-center gap-2 rounded-xl bg-teal/10 px-3 py-2 text-sm text-teal"><CheckCircle2 size={16} /> {done}</p>}
          <button disabled={busy || !bankId} className="h-12 w-full rounded-full bg-teal font-semibold text-ink disabled:opacity-50">
            {busy ? 'Adding…' : `Add ${amount ? inr(amount) : ''}`}
          </button>
        </form>
      )}

      {/* Linked banks */}
      <section className="space-y-2">
        {banks.map((b) => (
          <div key={b.id} className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-sm">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal/15 text-teal"><Landmark size={20} /></span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{b.bankName} <span className="text-muted">••{b.last4}</span></p>
              <p className="text-xs text-muted">{b.holderName} · {b.ifsc}</p>
            </div>
            {b.primary && <span className="rounded-full bg-teal/15 px-2 py-1 text-xs font-medium text-teal">Primary</span>}
            <button onClick={() => remove(b)} aria-label={`Remove ${b.bankName}`} className="rounded-full p-2 text-muted hover:bg-card2 hover:text-red-400">
              <Trash2 size={18} />
            </button>
          </div>
        ))}
      </section>

      {/* Link a bank */}
      {showAdd ? (
        <form onSubmit={link} className="space-y-3 rounded-3xl bg-card p-5 shadow-sm">
          <p className="font-semibold">Link a bank account</p>
          <select value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} className={input}>
            {BANKS.map((b) => <option key={b}>{b}</option>)}
          </select>
          <input required placeholder="Account holder name" value={form.holderName}
            onChange={(e) => setForm({ ...form, holderName: e.target.value })} className={input} />
          <input required inputMode="numeric" placeholder="Account number (9–18 digits)" value={form.accountNumber}
            onChange={(e) => setForm({ ...form, accountNumber: e.target.value.replace(/\D/g, '') })} className={input} />
          <input required placeholder="IFSC (e.g. HDFC0001234)" value={form.ifsc} maxLength={11}
            onChange={(e) => setForm({ ...form, ifsc: e.target.value.toUpperCase() })} className={input} />
          {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
          <div className="flex gap-2">
            {banks.length > 0 && (
              <button type="button" onClick={() => setShowAdd(false)} className="h-12 flex-1 rounded-full bg-card2 font-medium">Cancel</button>
            )}
            <button disabled={busy} className="h-12 flex-1 rounded-full bg-teal font-semibold text-ink disabled:opacity-50">
              {busy ? 'Linking…' : 'Link bank'}
            </button>
          </div>
        </form>
      ) : (
        <>
          {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
          <button onClick={() => setShowAdd(true)} className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-dashed border-muted/50 font-medium text-muted hover:border-teal hover:text-teal">
            <Plus size={18} /> Link another bank
          </button>
        </>
      )}
    </div>
  )
}