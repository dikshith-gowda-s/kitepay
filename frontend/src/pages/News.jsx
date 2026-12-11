import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Newspaper, RefreshCw, Lightbulb, Sparkles, ExternalLink } from 'lucide-react'
import api, { errorMessage } from '../api'
import Kite from '../components/Kite'

const TAG = {
  UPI: 'bg-teal/15 text-teal',
  RBI: 'bg-kite/15 text-kite',
  Markets: 'bg-[#7C9CFF]/15 text-[#7C9CFF]',
  Fintech: 'bg-[#F472B6]/15 text-[#F472B6]',
  Rupee: 'bg-[#FACC15]/15 text-[#CA9A04]',
  Safety: 'bg-red-500/15 text-red-400',
}

function domain(title, url) {
  if (title && title !== 'null') return title.replace(/^www\./, '')
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return 'source'
  }
}

export default function News() {
  const [news, setNews] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)

  function load(refresh = false) {
    setBusy(true)
    setError('')
    api
      .get('/news', { params: refresh ? { refresh: true } : {} })
      .then(({ data }) => setNews(data))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setBusy(false))
  }

  useEffect(() => {
    load()
  }, [])

  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="space-y-5 px-4 pt-5 pb-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold">
            <Kite className="h-7 w-4" /> Kite News
          </h1>
          <p className="text-sm text-muted">{today} · your daily money briefing</p>
        </div>
        <button
          onClick={() => load(true)}
          disabled={busy}
          aria-label="Refresh"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-muted shadow-sm hover:text-white disabled:opacity-50"
        >
          <RefreshCw size={18} className={busy ? 'animate-spin' : ''} />
        </button>
      </header>

      {error && <p className="rounded-2xl bg-red-500/10 p-4 text-sm text-red-400">{error}</p>}

      {busy && !news && (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm text-muted">
            <Sparkles size={16} className="animate-pulse text-teal" /> KiteAI is reading today's news…
          </p>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-3xl bg-card" />
          ))}
        </div>
      )}

      {news?.stories.map((s, i) => (
        <article key={i} className="pop-in space-y-3 rounded-3xl bg-card p-5 shadow-sm" style={{ animationDelay: `${i * 80}ms` }}>
          <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${TAG[s.category] ?? TAG.Fintech}`}>
            {s.category}
          </span>
          <h2 className="text-lg leading-snug font-bold">{s.headline}</h2>
          {s.summary && <p className="text-sm leading-relaxed text-muted">{s.summary}</p>}

          {s.whyItMatters && (
            <p className="flex gap-2 rounded-2xl bg-teal/10 p-3 text-sm">
              <Lightbulb size={18} className="mt-0.5 shrink-0 text-teal" />
              <span>
                <b>Why it matters:</b> {s.whyItMatters}
              </span>
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {s.sources.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 rounded-full bg-card2 px-2.5 py-1 text-xs text-muted hover:text-white"
              >
                <ExternalLink size={12} /> {domain(src.title, src.url)}
              </a>
            ))}
            <Link
              to={`/ai?q=${encodeURIComponent(`Explain this news simply and how it affects my money: ${s.headline}`)}`}
              className="ml-auto flex items-center gap-1 text-xs font-medium text-teal"
            >
              <Sparkles size={14} /> Ask KiteAI
            </Link>
          </div>
        </article>
      ))}

      {news && (
        <footer className="space-y-2 text-xs text-muted">
          <p className="flex items-start gap-1.5">
            <Newspaper size={14} className="mt-0.5 shrink-0" />
            <span>
              Summarised by KiteAI from {news.method} · updated{' '}
              {new Date(news.generatedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}. AI can
              make mistakes, so check the sources.
            </span>
          </p>
          {news.sources.length > 0 && (
            <p>
              Sources:{' '}
              {news.sources.map((src, i) => (
                <a key={src.url} href={src.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
                  {domain(src.title, src.url)}
                  {i < news.sources.length - 1 ? ', ' : ''}
                </a>
              ))}
            </p>
          )}
        </footer>
      )}
    </div>
  )
}