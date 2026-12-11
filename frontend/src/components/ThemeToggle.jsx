import { Sun, Moon, SunMoon } from 'lucide-react'
import { useTheme } from '../theme'

const NEXT = { auto: 'day', day: 'night', night: 'auto' }
const LABEL = { auto: 'Auto', day: 'Day', night: 'Night' }

export default function ThemeToggle() {
  const { pref, setPref } = useTheme()
  const Icon = pref === 'day' ? Sun : pref === 'night' ? Moon : SunMoon
  return (
    <button
      onClick={() => setPref(NEXT[pref])}
      title={pref === 'auto' ? 'Auto: the sky follows the time of day' : `${LABEL[pref]} sky`}
      aria-label={`Theme: ${LABEL[pref]}. Click to change`}
      className="flex h-10 items-center gap-1.5 rounded-full bg-card px-3 text-xs font-medium text-muted shadow-sm hover:text-white"
    >
      <Icon size={18} /> {LABEL[pref]}
    </button>
  )
}