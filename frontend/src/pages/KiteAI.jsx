import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronLeft, Sparkles } from 'lucide-react'
import ChatPanel from '../components/ChatPanel'

export default function KiteAI() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const q = params.get('q') ?? ''

  return (
    <div className="h-screen bg-page text-white">
      <div className="mx-auto flex h-full max-w-md flex-col">
        <header className="flex items-center gap-3 px-4 py-5">
          <button onClick={() => navigate('/')} aria-label="Back" className="rounded-full p-1 text-muted hover:bg-card hover:text-white">
            <ChevronLeft size={26} />
          </button>
          <div className="grid h-10 w-10 place-items-center rounded-full bg-teal text-ink">
            <Sparkles size={20} />
          </div>
          <div>
            <h1 className="text-lg font-bold">KiteAI</h1>
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <span className="h-2 w-2 rounded-full bg-green-400" /> 6 agents online
            </p>
          </div>
        </header>
        <div className="min-h-0 flex-1">
          <ChatPanel key={q} initialMessage={q} />
        </div>
      </div>
    </div>
  )
}