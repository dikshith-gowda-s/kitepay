import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './AuthContext'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Home from './pages/Home'
import Send from './pages/Send'
import Abroad from './pages/Abroad'
import Track from './pages/Track'
import History from './pages/History'
import KiteAI from './pages/KiteAI'
import KiteAIWidget from './components/KiteAIWidget'

function Protected({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="p-8 text-muted">Loading…</div>
  return user ? children : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <div className="mx-auto min-h-screen max-w-md">
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/" element={<Protected><Home /></Protected>} />
        <Route path="/send" element={<Protected><Send /></Protected>} />
        <Route path="/abroad" element={<Protected><Abroad /></Protected>} />
        <Route path="/track/:ref" element={<Protected><Track /></Protected>} />
        <Route path="/history" element={<Protected><History /></Protected>} />
        <Route path="/ai" element={<Protected><KiteAI /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
                <KiteAIWidget />
    </div>
  )
}