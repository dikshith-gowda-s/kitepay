import { useEffect, useState } from 'react'
import api from '../api'
import PageHeader from '../components/PageHeader'
import TxnRow from '../components/TxnRow'

const TABS = [['ALL', 'All'], ['SENT', 'Sent'], ['RECEIVED', 'Received'], ['INTERNATIONAL', 'Abroad']]

export default function History() {
  const [txns, setTxns] = useState([])
  const [tab, setTab] = useState('ALL')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/transactions')
      .then((res) => setTxns(res.data))
      .finally(() => setLoading(false))
  }, [])

  const shown = txns.filter((t) =>
    tab === 'ALL' || (tab === 'INTERNATIONAL' ? t.type === 'INTERNATIONAL' : t.direction === tab)
  )

  return (
    <div className="space-y-4 px-4 pb-8">
      <PageHeader title="Transaction history" />
      <div className="flex gap-2">
        {TABS.map(([value, label]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={`rounded-full px-4 py-2 text-sm ${tab === value ? 'bg-teal font-semibold text-ink' : 'bg-card text-gray-300'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {loading && <p className="text-sm text-muted">Loading…</p>}
      {!loading && shown.length === 0 && <p className="text-sm text-muted">Nothing here yet.</p>}
      <ul className="space-y-2">
        {shown.map((t) => <TxnRow key={t.referenceId} t={t} />)}
      </ul>
    </div>
  )
}