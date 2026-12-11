import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { initTheme } from './theme'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Home from './pages/Home'
import Send from './pages/Send'
import Abroad from './pages/Abroad'
import Track from './pages/Track'
import History from './pages/History'
import KiteAI from './pages/KiteAI'
import Profile from './pages/Profile'
import MyQR from './pages/MyQR'
import Scan from './pages/Scan'
import Banks from './pages/Banks'
import AutoPay from './pages/AutoPay'
import Receipt from './pages/Receipt'
import Verify from './pages/Verify'
import KiteStrings from './pages/KiteStrings'
import SnapSplit from './pages/SnapSplit'
import News from './pages/News'
import KiteAIWidget from './components/KiteAIWidget'
import BottomNav from './components/BottomNav'
import PinGate from './components/PinGate'

initTheme() // 🌅🌌 apply Day/Night sky before the first screen paints

const NAV_ON = ['/', '/history', '/me', '/news']

function Protected({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="p-8 text-muted">Loading…</div>
  return user ? children : <Navigate to="/login" replace />
}

export default function App() {
  const { pathname } = useLocation()
  const showNav = NAV_ON.includes(pathname)

  return (
    <div className={`mx-auto min-h-screen max-w-md ${showNav ? 'pb-28' : ''}`}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/" element={<Protected><Home /></Protected>} />
        <Route path="/send" element={<Protected><Send /></Protected>} />
        <Route path="/abroad" element={<Protected><Abroad /></Protected>} />
        <Route path="/track/:ref" element={<Protected><Track /></Protected>} />
        <Route path="/history" element={<Protected><History /></Protected>} />
        <Route path="/ai" element={<Protected><KiteAI /></Protected>} />
        <Route path="/me" element={<Protected><Profile /></Protected>} />
        <Route path="/my-qr" element={<Protected><MyQR /></Protected>} />
        <Route path="/scan" element={<Protected><Scan /></Protected>} />
        <Route path="/banks" element={<Protected><Banks /></Protected>} />
        <Route path="/autopay" element={<Protected><AutoPay /></Protected>} />
        <Route path="/receipt/:ref" element={<Protected><Receipt /></Protected>} />
        <Route path="/verify" element={<Protected><Verify /></Protected>} />
        <Route path="/strings" element={<Protected><KiteStrings /></Protected>} />
        <Route path="/split" element={<Protected><SnapSplit /></Protected>} />
        <Route path="/news" element={<Protected><News /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {showNav && <BottomNav />}
      <KiteAIWidget />
      <PinGate />
    </div>
  )
}