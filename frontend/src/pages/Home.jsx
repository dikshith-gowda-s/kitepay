import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ScanLine, Send, Globe, QrCode, Sparkles, History, Landmark,
  ChevronRight, ArrowUp, Plus, ShieldCheck,
} from 'lucide-react'
import api from '../api'
import { useAuth } from '../AuthContext'
import Kite from '../components/Kite'
import SkyCard from '../components/SkyCard'
import ThemeToggle from '../components/ThemeToggle'
import VoiceButton from '../components/VoiceButton'

/** Signature KitePay shape: a kite-diamond tile */
function DiamondAction({ to, label, icon: Icon, accent }) {
  return (
    <Link to={to} className="group flex flex-col items-center gap-3 text-center text-xs font-medium">
      <span
        className={`flex h-14 w-14 rotate-45 items-center justify-center rounded-2xl shadow-lg transition group-hover:-translate-y-1 ${
          accent ? 'bg-kite text-ink shadow-kite/20' : 'bg-teal text-ink shadow-teal/20'
        }`}
      >
        <Icon size={24} className="-rotate-45" />
      </span>
      <span className="mt-1">{label}</span>
    </Link>
  )
}

function ListRow({ icon: Icon, label, onClick, to }) {
  const inner = (
    <>
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal/15 text-teal">
        <Icon size={20} />
      </span>
      <span className="flex-1 text-left font-medium">{label}</span>
      <ChevronRight size={20} className="text-muted" />
    </>
  )
  const cls = 'flex w-full items-center gap-3 px-4 py-3 hover:bg-card2'
  return to ? <Link to={to} className={cls}>{inner}</Link> : <button onClick={onClick} className={cls}>{inner}</button>
}

export default function Home() {
  const { user, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [txns, setTxns] = useState([])
  const [showBalance, setShowBalance] = useState(false)
  const [ask, setAsk] = useState('')

  useEffect(() => {
    refreshUser()
    api.get('/transactions').then((res) => setTxns(res.data))
  }, [])

  // Spending: per day this week (sparkline) + this week vs last week (kite altitude)
  const stats = useMemo(() => {
    const week = Array(7).fill(0)
    let thisWeek = 0
    let lastWeek = 0
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    for (const t of txns) {
      if (t.direction !== 'SENT') continue
      const d = new Date(t.createdAt)
      d.setHours(0, 0, 0, 0)
      const diff = Math.round((today - d) / 86400000)
      const amt = Number(t.amount)
      if (diff >= 0 && diff < 7) {
        week[6 - diff] += amt
        thisWeek += amt
      } else if (diff >= 7 && diff < 14) {
        lastWeek += amt
      }
    }
    return { week, thisWeek, lastWeek }
  }, [txns])

  // "Your crew": people you pay most often
  const crew = useMemo(() => {
    const counts = new Map()
    for (const t of txns) {
      if (t.type === 'INTERNATIONAL' || !t.counterpartyName) continue
      counts.set(t.counterpartyName, (counts.get(t.counterpartyName) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name)
  }, [txns])

  function askKiteAI(text) {
    const q = text.trim()
    if (q) navigate(`/ai?q=${encodeURIComponent(q)}`)
  }

  function checkBalance() {
    refreshUser()
    setShowBalance(true)
  }

  return (
    <div className="space-y-6 px-4 pt-5 pb-6">
      {/* Top bar */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Kite className="h-8 w-5" />
          <span className="text-lg font-bold tracking-tight">
            Kite<span className="text-teal">Pay</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link to="/me" aria-label="Your profile" className="flex h-10 w-10 items-center justify-center rounded-full bg-kite font-bold text-ink">
            {user.fullName[0]}
          </Link>
        </div>
      </header>

      {/* AI command bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          askKiteAI(ask)
        }}
        className="flex items-center gap-2 rounded-full border border-teal/30 bg-card py-1.5 pr-1.5 pl-4 shadow-sm focus-within:border-teal"
      >
        <Sparkles size={18} className="shrink-0 text-teal" />
        <input
          value={ask}
          onChange={(e) => setAsk(e.target.value)}
          placeholder='Ask or pay… "Send ₹200 to Amma"'
          aria-label="Ask KiteAI"
          className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
        />
         <VoiceButton onText={askKiteAI} onInterim={setAsk} />
        <button aria-label="Ask" className="flex h-10 w-10 items-center justify-center rounded-full bg-teal text-ink">
          <ArrowUp size={18} />
        </button>
      </form>

      {/* 🌅🌌 Living sky card */}
      <SkyCard
        name={user.fullName.split(' ')[0]}
        kitepayId={user.kitepayId}
        balance={user.balance}
        showBalance={showBalance}
        onToggleBalance={() => (showBalance ? setShowBalance(false) : checkBalance())}
        week={stats.week}
        thisWeek={stats.thisWeek}
        lastWeek={stats.lastWeek}
      />

      {/* Diamond actions */}
      <section className="grid grid-cols-4 gap-2 pt-2">
        <DiamondAction to="/scan" label="Scan QR" icon={ScanLine} />
        <DiamondAction to="/send" label="Pay anyone" icon={Send} />
        <DiamondAction to="/abroad" label="Send abroad" icon={Globe} accent />
        <DiamondAction to="/my-qr" label="My QR" icon={QrCode} />
      </section>

      {/* Pills */}
      <section className="grid grid-cols-2 gap-3">
        <button onClick={checkBalance} className="flex items-center gap-3 rounded-full border border-card2 bg-card p-2 pr-4 text-left shadow-sm hover:bg-card2">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal/15 text-teal"><Landmark size={18} /></span>
          <span className="text-sm leading-tight"><span className="block text-muted">Balance</span>Check</span>
        </button>
        <Link to="/history" className="flex items-center gap-3 rounded-full border border-card2 bg-card p-2 pr-4 shadow-sm hover:bg-card2">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal/15 text-teal"><History size={18} /></span>
          <span className="text-sm leading-tight"><span className="block text-muted">Transactions</span>See all</span>
        </Link>
      </section>

      {/* Your crew */}
      <section>
        <h2 className="mb-4 font-semibold">Your crew</h2>
        <div className="grid grid-cols-4 gap-2">
          {crew.map((name) => (
            <button key={name} onClick={() => askKiteAI(`Pay ${name}`)} className="group flex flex-col items-center gap-3 text-center text-xs">
              <span className="flex h-14 w-14 rotate-45 items-center justify-center rounded-2xl bg-card shadow-sm transition group-hover:bg-teal/20">
                <span className="-rotate-45 text-lg font-bold text-teal">{name[0]}</span>
              </span>
              <span className="mt-1 line-clamp-2">{name}</span>
            </button>
          ))}
          <Link to="/send" className="group flex flex-col items-center gap-3 text-center text-xs text-muted">
            <span className="flex h-14 w-14 rotate-45 items-center justify-center rounded-2xl border border-dashed border-muted/50 transition group-hover:border-teal group-hover:text-teal">
              <Plus size={22} className="-rotate-45" />
            </span>
            <span className="mt-1">New</span>
          </Link>
        </div>
        {crew.length === 0 && <p className="mt-3 text-sm text-muted">Pay someone and they'll show up here.</p>}
      </section>

      {/* Manage your money */}
      <section>
        <h2 className="mb-3 font-semibold">Manage your money</h2>
        <div className="divide-y divide-card2 overflow-hidden rounded-2xl bg-card shadow-sm">
          <ListRow icon={History} label="See transaction history" to="/history" />
          <ListRow icon={Landmark} label="Check balance" onClick={checkBalance} />
            <ListRow icon={ScanLine} label="Snap & Split a bill" to="/split" />
         <ListRow icon={Sparkles} label="Kite Strings · program your money" to="/strings" />
          <ListRow icon={Sparkles} label="Talk to KiteAI" to="/ai" />
        </div>
      </section>

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
        <ShieldCheck size={14} /> Protected by KiteGuard · Pay light. Fly far.
      </p>
    </div>
  )
}