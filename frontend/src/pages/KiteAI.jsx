import { useNavigate } from 'react-router-dom'
import ChatPanel from '../components/ChatPanel'

export default function KiteAI() {
  const navigate = useNavigate()

  return (
    <div className="h-screen bg-ink text-white">
      <div className="mx-auto flex h-full max-w-md flex-col">
        <header className="flex items-center gap-4 px-4 py-5">
          <button onClick={() => navigate('/')} aria-label="Back" className="text-2xl">
            ‹
          </button>
          <div>
            <h1 className="text-xl font-bold">KiteAI</h1>
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <span className="h-2 w-2 rounded-full bg-green-400" /> 6 agents online
            </p>
          </div>
        </header>
        <div className="min-h-0 flex-1">
          <ChatPanel />
        </div>
      </div>
    </div>
  )
}