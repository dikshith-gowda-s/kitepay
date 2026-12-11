import { useState } from 'react'
import { Volume2, VolumeX, LogOut, Copy, Check, ShieldCheck } from 'lucide-react'
import { useAuth } from '../AuthContext'
import { isSoundOn, setSoundOn, playPaymentSuccess } from '../sounds'
import BottomNav from '../components/BottomNav'

export default function Profile() {
  const { user, logout } = useAuth()
  const [sound, setSound] = useState(isSoundOn())
  const [copied, setCopied] = useState(false)

  function toggleSound() {
    const next = !sound
    setSound(next)
    setSoundOn(next)
    if (next) playPaymentSuccess() // preview
  }

  async function copyId() {
    try {
      await navigator.clipboard.writeText(user.kitepayId)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="space-y-6 px-4 pt-5 pb-32">
      <h1 className="text-xl font-bold">You</h1>

      <section className="flex flex-col items-center gap-3 rounded-3xl bg-card p-6 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-kite text-3xl font-bold text-ink">
          {user.fullName[0]}
        </span>
        <p className="text-lg font-semibold">{user.fullName}</p>
        <button onClick={copyId} className="flex items-center gap-1.5 rounded-full bg-teal/15 px-3 py-1 text-sm text-teal">
          {user.kitepayId} {copied ? <Check size={14} /> : <Copy size={14} />}
        </button>
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <ShieldCheck size={14} /> Protected by KiteGuard
        </span>
      </section>

      <section className="divide-y divide-card2 overflow-hidden rounded-2xl bg-card">
        <button onClick={toggleSound} className="flex w-full items-center gap-3 px-4 py-4 hover:bg-card2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal/15 text-teal">
            {sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </span>
          <span className="flex-1 text-left">
            <span className="block font-medium">Payment sound</span>
            <span className="block text-xs text-muted">🪁 Kite Rise after every payment</span>
          </span>
          <span className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${sound ? 'bg-teal' : 'bg-card2'}`}>
            <span className={`h-5 w-5 rounded-full bg-white transition ${sound ? 'translate-x-5' : ''}`} />
          </span>
        </button>
        <button onClick={logout} className="flex w-full items-center gap-3 px-4 py-4 text-red-300 hover:bg-card2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/15">
            <LogOut size={20} />
          </span>
          <span className="flex-1 text-left font-medium">Log out</span>
        </button>
      </section>

      <p className="text-center text-xs text-muted">KitePay · Pay light. Fly far. 🪁</p>
      <BottomNav />
    </div>
  )
}