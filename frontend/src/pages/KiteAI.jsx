import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage, inr } from '../api'
import { useAuth } from '../AuthContext'
import PageHeader from '../components/PageHeader'

const SUGGESTIONS = [
  'Send ₹200 to amma@kite for lunch',
  'How much did I spend this month?',
  'How many dollars for ₹10,000?',
]

function PaymentCard({ a, onConfirm, onCancel }) {
  if (a.done) return <p className="mt-2 text-sm text-teal">✓ Paid</p>
  if (a.cancelled) return <p className="mt-2 text-sm text-muted">Cancelled</p>
  return (
    <div className="mt-3 rounded-xl border border-teal/30 p-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold">{a.toName}</p>
          <p className="text-xs text-muted">
            {a.toKitepayId}
            {a.note ? ` · “${a.note}”` : ''}
          </p>
        </div>
        <p className="text-lg font-bold">{inr(a.amount)}</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={onConfirm} className="h-11 rounded-xl bg-teal font-semibold text-ink">Confirm</button>
        <button onClick={onCancel} className="h-11 rounded-xl border border-card2">Cancel</button>
      </div>
    </div>
  )
}

export default function KiteAI() {
  const { refreshUser } = useAuth()
  const [messages, setMessages] = useState([
    {
      from: 'ai',
      agent: 'KiteAI',
      text: 'Hi! I can pay people, explain your spending and check exchange rates. What would you like to do?',
    },
  ])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const bottomRef = useRef(null)

  // Scroll to the newest message (curly braces = this effect returns nothing)
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const add = (m) => setMessages((prev) => [...prev, m])

  const updateAction = (index, change) =>
    setMessages((prev) =>
      prev.map((m, i) => (i === index ? { ...m, action: { ...m.action, ...change } } : m))
    )

  const send = async (text) => {
    const msg = (text ?? input).trim()
    if (!msg || busy) return
    setInput('')
    add({ from: 'me', text: msg })
    setBusy(true)
    try {
      const { data } = await api.post('/ai/chat', { message: msg })
      // each payment card gets its own idempotency key, so double-tapping Confirm can't pay twice
      const action = data.action ? { ...data.action, key: crypto.randomUUID() } : null
      add({ from: 'ai', agent: data.agent, text: data.reply, action })
    } catch (err) {
      add({ from: 'ai', agent: 'KiteAI', text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  const confirmPayment = async (a, index) => {
    try {
      const { data } = await api.post(
        '/payments/send',
        { toKitepayId: a.toKitepayId, amount: a.amount, note: a.note || null },
        { headers: { 'Idempotency-Key': a.key } }
      )
      updateAction(index, { done: true })
      add({
        from: 'ai',
        agent: 'Pay Assistant',
        text: `Paid ${inr(data.amount)} to ${data.counterpartyName}. Ref ${data.referenceId}`,
      })
      refreshUser()
    } catch (err) {
      add({ from: 'ai', agent: 'Pay Assistant', text: errorMessage(err) })
    }
  }

  return (
    <div className="flex min-h-screen flex-col px-4">
      <PageHeader title="KiteAI" />

      <div className="flex-1 space-y-3 pb-4">
        {messages.map((m, i) =>
          m.from === 'me' ? (
            <div key={i} className="ml-auto max-w-[80%] rounded-2xl rounded-br-md bg-card2 px-4 py-2">
              {m.text}
            </div>
          ) : (
            <div key={i} className="max-w-[88%]">
              <p className="mb-1 text-xs text-muted">{m.agent}</p>
              <div className="rounded-2xl rounded-tl-md bg-card px-4 py-3">
                <p className="whitespace-pre-line">{m.text}</p>

                {m.action?.type === 'PAYMENT_CONFIRM' && (
                  <PaymentCard
                    a={m.action}
                    onConfirm={() => confirmPayment(m.action, i)}
                    onCancel={() => updateAction(i, { cancelled: true })}
                  />
                )}

                {m.action?.type === 'FX_QUOTE' && (
                  <Link to="/abroad" className="mt-3 inline-block text-sm font-semibold text-kite">
                    Send money abroad →
                  </Link>
                )}
              </div>
            </div>
          )
        )}

        {busy && <p className="text-sm text-muted">KiteAI is thinking…</p>}
        <div ref={bottomRef} />
      </div>

      {messages.length === 1 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              className="rounded-full bg-card px-3 py-2 text-sm text-gray-300"
            >
              {s}
            </button>
          ))}
        </div>
      )}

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
  )
}