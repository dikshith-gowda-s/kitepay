import { NavLink } from 'react-router-dom'
import { Home, Wallet, ScanLine, Sparkles, Newspaper } from 'lucide-react'

function Item({ to, label, icon: Icon, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex flex-col items-center gap-1 py-1 text-[11px] font-medium ${isActive ? 'text-teal' : 'text-muted hover:text-white'}`
      }
    >
      <Icon size={22} />
      {label}
    </NavLink>
  )
}

export default function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-3 z-40 px-3">
      <div className="mx-auto grid max-w-md grid-cols-5 items-end rounded-3xl border border-card2 bg-card/90 px-2 py-2 shadow-2xl backdrop-blur">
        <Item to="/" label="Home" icon={Home} end />
        <Item to="/history" label="Money" icon={Wallet} />
        <NavLink to="/scan" aria-label="Scan & Pay" className="-mt-9 flex flex-col items-center gap-1 text-[11px] font-medium text-muted">
          <span className="flex h-14 w-14 rotate-45 items-center justify-center rounded-2xl bg-kite text-ink shadow-lg shadow-kite/30 transition hover:scale-105">
            <ScanLine size={24} className="-rotate-45" />
          </span>
          <span className="mt-1.5">Scan</span>
        </NavLink>
        <Item to="/ai" label="KiteAI" icon={Sparkles} />
        <Item to="/news" label="News" icon={Newspaper} />
      </div>
    </nav>
  )
}