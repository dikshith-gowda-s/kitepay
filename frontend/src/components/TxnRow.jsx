import { inr } from '../api'

export default function TxnRow({ t }) {
  const sent = t.direction === 'SENT'
  const title = t.counterpartyName || t.note || 'International transfer'
  const intl = t.type === 'INTERNATIONAL'

  return (
    <li className="flex items-center gap-3 rounded-xl bg-card p-3">
      <span className={`flex h-10 w-10 items-center justify-center rounded-full font-semibold ${intl ? 'bg-kite/20 text-kite' : 'bg-teal/20 text-teal'}`}>
        {title[0]}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{title}</p>
        <p className="text-xs text-muted">
          {new Date(t.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
        </p>
      </div>
      <span className={`font-semibold ${sent ? '' : 'text-teal'}`}>
        {sent ? '−' : '+'}{inr(t.amount)}
      </span>
    </li>
  )
}