import { useEffect, useState } from 'react'
import { Sparkles, Play, Pause, Trash2, Zap, CheckCircle2, XCircle, MinusCircle, Clock, Wand2 } from 'lucide-react'
import api, { errorMessage, inr } from '../api'
import PageHeader from '../components/PageHeader'
import Kite from '../components/Kite'
import VoiceButton from '../components/VoiceButton'
import { playPaymentSuccess, playPaymentFailed } from '../sounds'

const EXAMPLES = [
  'Every Friday, if my balance is above ₹3,000, send ₹500 to Amma',
  'Whenever Amma pays me, send 10% to ravi@kite',
  'On the 1st of every month, send ₹2,000 rent to amma@kite',
  'Every day send ₹20 to Amma for chai',
]

const cap = (s) => (s ? s[0] + s.slice(1).toLowerCase() : '')
const when = (iso) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

function whenText(r) {
  if (r.trigger === 'ON_RECEIVE') return r.fromName ? `${r.fromName} pays you` : 'You receive money'
  if (r.frequency === 'DAILY') return 'Every day at 10:00 am'
  if (r.frequency === 'WEEKLY') return `Every ${cap(r.dayOfWeek)} at 10:00 am`
  return `Day ${r.dayOfMonth} of every month, 10:00 am`
}
const thenText = (r) =>
  r.action === 'PAY_PERCENT' ? `Send ${Number(r.amount)}% of it to ${r.toName}` : `Send ${inr(r.amount)} to ${r.toName}`

/** WHEN → IF → THEN, tied together by a kite string */
function RuleCard({ rule }) {
  const steps = [
    ['WHEN', whenText(rule), 'bg-teal text-ink'],
    ...(rule.minBalance != null ? [['IF', `Balance is at least ${inr(rule.minBalance)}`, 'bg-kite text-ink']] : []),
        ['THEN', thenText(rule), 'bg-card2 text-white'],
  ]
  return (
    <div className="relative space-y-3 pl-1">
      <span
        aria-hidden="true"
        className="absolute top-4 bottom-4 left-[19px] w-0.5"
        style={{ background: 'linear-gradient(to bottom, #2FD3C1, #FF9A4D)' }}
      />
      {steps.map(([tag, text, style]) => (
        <div key={tag} className="relative flex items-center gap-3">
          <span className={`flex h-9 w-9 shrink-0 rotate-45 items-center justify-center rounded-lg shadow ${style}`}>
            <span className="-rotate-45 text-[9px] font-bold">{tag}</span>
          </span>
          <p className="font-medium">{text}</p>
        </div>
      ))}
    </div>
  )
}

export default function KiteStrings() {
  const [text, setText] = useState('')
  const [draft, setDraft] = useState(null)
  const [items, setItems] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = () => api.get('/strings').then((r) => setItems(r.data)).catch(() => {})

  useEffect(() => {
    load()
    const id = setInterval(load, 15000) // watch the engine work by itself
    return () => clearInterval(id)
  }, [])

  async function parse(sentence = text) {
    if (!sentence.trim()) return
    setBusy(true)
    setError('')
    setDraft(null)
    try {
      const { data } = await api.post('/strings/parse', { text: sentence })
      setDraft(data)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function activate() {
    setBusy(true)
    setError('')
    try {
      await api.post('/strings', draft) // 🔐 PIN / fingerprint
      playPaymentSuccess()
      setDraft(null)
      setText('')
      load()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function act(s, action) {
    setError('')
    try {
      if (action === 'delete') {
        if (!window.confirm('Delete this Kite String?')) return
        await api.delete(`/strings/${s.id}`)
      } else {
        const { data } = await api.post(`/strings/${s.id}/${action}`)
        if (action === 'run') data.lastStatus === 'SUCCESS' ? playPaymentSuccess() : playPaymentFailed()
      }
      load()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div className="space-y-5 px-4 pb-10">
      <PageHeader title="Kite Strings" />

      {/* Hero */}
      <section
        className="relative overflow-hidden rounded-3xl p-5"
        style={{ background: 'radial-gradient(120% 80% at 100% 0%, rgba(47,211,193,0.25), transparent 60%), radial-gradient(80% 60% at 0% 100%, rgba(255,154,77,0.2), transparent 60%), var(--color-card)' }}
      >
        <Kite className="kite-float absolute top-3 right-4 h-20 w-12 opacity-90" />
        <p className="flex items-center gap-2 text-lg font-bold"><Wand2 size={20} className="text-teal" /> Program your money</p>
        <p className="mt-1 max-w-[75%] text-sm text-muted">Say it in plain English. KiteAI turns it into a rule, and KitePay runs it for you.</p>
      </section>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          parse()
        }}
        className="space-y-3"
      >
        <div className="flex items-start gap-2 rounded-2xl border border-teal/30 bg-card p-3 shadow-sm focus-within:border-teal">
          <Sparkles size={18} className="mt-2 shrink-0 text-teal" />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            maxLength={300}
            placeholder='e.g. "Every Friday, if my balance is above ₹3,000, send ₹500 to Amma"'
            aria-label="Describe your Kite String"
            className="min-h-12 flex-1 resize-none bg-transparent py-1.5 outline-none placeholder:text-muted"
          />
          <VoiceButton onText={(t) => { setText(t); parse(t) }} onInterim={setText} />
        </div>
        <button disabled={busy || !text.trim()} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-teal font-semibold text-ink disabled:opacity-50">
          <Wand2 size={18} /> {busy && !draft ? 'KiteAI is thinking…' : 'Turn into a Kite String'}
        </button>
      </form>

      {!draft && (
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button key={ex} onClick={() => { setText(ex); parse(ex) }}
              className="rounded-full border border-card2 px-3 py-2 text-left text-xs text-muted hover:border-teal hover:text-white">
              {ex}
            </button>
          ))}
        </div>
      )}

      {error && <p className="rounded-2xl bg-red-500/10 p-4 text-sm text-red-400">{error}</p>}

      {/* Draft rule card */}
      {draft && (
        <section className="pop-in space-y-4 rounded-3xl border border-teal/40 bg-card p-5 shadow-lg">
          <p className="text-xs font-semibold tracking-wider text-teal uppercase">Your new Kite String</p>
          <p className="text-sm text-muted">“{draft.text}”</p>
          <RuleCard rule={draft} />
          <div className="flex gap-2 pt-2">
            <button onClick={() => setDraft(null)} className="h-12 flex-1 rounded-full bg-card2 font-medium">Edit</button>
            <button onClick={activate} disabled={busy} className="h-12 flex-1 rounded-full bg-teal font-semibold text-ink disabled:opacity-50">
              {busy ? 'Activating…' : 'Activate 🪁'}
            </button>
          </div>
        </section>
      )}

      {/* Active strings */}
      {items.length > 0 && <h2 className="pt-2 font-semibold">Your Kite Strings</h2>}
      <section className="space-y-3">
        {items.map((s) => (
          <div key={s.id} className={`space-y-4 rounded-3xl bg-card p-5 shadow-sm ${s.active ? '' : 'opacity-60'}`}>
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold">{s.summary}</p>
              <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-medium ${s.active ? 'bg-teal/15 text-teal' : 'bg-card2 text-muted'}`}>
                {s.active ? 'Active' : 'Paused'}
              </span>
            </div>
            <RuleCard rule={s} />
            <div className="space-y-1 text-xs">
              {s.active && s.trigger === 'SCHEDULE' && (
                <p className="flex items-center gap-1.5 text-muted"><Clock size={14} /> Next run {when(s.nextRunAt)}</p>
              )}
              {s.active && s.trigger === 'ON_RECEIVE' && (
                <p className="flex items-center gap-1.5 text-muted"><Clock size={14} /> Listening for incoming money…</p>
              )}
              {s.lastStatus && (
                <p className={`flex items-center gap-1.5 ${s.lastStatus === 'SUCCESS' ? 'text-teal' : s.lastStatus === 'SKIPPED' ? 'text-kite' : 'text-red-400'}`}>
                  {s.lastStatus === 'SUCCESS' ? <CheckCircle2 size={14} /> : s.lastStatus === 'SKIPPED' ? <MinusCircle size={14} /> : <XCircle size={14} />}
                  {s.lastMessage} · {when(s.lastRunAt)}
                </p>
              )}
              <p className="text-muted">{s.runs} payment{s.runs === 1 ? '' : 's'} made</p>
            </div>
            <div className="flex gap-2">
              {s.active && s.trigger === 'SCHEDULE' && (
                <button onClick={() => act(s, 'run')} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-teal text-sm font-semibold text-ink">
                  <Zap size={16} /> Run now
                </button>
              )}
              <button onClick={() => act(s, s.active ? 'pause' : 'resume')} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-card2 text-sm font-medium">
                {s.active ? <><Pause size={16} /> Pause</> : <><Play size={16} /> Resume</>}
              </button>
              <button onClick={() => act(s, 'delete')} aria-label="Delete Kite String" className="flex h-10 w-10 items-center justify-center rounded-full bg-card2 text-muted hover:text-red-400">
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}