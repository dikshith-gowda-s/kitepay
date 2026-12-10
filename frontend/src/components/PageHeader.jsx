import { useNavigate } from 'react-router-dom'

export default function PageHeader({ title, onBack }) {
  const navigate = useNavigate()
  return (
    <header className="flex items-center gap-2 py-3">
      <button
        onClick={onBack ?? (() => navigate('/'))}
        aria-label="Back"
        className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-card"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
      </button>
      <h1 className="text-lg font-semibold">{title}</h1>
    </header>
  )
}