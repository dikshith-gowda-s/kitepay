import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { errorMessage, inr } from '../api'
import { SendHorizontal } from 'lucide-react'
import { playPaymentFailed } from '../sounds'
import SuccessScreen from './SuccessScreen'
import VoiceButton from './VoiceButton'

const SUGGESTIONS = [
  'Send ₹200 to amma@kite for lunch',
  'How much did I spend this month?',
  'How many dollars for ₹10,000?',
  'Why did my payment fail?',
]

function PaymentCard({ action }) {
  const [status, setStatus] = useState('idle')
  const [result, setResult] = useState('')
  const [celebrate, setCelebrate] = useState(null)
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
      setCelebrate({ refId: data.referenceId }) // 🎉 SuccessScreen plays the Kite Rise sound
    } catch (err) {
      setResult(errorMessage(err))
      setStatus('error')
      playPaymentFailed()
    }
  }

  return (
    <div className="mt-3 rounded-xl bg-card2 p-4">
      <p className="text-sm text-muted">Confirm payment</p>
      <p className="mt-1 text-2xl font-bold">{inr(action.amount)}</p>
      <p className="text-sm">
        to <span className="font-semibold">{name}</span>
        {name !== to && <span className="text-muted"> ({to})</span>}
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

      {celebrate && (
        <SuccessScreen
          amount={action.amount}
          name={name}
          to={to}
          refId={celebrate.refId}
          note={action.note}
          onDone={() => setCelebrate(null)}
        />
      )}
    </div>
  )
}

function ActionExtras({ action, navigate }) {
  if (!action) return null
  if (action.type === 'PAYMENT_CONFIRM') return <PaymentCard action={action} />
  if (action.type === 'FX_QUOTE') {
    return (
      <button
        onClick={() => navigate('/abroad')}
        className="mt-3 h-10 w-full rounded-full bg-kite font-semibold text-ink"
      >
        Send {action.currency} abroad →
      </button>
    )
  }
  if (action.type === 'SOURCES') {
    return <p className="mt-2 text-xs text-muted">📚 Sources: {action.titles.join(' · ')}</p>
  }
  if (action.type === 'FEEDBACK') {
    const tone =
      action.sentiment === 'NEGATIVE'
        ? 'bg-red-500/20 text-red-300'
        : action.sentiment === 'POSITIVE'
          ? 'bg-teal/20 text-teal'
          : 'bg-card2'
    return (
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-card2 px-2 py-1">Ticket #{action.ticketId}</span>
        <span className={`rounded-full px-2 py-1 ${tone}`}>{action.sentiment}</span>
        <span className="rounded-full bg-card2 px-2 py-1">Urgency: {action.urgency}</span>
        <span className="rounded-full bg-card2 px-2 py-1">{action.category}</span>
        {action.priority && (
          <span className="rounded-full bg-kite px-2 py-1 font-semibold text-ink">🚨 PRIORITY</span>
        )}
      </div>
    )
  }
  return null
}

export default function ChatPanel({ initialMessage }) {
  const navigate = useNavigate()
  const scrollRef = useRef(null)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [messages, setMessages] = useState([
    {
      role: 'ai',
      agent: 'KiteAI',
      text: 'Hi! 👋 I can pay people, explain your spending, check exchange rates and answer questions about KitePay. Type, or tap 🎤 and just say it.',
    },
  ])

  // Keep the newest message in view (scrolls only the chat, never the whole page)
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, busy])

  // If we arrived with a question (from the Home AI bar or "Your crew"), send it once
  const sentInitial = useRef(false)
  useEffect(() => {
    if (initialMessage && !sentInitial.current) {
      sentInitial.current = true
      send(initialMessage)
    }
  }, [initialMessage])

  async function send(text) {
    const message = (text ?? input).trim()
    if (!message || busy) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', text: message }])
    setBusy(true)
    try {
      const { data } = await api.post('/ai/chat', { message })
      const action = data.action ? { ...data.action, key: data.action.key ?? crypto.randomUUID() } : null
      setMessages((m) => [...m, { role: 'ai', agent: data.agent, text: data.reply, action }])
    } catch (err) {
      setMessages((m) => [...m, { role: 'ai', agent: 'KiteAI', text: '⚠️ ' + errorMessage(err) }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[80%] rounded-2xl rounded-br-md bg-teal/15 px-4 py-3">{m.text}</div>
            </div>
          ) : (
            <div key={i} className="max-w-[88%]">
              <p className="mb-1 text-xs text-muted">{m.agent}</p>
              <div className="whitespace-pre-line rounded-2xl rounded-bl-md bg-card px-4 py-3 shadow-sm">
                {m.text}
                <ActionExtras action={m.action} navigate={navigate} />
              </div>
            </div>
          )
        )}

        {busy && (
          <div className="flex w-fit gap-1 rounded-2xl bg-card px-4 py-3">
            <span className="h-2 w-2 animate-bounce rounded-full bg-muted" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-muted [animation-delay:150ms]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-muted [animation-delay:300ms]" />
          </div>
        )}

        {messages.length === 1 && !initialMessage && (
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="rounded-full border border-card2 px-3 py-2 text-sm text-muted hover:border-teal hover:text-white"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
        className="flex items-center gap-2 border-t border-card2 p-3"
      >
        <div className="flex h-12 min-w-0 flex-1 items-center rounded-full bg-card pr-1 pl-4 shadow-sm focus-within:ring-1 focus-within:ring-teal">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask or tell KiteAI to pay…"
            aria-label="Message KiteAI"
            className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
          />
          <VoiceButton onText={(t) => send(t)} onInterim={setInput} />
        </div>
        <button
          disabled={busy}
          aria-label="Send"
          className="grid h-12 w-12 place-items-center rounded-full bg-teal text-lg font-bold text-ink disabled:opacity-50"
        >
          <SendHorizontal size={20} />
        </button>
      </form>
    </div>
  )
}