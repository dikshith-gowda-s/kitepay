import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'

export default function PageHeader({ title, onBack }) {
  const navigate = useNavigate()
  return (
    <header className="flex items-center gap-2 py-3">
      <button
        onClick={onBack ?? (() => navigate('/'))}
        aria-label="Back"
        className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-card hover:text-white"
      >
        <ChevronLeft size={24} />
      </button>
      <h1 className="text-lg font-semibold">{title}</h1>
    </header>
  )
}