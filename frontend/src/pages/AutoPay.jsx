import { useEffect, useState } from 'react'
import { Repeat, Plus, Play, Pause, Trash2, Zap, CheckCircle2, XCircle, Clock } from 'lucide-react'
import api, { errorMessage, inr } from '../api'
import PageHeader from '../components/PageHeader'
import { playPaymentSuccess, playPaymentFailed } from '../sounds'

const FREQS = [['DAILY', 'Daily'], ['WEEKLY', 'Weekly'], ['MONTHLY', 'Monthly']]
const when = (iso) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
const input = 'h-12 w-full rounded-xl border border-card2 bg-page px-4 outline-none focus:border-teal'

export default function AutoPay() {
  const [items, setItems] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ toKitepayId: '', amount: '', note: '', frequency: 'MONTHLY', startNow: true })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => api.get('/autopay').then((r) => setItems(r.data)).catch(() => {})

  useEffect(() => {
    load()
    const id = setInterval(load, 15000) // see the scheduler's work appear by itself
    return () => clearInterval(id)
  }, [])

  async function create(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api.post('/autopay', { ...form, amount: Number(form.amount) })
      setForm({ toKitepayId: '', amount: '', note: '', frequency: 'MONTHLY', startNow: true })
      setShowForm(false)
      load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function act(a, action) {
    setError('')
    try {
      if (action === 'delete') {
        if (!window.confirm(`Delete AutoPay to ${a.toName}?`)) return
        await api.delete(`/autopay/${a.id}`)
      } else {
        const { data } = await api.post(`/autopay/${a.id}/${action}`)
        if (action === 'run') data.lastStatus === 'SUCCESS' ? playPaymentSuccess() : playPaymentFailed()
      }
      load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div className="space-y-5 px-4 pb-10">
      <PageHeader title="AutoPay" />

      <div className="flex items-center gap-3 rounded-2xl bg-teal/10 p-4 text-sm">
        <Repeat size={20} className="shrink-0 text-teal" />
        <p>Set it once, KitePay pays on time. Every AutoPay is checked by 🛡️ KiteGuard and can never pay twice for the same cycle.</p>
      </div>

      {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}

      {items.length === 0 && !showForm && (
        <p className="py-6 text-center text-sm text-muted">No AutoPays yet. Try “₹500 to Amma every month”.</p>
      )}

      <section className="space-y-3">
        {items.map((a) => (
          <div key={a.id} className={`rounded-3xl bg-card p-5 shadow-sm ${a.active ? '' : 'opacity-60'}`}>
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 rotate-45 items-center justify-center rounded-xl bg-teal/20">
                <span className="-rotate-45 font-bold text-teal">{a.toName[0]}</span>
              </span>
              <div className="ml-1 min-w-0 flex-1">
                <p className="font-semibold">{a.toName}</p>
                <p className="text-xs text-muted">{a.toKitepayId}{a.note ? ` · ${a.note}` : ''}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold">{inr(a.amount)}</p>
                <p className="text-xs text-muted">{FREQS.find(([v]) => v === a.frequency)?.[1]}</p>
              </div>
            </div>

            <div className="mt-4 space-y-1 text-xs">
              <p className="flex items-center gap-1.5 text-muted">
                <Clock size={14} /> {a.active ? `Next payment ${when(a.nextRunAt)}` : 'Paused'}
              </p>
              {a.lastStatus && (
                <p className={`flex items-center gap-1.5 ${a.lastStatus === 'SUCCESS' ? 'text-teal' : 'text-red-400'}`}>
                  {a.lastStatus === 'SUCCESS' ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                  {a.lastMessage} · {when(a.lastRunAt)}
                </p>
              )}
              <p className="text-muted">{a.runs} payment{a.runs === 1 ? '' : 's'} made</p>
            </div>

            <div className="mt-4 flex gap-2">
              {a.active && (
                <button onClick={() => act(a, 'run')} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-teal text-sm font-semibold text-ink">
                  <Zap size={16} /> Pay now
                </button>
              )}
              <button onClick={() => act(a, a.active ? 'pause' : 'resume')} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-card2 text-sm font-medium">
                {a.active ? <><Pause size={16} /> Pause</> : <><Play size={16} /> Resume</>}
              </button>
              <button onClick={() => act(a, 'delete')} aria-label="Delete AutoPay" className="flex h-10 w-10 items-center justify-center rounded-full bg-card2 text-muted hover:text-red-400">
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </section>

      {showForm ? (
        <form onSubmit={create} className="space-y-3 rounded-3xl bg-card p-5 shadow-sm">
          <p className="font-semibold">New AutoPay</p>
          <input required placeholder="KitePay ID (e.g. amma@kite)" value={form.toKitepayId}
            onChange={(e) => setForm({ ...form, toKitepayId: e.target.value })} className={input} />
          <input required type="number" min="1" max="100000" step="0.01" placeholder="Amount (₹)" value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })} className={input} />
          <input placeholder="Note (optional), e.g. Rent" maxLength={100} value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })} className={input} />
          <div className="grid grid-cols-3 gap-2">
            {FREQS.map(([value, label]) => (
              <button type="button" key={value} onClick={() => setForm({ ...form, frequency: value })}
                className={`h-10 rounded-full text-sm ${form.frequency === value ? 'bg-teal/20 font-semibold text-teal' : 'bg-card2'}`}>
                {label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.startNow} onChange={(e) => setForm({ ...form, startNow: e.target.checked })} className="h-4 w-4 accent-teal" />
            Make the first payment now (the scheduler pays within a minute)
          </label>
          <div className="flex gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="h-12 flex-1 rounded-full bg-card2 font-medium">Cancel</button>
            <button disabled={busy} className="h-12 flex-1 rounded-full bg-teal font-semibold text-ink disabled:opacity-50">
              {busy ? 'Saving…' : 'Create AutoPay'}
            </button>
          </div>
        </form>
      ) : (
        <button onClick={() => setShowForm(true)} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-teal font-semibold text-ink">
          <Plus size={18} /> New AutoPay
        </button>
      )}
    </div>
  )
}