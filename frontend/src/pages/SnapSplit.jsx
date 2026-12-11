import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, Receipt, Plus, Sparkles, Copy, Check, AlertTriangle, RotateCcw, Crown } from 'lucide-react'
import api, { errorMessage, inr } from '../api'
import { useAuth } from '../AuthContext'
import PageHeader from '../components/PageHeader'
import SuccessScreen from '../components/SuccessScreen'
import { playPaymentFailed } from '../sounds'

const COLORS = ['#2FD3C1', '#FF9A4D', '#7C9CFF', '#F472B6', '#FACC15', '#34D399']
const paise = (x) => Math.round(Number(x || 0) * 100)

/** Shrink big photos before upload (faster, cheaper) */
async function compressImage(file) {
  const img = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85)
}

/** A demo restaurant bill drawn in the browser, so you can try it without a real bill */
function sampleBill() {
  const c = document.createElement('canvas')
  c.width = 600
  c.height = 760
  const g = c.getContext('2d')
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, 600, 760)
  g.fillStyle = '#111111'
  g.textAlign = 'center'
  g.font = 'bold 34px monospace'
  g.fillText('SPICE GARDEN', 300, 70)
  g.font = '20px monospace'
  g.fillText('Indiranagar, Bengaluru', 300, 105)
  g.fillText('Table 7 · 11-12-2026 20:14', 300, 138)
  const row = (y, left, right, bold) => {
    g.font = `${bold ? 'bold ' : ''}22px monospace`
    g.textAlign = 'left'
    g.fillText(left, 40, y)
    g.textAlign = 'right'
    g.fillText(right, 560, y)
  }
  g.textAlign = 'left'
  g.fillText('-'.repeat(44), 40, 180)
  row(225, 'Paneer Butter Masala', '280.00')
  row(270, 'Butter Naan x3', '150.00')
  row(315, 'Veg Biryani', '240.00')
  row(360, 'Cold Coffee x2', '200.00')
  g.textAlign = 'left'
  g.font = '22px monospace'
  g.fillText('-'.repeat(44), 40, 400)
  row(445, 'Subtotal', '870.00')
  row(490, 'CGST 2.5%', '21.75')
  row(535, 'SGST 2.5%', '21.75')
  g.textAlign = 'left'
  g.fillText('-'.repeat(44), 40, 575)
  row(625, 'TOTAL', '913.50', true)
  g.textAlign = 'center'
  g.font = '20px monospace'
  g.fillText('Thank you! Visit again', 300, 700)
  return c.toDataURL('image/jpeg', 0.9)
}

/** Split items between people, then share tax/service/discount in proportion, to the exact paisa */
function computeShares(bill, people, assign) {
  const subs = Object.fromEntries(people.map((p) => [p.id, 0]))
  bill.items.forEach((item, i) => {
    const who = people.filter((p) => assign[i]?.includes(p.id))
    if (!who.length) return
    const amount = paise(item.price)
    const each = Math.floor(amount / who.length)
    let rest = amount - each * who.length
    who.forEach((p) => {
      subs[p.id] += each + (rest > 0 ? 1 : 0)
      rest--
    })
  })
  const itemsSum = Object.values(subs).reduce((a, b) => a + b, 0)
  const extras = paise(bill.tax) + paise(bill.serviceCharge) - paise(bill.discount)
  const shares = {}
  let given = 0
  people.forEach((p) => {
    const e = itemsSum ? Math.trunc((extras * subs[p.id]) / itemsSum) : 0
    shares[p.id] = subs[p.id] + e
    given += e
  })
  let left = extras - given // leftover paise go to the biggest shares
  const order = [...people].sort((a, b) => subs[b.id] - subs[a.id])
  for (let k = 0; left !== 0 && order.length; k++) {
    const step = left > 0 ? 1 : -1
    shares[order[k % order.length].id] += step
    left -= step
  }
  return {
    shares,
    total: itemsSum + extras,
    unassigned: bill.items.some((_, i) => !assign[i]?.length),
  }
}

export default function SnapSplit() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [photo, setPhoto] = useState(null)
  const [bill, setBill] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [people, setPeople] = useState([{ id: 'me', name: 'You', kitepayId: user.kitepayId }])
  const [suggestions, setSuggestions] = useState([])
  const [assign, setAssign] = useState({})
  const [payer, setPayer] = useState('me')
  const [newName, setNewName] = useState('')
  const [copied, setCopied] = useState(false)
  const [paid, setPaid] = useState(null)
  const [idemKey] = useState(() => crypto.randomUUID())

  // People you've paid before become quick-add suggestions
  useEffect(() => {
    api.get('/transactions').then(({ data }) => {
      const seen = new Map()
      for (const t of data) {
        if (t.type === 'INTERNATIONAL' || !t.counterpartyKitepayId || seen.has(t.counterpartyKitepayId)) continue
        seen.set(t.counterpartyKitepayId, { id: t.counterpartyKitepayId, name: t.counterpartyName, kitepayId: t.counterpartyKitepayId })
      }
      setSuggestions([...seen.values()].slice(0, 6))
    }).catch(() => {})
  }, [])

  const colorOf = (id) => COLORS[people.findIndex((p) => p.id === id) % COLORS.length]
  const result = useMemo(() => (bill ? computeShares(bill, people, assign) : null), [bill, people, assign])

  async function scan(dataUrl) {
    setPhoto(dataUrl)
    setBill(null)
    setError('')
    setBusy(true)
    try {
      const { data } = await api.post('/split/scan', { image: dataUrl })
      setBill(data)
      // Everyone shares everything to start; tap to change
      setAssign(Object.fromEntries(data.items.map((_, i) => [i, people.map((p) => p.id)])))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function onFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      scan(await compressImage(file))
    } catch {
      setError("Couldn't open that photo. Try a JPG or PNG.")
    }
  }

  function addPerson(p) {
    if (people.some((x) => x.id === p.id)) return
    setPeople((list) => [...list, p])
    setAssign((a) => Object.fromEntries(Object.entries(a).map(([i, ids]) => [i, [...ids, p.id]])))
  }

  function addByName(e) {
    e.preventDefault()
    const name = newName.trim()
    if (!name) return
    const isId = /^[a-z0-9._-]+@kite$/i.test(name)
    addPerson({ id: `guest-${Date.now()}`, name: isId ? name.split('@')[0] : name, kitepayId: isId ? name.toLowerCase() : null })
    setNewName('')
  }

  function toggle(i, id) {
    setAssign((a) => {
      const ids = a[i] ?? []
      return { ...a, [i]: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] }
    })
  }

  const payerPerson = people.find((p) => p.id === payer)
  const myShare = result ? result.shares.me / 100 : 0

  async function payMyShare() {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(
        '/payments/send',
        { toKitepayId: payerPerson.kitepayId, amount: myShare, note: `Split · ${bill.merchant}` },
        { headers: { 'Idempotency-Key': idemKey } }
      )
      setPaid(data)
    } catch (err) {
      setError(errorMessage(err))
      playPaymentFailed()
    } finally {
      setBusy(false)
    }
  }

  async function copySummary() {
    const lines = people
      .filter((p) => p.id !== payer)
      .map((p) => `${p.name}: ${inr(result.shares[p.id] / 100)}`)
    const text = `🧾 ${bill.merchant} · total ${inr(result.total / 100)}\nPay ${payerPerson.name === 'You' ? user.fullName : payerPerson.name}:\n${lines.join('\n')}\nSplit with KitePay 🪁`
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* ignore */
    }
  }

  if (paid) {
    return (
      <SuccessScreen
        amount={myShare}
        name={payerPerson.name}
        to={payerPerson.kitepayId}
        refId={paid.referenceId}
        note={`Your share · ${bill.merchant}`}
        onDone={() => navigate('/')}
      />
    )
  }

  return (
    <div className="space-y-5 px-4 pb-10">
      <PageHeader title="Snap & Split" />

      {/* 1. Snap */}
      {!bill && (
        <>
          <section
            className="rounded-3xl p-5"
            style={{ background: 'radial-gradient(120% 80% at 100% 0%, rgba(47,211,193,0.25), transparent 60%), radial-gradient(80% 60% at 0% 100%, rgba(255,154,77,0.2), transparent 60%), var(--color-card)' }}
          >
            <p className="flex items-center gap-2 text-lg font-bold"><Receipt size={20} className="text-teal" /> Snap a bill, split it fairly</p>
            <p className="mt-1 text-sm text-muted">KiteAI reads every item. Tap who had what, and tax is shared to the exact paisa.</p>
          </section>

          {photo && (
            <div className="relative overflow-hidden rounded-3xl">
              <img src={photo} alt="Your bill" className="max-h-80 w-full object-contain" style={{ background: '#ffffff' }} />
              {busy && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                  <p className="flex items-center gap-2 font-semibold"><Sparkles size={18} className="animate-pulse" /> Reading your bill…</p>
                </div>
              )}
            </div>
          )}

          <label className="flex h-14 cursor-pointer items-center justify-center gap-2 rounded-full bg-teal text-lg font-semibold text-ink">
            <Camera size={22} /> Snap or upload a bill
            <input type="file" accept="image/*" capture="environment" onChange={onFile} className="hidden" disabled={busy} />
          </label>
          <button onClick={() => scan(sampleBill())} disabled={busy}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-dashed border-muted/50 font-medium text-muted hover:border-teal hover:text-teal disabled:opacity-50">
            <Sparkles size={18} /> Try a sample bill
          </button>
        </>
      )}

      {error && <p className="rounded-2xl bg-red-500/10 p-4 text-sm text-red-400">{error}</p>}

      {bill && result && (
        <>
          {/* 2. People */}
          <section className="space-y-3">
            <p className="font-semibold">Who's splitting?</p>
            <div className="flex flex-wrap gap-2">
              {people.map((p) => (
                <span key={p.id} className="flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-sm shadow-sm">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: colorOf(p.id) }} /> {p.name}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {suggestions.filter((s) => !people.some((p) => p.id === s.id)).map((s) => (
                <button key={s.id} onClick={() => addPerson(s)} className="flex items-center gap-1 rounded-full border border-dashed border-muted/50 px-3 py-1.5 text-sm text-muted hover:border-teal hover:text-teal">
                  <Plus size={14} /> {s.name}
                </button>
              ))}
            </div>
            <form onSubmit={addByName} className="flex gap-2">
              <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Add a name or KitePay ID"
                className="h-11 min-w-0 flex-1 rounded-full bg-card px-4 text-sm shadow-sm outline-none focus:ring-1 focus:ring-teal" />
              <button className="h-11 rounded-full bg-card2 px-4 text-sm font-medium">Add</button>
            </form>
          </section>

          {/* 3. Items */}
          <section className="space-y-2">
            <div className="flex items-baseline justify-between">
              <p className="font-semibold">{bill.merchant}</p>
              <button onClick={() => { setBill(null); setPhoto(null) }} className="flex items-center gap-1 text-xs text-muted hover:text-white">
                <RotateCcw size={12} /> New bill
              </button>
            </div>
            <p className="text-xs text-muted">Tap names to choose who had each item.</p>
            {bill.items.map((item, i) => (
              <div key={i} className="rounded-2xl bg-card p-3 shadow-sm">
                <div className="flex justify-between gap-3 text-sm">
                  <span className="font-medium">{item.name}</span>
                  <span className="font-semibold">{inr(item.price)}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {people.map((p) => {
                    const on = assign[i]?.includes(p.id)
                    return (
                      <button key={p.id} onClick={() => toggle(i, p.id)}
                        className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${on ? 'text-ink' : 'bg-card2 text-muted line-through'}`}
                        style={on ? { background: colorOf(p.id) } : undefined}>
                        {p.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
            <div className="space-y-1 rounded-2xl bg-card p-3 text-sm shadow-sm">
              {Number(bill.tax) > 0 && <div className="flex justify-between"><span className="text-muted">Tax</span><span>{inr(bill.tax)}</span></div>}
              {Number(bill.serviceCharge) > 0 && <div className="flex justify-between"><span className="text-muted">Service charge</span><span>{inr(bill.serviceCharge)}</span></div>}
              {Number(bill.discount) > 0 && <div className="flex justify-between"><span className="text-muted">Discount</span><span>−{inr(bill.discount)}</span></div>}
              <div className="flex justify-between font-semibold"><span>Total</span><span>{inr(result.total / 100)}</span></div>
            </div>
            {!bill.totalMatches && (
              <p className="flex items-center gap-2 rounded-xl bg-kite/10 px-3 py-2 text-xs text-kite">
                <AlertTriangle size={14} /> The items don't add up to the printed total ({inr(bill.total)}). Please double-check the bill.
              </p>
            )}
            {result.unassigned && (
              <p className="flex items-center gap-2 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-400">
                <AlertTriangle size={14} /> Some items have nobody. Tap at least one name on every item.
              </p>
            )}
          </section>

          {/* 4. Shares */}
          <section className="space-y-3 rounded-3xl bg-card p-5 shadow-lg">
            <p className="font-semibold">Who paid the bill?</p>
            <div className="flex flex-wrap gap-2">
              {people.map((p) => (
                <button key={p.id} onClick={() => setPayer(p.id)}
                  className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-sm ${payer === p.id ? 'bg-teal/20 font-semibold text-teal' : 'bg-card2 text-muted'}`}>
                  {payer === p.id && <Crown size={14} />} {p.name}
                </button>
              ))}
            </div>

            <div className="divide-y divide-card2">
              {people.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2.5">
                  <span className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ background: colorOf(p.id) }} />
                    {p.name}
                    {p.id === payer && <span className="text-xs text-teal">paid the bill</span>}
                  </span>
                  <span className="text-lg font-bold">{inr(result.shares[p.id] / 100)}</span>
                </div>
              ))}
            </div>

            {payer === 'me' ? (
              <button onClick={copySummary} disabled={result.unassigned}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-teal font-semibold text-ink disabled:opacity-50">
                {copied ? <><Check size={18} /> Copied! Paste it in WhatsApp</> : <><Copy size={18} /> Copy "who owes me" summary</>}
              </button>
            ) : payerPerson?.kitepayId ? (
              <button onClick={payMyShare} disabled={busy || result.unassigned || myShare <= 0}
                className="h-12 w-full rounded-full bg-teal font-semibold text-ink disabled:opacity-50">
                {busy ? 'Paying…' : `Pay my share ${inr(myShare)} to ${payerPerson.name}`}
              </button>
            ) : (
              <p className="text-sm text-muted">{payerPerson?.name} isn't on KitePay. Add them by KitePay ID to pay in one tap.</p>
            )}
          </section>
        </>
      )}
    </div>
  )
}