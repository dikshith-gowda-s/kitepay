import { useId } from 'react'

/** KitePay's own kite: a teal→orange diamond with a wavy tail */
export default function Kite({ className, style }) {
  const id = 'kite' + useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 120 200" className={className} style={style} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2FD3C1" />
          <stop offset="100%" stopColor="#FF9A4D" />
        </linearGradient>
      </defs>
      <path d="M60 4 L104 56 L60 120 L16 56 Z" fill={`url(#${id})`} />
      <path d="M60 4 L60 120 M16 56 L104 56" stroke="#0E1116" strokeOpacity="0.35" strokeWidth="2" />
      <path d="M60 120 C 50 140, 72 150, 60 168 S 52 190, 62 198" fill="none" stroke="#FF9A4D" strokeWidth="2" strokeLinecap="round" />
      <path d="M54 142 l8 -4 l-2 8 z M62 166 l8 -4 l-2 8 z" fill="#2FD3C1" />
    </svg>
  )
}