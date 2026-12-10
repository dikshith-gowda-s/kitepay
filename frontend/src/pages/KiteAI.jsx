import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { errorMessage, inr } from '../api'

const SUGGESTIONS = [
  'Send ₹200 to amma@kite for lunch',
  'How much did I spend this month?',
  'How many dollars for ₹10,000?',
  'Why did my payment fail?',
]

function PaymentCard({ action }) {
  const [status, setStatus] = useState('idle') // idle | sending | done | error
  const [result, setResult] = useState('')

  const to = action.toKitepayId ?? action.kitepayId ?? action.to
  const name = action.receiverName ?? action.name ?? action.fullName ?? to

  async function confirm() {
    setStatus('sending')
    try {
      const { data } = await api.post(
        '/payments/send',
        { toKitepayId: to, amount: action.amount, note: action.note },
        { headers: { 'Idempotency-Key': action.key } }
      )
      setResult(`Paid ✅ Ref ${data.referenceId ?? ''}`)
      setStatus('done')
    } catch (err) {
      setResult(errorMessage(err))
      setStatus('error')
    }
  }

  return (
    <div className="mt-3 rounded-xl bg-card2 p-4">
      <p className="text-sm text-muted">Confirm payment</p>
      <p className="mt-1 text-2xl font-bold">{inr(action.amount)}</p>
      <p className="text-sm">
        to <span className="font-semibold">{name}</span> <span className="text-muted">({to})</span>
      </p>
      {action.note && <p className="mt-1 text-sm text-muted">“{action.note}”</p>}

      {status === 'done' || status === 'error' ? (
        <p className={`mt-3 text-sm ${status === 'done' ? 'text-teal' : 'text-red-400'}`}>{result}</p>
      ) : (
        <button
          onClick={confirm}
          disabled={status === 'sending'}
          className="mt-3 h-11 w-full rounded-full bg-teal font-semibold text-ink disabled:opacity-50"
        >
          {status === 'sending' ? 'Paying…' : 'Confirm & Pay'}
        </button>
      )}
    </div>
  )
}

export default function KiteAI() {
  const navigate = useNavigate()
  const bottomRef = useRef(null)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [messages, setMessages] = useState([
    {
      role: 'ai',
      agent: 'KiteAI',
      text: 'Hi! I can pay people, explain your spending, check exchange rates and answer questions about KitePay. What would you like to do?',
    },
  ])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function send(text) {
    const message = (text ?? input).trim()
    if (!message || busy) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', text: message }])
    setBusy(true)
    try {
      const { data } = await api.post('/ai/chat', { message })
      const action = data.action
        ? { ...data.action, key: data.action.key ?? crypto.randomUUID() }
        : null
      setMessages((m) => [...m, { role: 'ai', agent: data.agent, text: data.reply, action }])
    } catch (err) {
      setMessages((m) => [...m, { role: 'ai', agent: 'KiteAI', text: '⚠️ ' + errorMessage(err) }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-ink text-white">
      <div className="mx-auto flex min-h-screen max-w-md flex-col px-4">
        <header className="flex items-center gap-4 py-5">
          <button onClick={() => navigate('/')} aria-label="Back" className="text-2xl">
            ‹
          </button>
          <h1 className="text-xl font-bold">KiteAI</h1>
        </header>

        <div className="flex-1 space-y-4 pb-4">
          {messages.map((m, i) =>
            m.role === 'user' ? (
              <div key={i} className="flex justify-end">
                <div className="max-w-[80%] rounded-2xl bg-card2 px-4 py-3">{m.text}</div>
              </div>
            ) : (
              <div key={i} className="max-w-[85%]">
                <p className="mb-1 text-xs text-muted">{m.agent}</p>
                <div className="whitespace-pre-line rounded-2xl bg-card px-4 py-3">
                  {m.text}

                  {m.action?.type === 'PAYMENT_CONFIRM' && <PaymentCard action={m.action} />}

                  {m.action?.type === 'FX_QUOTE' && (
                    <button
                      onClick={() => navigate('/abroad')}
                      className="mt-3 h-10 w-full rounded-full bg-kite font-semibold text-ink"
                    >
                      Send {m.action.currency} abroad →
                    </button>
                  )}

                  {m.action?.type === 'SOURCES' && (
                    <p className="mt-2 text-xs text-muted">📚 Sources: {m.action.titles.join(' · ')}</p>
                  )}
                                    {m.action?.type === 'FEEDBACK' && (
                    <div className="mt-3 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-card2 px-2 py-1">Ticket #{m.action.ticketId}</span>
                      <span className={`rounded-full px-2 py-1 ${m.action.sentiment === 'NEGATIVE' ? 'bg-red-500/20 text-red-300' : m.action.sentiment === 'POSITIVE' ? 'bg-teal/20 text-teal' : 'bg-card2'}`}>
                        {m.action.sentiment}
                      </span>
                      <span className="rounded-full bg-card2 px-2 py-1">Urgency: {m.action.urgency}</span>
                      <span className="rounded-full bg-card2 px-2 py-1">{m.action.category}</span>
                      {m.action.priority && <span className="rounded-full bg-kite px-2 py-1 font-semibold text-ink">🚨 PRIORITY</span>}
                    </div>
                  )}
                </div>
              </div>
            )
          )}

          {busy && <p className="text-sm text-muted">KiteAI is thinking…</p>}

          {messages.length === 1 && (
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-full border border-card2 px-3 py-2 text-sm text-muted hover:text-white"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
          className="sticky bottom-0 flex gap-2 bg-ink py-3"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask or tell KiteAI to pay…"
            aria-label="Message KiteAI"
            className="h-12 flex-1 rounded-full bg-card px-4 outline-none focus:ring-1 focus:ring-teal"
          />
          <button disabled={busy} className="h-12 rounded-full bg-teal px-5 font-semibold text-ink disabled:opacity-50">
            Send
          </button>
        </form>
      </div>
    </div>
  )
}