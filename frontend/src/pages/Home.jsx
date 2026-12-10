import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Send, Globe, History, LogOut, Wallet, Sparkles, ChevronRight } from 'lucide-react'
import api, { inr } from '../api'
import { useAuth } from '../AuthContext'
import TxnRow from '../components/TxnRow'

function Action({ to, label, icon: Icon, accent }) {
  return (
    <Link
      to={to}
      className={`flex flex-col items-center gap-2 rounded-2xl p-4 font-medium transition hover:-translate-y-0.5 ${
        accent ? 'bg-kite/15 text-kite' : 'bg-card hover:bg-card2'
      }`}
    >
      <span
        className={`flex h-11 w-11 items-center justify-center rounded-full ${
          accent ? 'bg-kite/20' : 'bg-teal/15 text-teal'
        }`}
      >
        <Icon size={22} />
      </span>
      {label}
    </Link>
  )
}

export default function Home() {
  const { user, logout, refreshUser } = useAuth()
  const [txns, setTxns] = useState([])

  useEffect(() => {
    refreshUser()
    api.get('/transactions').then((res) => setTxns(res.data.slice(0, 5)))
  }, [])

  return (
    <div className="space-y-5 px-4 py-5">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted">Hello,</p>
          <h1 className="text-xl font-semibold">{user.fullName}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={logout}
            className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-muted hover:bg-card hover:text-white"
          >
            <LogOut size={16} /> Log out
          </button>
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-kite font-bold text-ink">
            {user.fullName[0]}
          </span>
        </div>
      </header>

      <section className="rounded-2xl bg-card p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted">Wallet balance</p>
          <Wallet size={20} className="text-muted" />
        </div>
        <p className="mt-1 text-3xl font-bold">{inr(user.balance)}</p>
        <p className="mt-2 text-sm text-teal">{user.kitepayId}</p>
      </section>

      <section className="grid grid-cols-3 gap-3 text-center text-sm">
        <Action to="/send" label="Pay anyone" icon={Send} />
        <Action to="/abroad" label="Send abroad" icon={Globe} accent />
        <Action to="/history" label="History" icon={History} />
      </section>

      <Link
        to="/ai"
        className="flex items-center gap-3 rounded-2xl border border-teal/30 bg-card p-4 hover:bg-card2"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal text-ink">
          <Sparkles size={20} />
        </span>
        <span className="flex-1">
          <span className="block font-semibold">Ask KiteAI</span>
          <span className="block text-sm text-muted">“Send ₹200 to amma@kite for lunch”</span>
        </span>
        <ChevronRight size={20} className="text-muted" />
      </Link>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Recent activity</h2>
          <Link to="/history" className="flex items-center gap-0.5 text-sm text-teal">
            See all <ChevronRight size={16} />
          </Link>
        </div>
        {txns.length === 0 && <p className="text-sm text-muted">No transactions yet.</p>}
        <ul className="space-y-2">
          {txns.map((t) => (
            <TxnRow key={t.referenceId} t={t} />
          ))}
        </ul>
      </section>
    </div>
  )
}