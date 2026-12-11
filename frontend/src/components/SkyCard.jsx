import { Eye, EyeOff, ShieldCheck, Wind } from 'lucide-react'
import { inr } from '../api'
import { useTheme } from '../theme'
import Kite from './Kite'

const SKIES = {
  dawn: {
    bg: 'linear-gradient(160deg, #FFC48C 0%, #FFD9B8 40%, #A9DCEB 100%)',
    text: '#0E1116', sub: 'rgba(14,17,22,0.65)', accent: '#0B6F65', chip: 'rgba(255,255,255,0.55)',
  },
  day: {
    bg: 'linear-gradient(170deg, #4FC1F0 0%, #9EDDF5 55%, #DDF4FB 100%)',
    text: '#0E1116', sub: 'rgba(14,17,22,0.62)', accent: '#0B6F65', chip: 'rgba(255,255,255,0.55)',
  },
  dusk: {
    bg: 'linear-gradient(165deg, #2E3270 0%, #A8507A 55%, #FF9A4D 100%)',
    text: '#FFFFFF', sub: 'rgba(255,255,255,0.78)', accent: '#7FF0E3', chip: 'rgba(255,255,255,0.18)',
  },
  night: {
    bg: 'radial-gradient(120% 80% at 90% 0%, rgba(47,211,193,0.28), transparent 60%), radial-gradient(80% 60% at 0% 100%, rgba(255,154,77,0.18), transparent 60%), #141a24',
    text: '#FFFFFF', sub: 'rgba(255,255,255,0.65)', accent: '#2FD3C1', chip: 'rgba(47,211,193,0.15)',
  },
}

const STARS = [[10, 38], [22, 60], [8, 74], [32, 48], [16, 28], [40, 66], [6, 54], [28, 84]]

/** 🪁 Kite altitude: spend less than last week → kite flies higher */
function altitudeOf(thisWeek, lastWeek) {
  if (thisWeek === 0 && lastWeek === 0) return { alt: 0.6, label: 'Ready for take-off' }
  if (lastWeek === 0) return { alt: 0.45, label: 'First week in the sky' }
  const change = (thisWeek - lastWeek) / lastWeek
  const alt = Math.min(0.95, Math.max(0.1, 0.55 - change * 0.5))
  const pct = Math.round(Math.abs(change) * 100)
  if (change <= -0.05) return { alt, label: `Flying high · ${pct}% less spent than last week` }
  if (change >= 0.05) return { alt, label: `Kite dipping · ${pct}% more spent than last week` }
  return { alt, label: 'Steady flight · same as last week' }
}

function Sparkline({ values, color }) {
  const max = Math.max(...values, 1)
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${28 - (v / max) * 24}`).join(' ')
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="ml-auto h-8 w-24" aria-hidden="true">
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export default function SkyCard({ name, kitepayId, balance, showBalance, onToggleBalance, week, thisWeek, lastWeek }) {
  const { sky } = useTheme()
  const s = SKIES[sky]
  const flight = altitudeOf(thisWeek, lastWeek)
  const kiteTop = 8 + (1 - flight.alt) * 64

  return (
    <section
      className="relative overflow-hidden rounded-3xl p-5 shadow-lg transition-[background] duration-700"
      style={{ background: s.bg, color: s.text }}
    >
      {/* 🌌 Night: stars + crescent moon */}
      {sky === 'night' &&
        STARS.map(([top, left], i) => (
          <span
            key={i}
            className="twinkle absolute h-1 w-1 rounded-full"
            style={{ top: `${top}%`, left: `${left}%`, background: '#ffffff', animationDelay: `${i * 0.4}s` }}
          />
        ))}
      {sky === 'night' && (
        <span className="absolute top-5 left-[58%] h-7 w-7 rounded-full" style={{ boxShadow: 'inset -7px -3px 0 0 #F4F1E1' }} />
      )}

      {/* ☀️ Day: sun */}
      {sky === 'day' && (
        <span
          className="absolute -top-7 left-[52%] h-20 w-20 rounded-full"
          style={{ background: '#FFE27A', boxShadow: '0 0 60px 20px rgba(255,226,122,0.55)' }}
        />
      )}
      {/* 🌅🌇 Dawn / dusk: sun on the horizon */}
      {(sky === 'dawn' || sky === 'dusk') && (
        <span
          className="absolute -bottom-12 left-[40%] h-24 w-24 rounded-full"
          style={{ background: sky === 'dawn' ? '#FFD27A' : '#FFB070', boxShadow: '0 0 60px 25px rgba(255,190,110,0.5)' }}
        />
      )}
      {/* ☁️ Clouds */}
      {(sky === 'day' || sky === 'dawn') && (
        <>
          <span className="cloud-drift absolute top-10 left-[34%] h-5 w-20 rounded-full blur-[2px]" style={{ background: 'rgba(255,255,255,0.85)' }} />
          <span className="cloud-drift-slow absolute top-20 left-[58%] h-4 w-14 rounded-full blur-[2px]" style={{ background: 'rgba(255,255,255,0.7)' }} />
        </>
      )}

      {/* 🪁 The kite: its height shows your spending trend */}
      <Kite
        className="kite-float pointer-events-none absolute right-4 h-28 w-16 drop-shadow-lg"
        style={{ top: kiteTop, transition: 'top 1.2s ease' }}
      />

      <div className="relative">
        <p className="text-sm" style={{ color: s.sub }}>Hello, {name} 👋</p>
        <div className="mt-4 flex items-center gap-2 text-sm" style={{ color: s.sub }}>
          Wallet balance
          <button
            onClick={onToggleBalance}
            aria-label={showBalance ? 'Hide balance' : 'Show balance'}
            className="rounded-full p-1 hover:bg-black/10"
          >
            {showBalance ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <p className="mt-1 text-3xl font-bold tracking-tight">{showBalance ? inr(balance) : '₹ • • • • •'}</p>
        <p className="mt-1 text-sm font-medium" style={{ color: s.accent }}>{kitepayId}</p>
        <p className="mt-3 flex items-center gap-1.5 text-xs" style={{ color: s.sub }}>
          <Wind size={14} /> {flight.label}
        </p>

        <div className="mt-4 flex items-end justify-between">
          <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium" style={{ background: s.chip }}>
            <ShieldCheck size={14} /> KiteGuard on
          </span>
          <div className="text-right">
            <Sparkline values={week} color={s.accent} />
            <p className="text-[11px]" style={{ color: s.sub }}>This week {inr(thisWeek)}</p>
          </div>
        </div>
      </div>
    </section>
  )
}