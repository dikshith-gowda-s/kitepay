import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { inr } from '../api'
import { useAuth } from '../AuthContext'
import TxnRow from '../components/TxnRow'

function Action({ to, label, accent }) {
  return (
    <Link to={to} className={`rounded-2xl p-4 font-medium ${accent ? 'bg-kite/15 text-kite' : 'bg-card'}`}>
      {label}
    </Link>
  )
}

export default function Home() {
  const { user, logout } = useAuth()
  const [txns, setTxns] = useState([])

  useEffect(() => {
    api.get('/transactions').then((res) => setTxns(res.data.slice(0, 5)))
  }, [])

  return (
    <div className="space-y-5 px-4 py-5">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted">Hello,</p>
          <h1 className="text-xl font-semibold">{user.fullName}</h1>
        </div>
        <button onClick={logout} title="Log out" className="h-11 w-11 rounded-full bg-kite font-bold text-ink">
          {user.fullName[0]}
        </button>
      </header>

      <section className="rounded-2xl bg-card p-5">
        <p className="text-sm text-muted">Wallet balance</p>
        <p className="mt-1 text-3xl font-bold">{inr(user.balance)}</p>
        <p className="mt-2 text-sm text-teal">{user.kitepayId}</p>
      </section>

      <section className="grid grid-cols-3 gap-3 text-center text-sm">
        <Action to="/send" label="Pay anyone" />
        <Action to="/abroad" label="Send abroad" accent />
        <Action to="/history" label="History" />
      </section>

      <section>
        <h2 className="mb-3 font-semibold">Recent activity</h2>
        {txns.length === 0 && <p className="text-sm text-muted">No transactions yet.</p>}
        <ul className="space-y-2">
          {txns.map((t) => <TxnRow key={t.referenceId} t={t} />)}
        </ul>
      </section>
    </div>
  )
}