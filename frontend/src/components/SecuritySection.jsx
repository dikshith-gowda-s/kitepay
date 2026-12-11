import { useEffect, useState } from 'react'
import { Fingerprint, Trash2, Plus, ShieldCheck } from 'lucide-react'
import api, { errorMessage } from '../api'
import { passkeySupported, listPasskeys, registerPasskey } from '../passkey'

export default function SecuritySection() {
  const [supported, setSupported] = useState(false)
  const [keys, setKeys] = useState([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  const load = () => listPasskeys().then(setKeys).catch(() => {})

  useEffect(() => {
    passkeySupported().then(setSupported)
    load()
  }, [])

  async function add() {
    setBusy(true)
    setError('')
    setMsg('')
    try {
      await registerPasskey() // Touch ID → then your PIN
      setMsg('Fingerprint added 👆 You can now pay with Touch ID.')
      load()
    } catch (e) {
      setError(e?.name === 'NotAllowedError' ? 'Fingerprint setup cancelled.' : errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function remove(k) {
    if (!window.confirm(`Remove ${k.label}?`)) return
    await api.delete(`/passkeys/${k.id}`)
    load()
  }

  return (
    <section>
      <h2 className="mb-2 px-1 text-xs font-semibold tracking-wider text-muted uppercase">Security</h2>
      <div className="space-y-3 rounded-2xl bg-card p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal/15 text-teal"><Fingerprint size={20} /></span>
          <div className="flex-1">
            <p className="font-medium">Pay with fingerprint</p>
            <p className="text-xs text-muted">Touch ID via passkeys · your fingerprint never leaves this device</p>
          </div>
        </div>

        {keys.map((k) => (
          <div key={k.id} className="flex items-center gap-3 rounded-xl bg-page px-3 py-2 text-sm">
            <ShieldCheck size={16} className="text-teal" />
            <span className="flex-1">{k.label}</span>
            <button onClick={() => remove(k)} aria-label={`Remove ${k.label}`} className="rounded-full p-1.5 text-muted hover:text-red-400">
              <Trash2 size={16} />
            </button>
          </div>
        ))}

        {msg && <p className="rounded-xl bg-teal/10 px-3 py-2 text-sm text-teal">{msg}</p>}
        {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}

        {supported ? (
          <button onClick={add} disabled={busy} className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-teal font-semibold text-ink disabled:opacity-50">
            <Plus size={18} /> {busy ? 'Waiting for Touch ID…' : keys.length ? 'Add another fingerprint' : 'Add fingerprint'}
          </button>
        ) : (
          <p className="text-xs text-muted">This device or browser has no fingerprint sensor available. Your PIN keeps payments safe.</p>
        )}
      </div>
    </section>
  )
}