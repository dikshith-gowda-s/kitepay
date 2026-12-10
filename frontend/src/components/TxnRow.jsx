import { Link } from 'react-router-dom'
import { ArrowUpRight, ArrowDownLeft, Globe, ChevronRight } from 'lucide-react'
import { inr } from '../api'

export default function TxnRow({ t }) {
  const sent = t.direction === 'SENT'
  const intl = t.type === 'INTERNATIONAL'
  const title = t.counterpartyName || t.note || 'International transfer'
  const cls = 'flex items-center gap-3 rounded-xl bg-card p-3'

  // International = globe (orange), sent = arrow up-right (red), received = arrow down-left (teal)
  const Icon = intl ? Globe : sent ? ArrowUpRight : ArrowDownLeft
  const iconStyle = intl
    ? 'bg-kite/20 text-kite'
    : sent
      ? 'bg-red-500/15 text-red-300'
      : 'bg-teal/20 text-teal'

  const body = (
    <>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${iconStyle}`}>
        <Icon size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{title}</p>
        <p className="text-xs text-muted">
          {intl ? 'International · ' : sent ? 'Paid · ' : 'Received · '}
          {new Date(t.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
        </p>
      </div>
      <span className={`font-semibold ${sent ? '' : 'text-teal'}`}>
        {sent ? '−' : '+'}
        {inr(t.amount)}
      </span>
      {intl && <ChevronRight size={18} className="text-muted" />}
    </>
  )

  return (
    <li>
      {intl ? (
        <Link to={`/track/${t.referenceId}`} className={`${cls} hover:bg-card2`}>
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  )
}