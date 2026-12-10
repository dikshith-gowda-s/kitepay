import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { errorMessage } from '../api'
import { useAuth } from '../AuthContext'
import Field from '../components/Field'

export default function Signup() {
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { saveSession } = useAuth()
  const navigate = useNavigate()
  const set = (key) => (v) => setForm({ ...form, [key]: v })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post('/auth/signup', form)
      await saveSession(data.token)
      navigate('/')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center px-6">
      <h1 className="text-3xl font-bold">Create your <span className="text-teal">KitePay</span> account</h1>
      <p className="mt-1 text-muted">You get ₹10,000 of test money to try it out.</p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="Full name" value={form.fullName} onChange={set('fullName')} />
        <Field label="Email" type="email" value={form.email} onChange={set('email')} />
        <Field label="Mobile number" value={form.phone} onChange={set('phone')} placeholder="10-digit number" />
        <Field label="Password" type="password" value={form.password} onChange={set('password')} placeholder="At least 8 characters" />
        {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
        <button disabled={busy} className="h-12 w-full rounded-full bg-teal font-semibold text-ink disabled:opacity-60">
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Already have an account? <Link to="/login" className="text-teal">Log in</Link>
      </p>
    </div>
  )
}