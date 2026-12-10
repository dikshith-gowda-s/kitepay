import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import ChatPanel from './ChatPanel'

// Don't show the bubble on these pages
const HIDDEN_ON = ['/login', '/signup', '/ai']

export default function KiteAIWidget() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()

  // Press Escape to close
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (HIDDEN_ON.includes(pathname)) return null

  return (
    <>
      {/* Chat panel: full screen on phones, floating card on laptops */}
      <div
        role="dialog"
        aria-label="KiteAI assistant"
        className={`fixed inset-0 z-50 flex flex-col overflow-hidden bg-ink text-white shadow-2xl transition-all duration-200
          sm:inset-auto sm:bottom-24 sm:right-6 sm:h-[600px] sm:max-h-[calc(100vh-8rem)] sm:w-[380px] sm:rounded-3xl sm:border sm:border-card2
          ${open ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'}`}
      >
        <header className="flex items-center gap-3 bg-card px-4 pt-3 pb-2">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-teal text-xl">🪁</div>
          <div className="flex-1">
            <p className="font-semibold">KiteAI</p>
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <span className="h-2 w-2 rounded-full bg-green-400" /> 6 agents online
            </p>
          </div>
          <button
            onClick={() => {
              setOpen(false)
              navigate('/ai')
            }}
            title="Open full screen"
            aria-label="Open full screen"
            className="rounded-full p-2 text-muted hover:bg-card2 hover:text-white"
          >
            ⤢
          </button>
          <button
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="rounded-full p-2 text-muted hover:bg-card2 hover:text-white"
          >
            ✕
          </button>
        </header>
        <p className="border-b border-card2 bg-card px-4 pb-3 text-[11px] leading-snug text-muted">
          KiteAI uses AI and can make mistakes. Payments always need your confirmation.
        </p>
        <div className="min-h-0 flex-1">
          <ChatPanel />
        </div>
      </div>

      {/* Floating round button */}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Close KiteAI' : 'Open KiteAI'}
        className={`fixed bottom-6 right-6 z-50 h-14 w-14 place-items-center rounded-full bg-teal text-2xl text-ink shadow-lg shadow-teal/30 transition hover:scale-105
          ${open ? 'hidden sm:grid' : 'grid'}`}
      >
        {open ? '✕' : '🪁'}
        {!open && (
          <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-ink bg-kite" />
        )}
      </button>
    </>
  )
}