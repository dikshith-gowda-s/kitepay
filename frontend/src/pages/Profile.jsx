import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Volume2, VolumeX, LogOut, Copy, Check, ShieldCheck, Landmark, Repeat, QrCode,
  ChevronRight, Sun, Moon, SunMoon, LifeBuoy, Info,
} from 'lucide-react'
import { useAuth } from '../AuthContext'
import { isSoundOn, setSoundOn, playPaymentSuccess } from '../sounds'
import { useTheme } from '../theme'
import Kite from '../components/Kite'
import SecuritySection from '../components/SecuritySection'

function MenuRow({ to, icon: Icon, title, sub, onClick, right }) {
  const inner = (
    <>
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal/15 text-teal"><Icon size={20} /></span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block font-medium">{title}</span>
        {sub && <span className="block text-xs text-muted">{sub}</span>}
      </span>
      {right ?? <ChevronRight size={20} className="text-muted" />}
    </>
  )
  const cls = 'flex w-full items-center gap-3 px-4 py-3.5 hover:bg-card2'
  return to ? <Link to={to} className={cls}>{inner}</Link> : <button onClick={onClick} className={cls}>{inner}</button>
}

function Section({ title, children }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-xs font-semibold tracking-wider text-muted uppercase">{title}</h2>
      <div className="divide-y divide-card2 overflow-hidden rounded-2xl bg-card shadow-sm">{children}</div>
    </section>
  )
}

const THEMES = [
  ['auto', 'Auto', SunMoon],
  ['day', 'Day', Sun],
  ['night', 'Night', Moon],
]

export default function Profile() {
  const { user, logout } = useAuth()
  const { pref, setPref } = useTheme()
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
    <div className="space-y-6 px-4 pt-5 pb-6">
      <h1 className="text-xl font-bold">You</h1>

      <section className="flex flex-col items-center gap-3 rounded-3xl bg-card p-6 text-center shadow-sm">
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

      <Section title="Money">
        <MenuRow to="/banks" icon={Landmark} title="Bank accounts" sub="Link a bank · add money to wallet" />
        <MenuRow to="/autopay" icon={Repeat} title="AutoPay" sub="Rent, pocket money, bills on autopilot" />
        <MenuRow to="/my-qr" icon={QrCode} title="My QR" sub="Get paid by scan" />
      </Section>

            <SecuritySection />
      <Section title="Preferences">
        <div className="px-4 py-3.5">
          <p className="font-medium">Appearance</p>
          <p className="text-xs text-muted">Auto follows the sky: day theme by day, night theme by night</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {THEMES.map(([value, label, Icon]) => (
              <button
                key={value}
                onClick={() => setPref(value)}
                className={`flex h-11 items-center justify-center gap-1.5 rounded-xl text-sm ${
                  pref === value ? 'bg-teal/20 font-semibold text-teal' : 'bg-card2 text-muted'
                }`}
              >
                <Icon size={16} /> {label}
              </button>
            ))}
          </div>
        </div>
        <MenuRow
          onClick={toggleSound}
          icon={sound ? Volume2 : VolumeX}
          title="Payment sound"
          sub="Kite Rise after every payment"
          right={
            <span className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${sound ? 'bg-teal' : 'bg-card2'}`}>
              <span className={`h-5 w-5 rounded-full shadow transition ${sound ? 'translate-x-5' : ''}`} style={{ background: '#ffffff' }} />
            </span>
          }
        />
      </Section>

      <Section title="Help">
        <MenuRow to={`/ai?q=${encodeURIComponent('I need help with my KitePay account')}`} icon={LifeBuoy} title="Help & support" sub="Ask KiteAI's Support Agent" />
        <MenuRow icon={Info} title="About KitePay" sub="v1.0 · Java, Spring Boot, React, Gemini · 6 AI agents" right={<span />} onClick={() => {}} />
      </Section>

      <button onClick={logout} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-500/10 py-3.5 font-medium text-red-400 hover:bg-red-500/15">
        <LogOut size={18} /> Log out
      </button>

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
        <Kite className="h-5 w-3" /> KitePay · Pay light. Fly far.
      </p>
    </div>
  )
}