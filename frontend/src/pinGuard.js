// 🔐 Adds the approval (fingerprint or PIN) to every payment request, and asks again if the PIN was wrong.
import api from './api'

const PIN = 'X-KitePay-Pin'
const PASSKEY = 'X-KitePay-Passkey'
const PROTECTED = [
  /\/payments\/send$/,
  /\/international\/send$/,
  /\/autopay$/,
  /\/autopay\/\d+\/run$/,
  /\/passkeys\/register$/,
  /\/strings$/,
  /\/strings\/\d+\/run$/,
]

let prompt = null // set by <PinGate />

export function registerPinPrompt(fn) {
  prompt = fn
  return () => {
    if (prompt === fn) prompt = null
  }
}

const isProtected = (cfg) =>
  cfg.method?.toLowerCase() === 'post' && PROTECTED.some((r) => r.test(cfg.url ?? ''))

function details(cfg) {
  const url = cfg.url ?? ''
  if (/\/strings/.test(url)) return { error: cfg.__pinError } // activating a rule: no amount line
  let d = cfg.data
  if (typeof d === 'string') {
    try {
      d = JSON.parse(d)
    } catch {
      d = {}
    }
  }
  return {
    amount: d?.amount,
    to: d?.toKitepayId ?? (d?.toCurrency ? `${d.recipientName || 'recipient'} (${d.toCurrency})` : null),
    autopay: /\/autopay$/.test(url),
    addingPasskey: /\/passkeys\/register$/.test(url),
    error: cfg.__pinError,
  }
}

function setHeader(cfg, name, value) {
  if (cfg.headers?.set) cfg.headers.set(name, value)
  else cfg.headers[name] = value
}

function clearHeader(cfg, name) {
  if (cfg.headers?.delete) cfg.headers.delete(name)
  else delete cfg.headers[name]
}

api.interceptors.request.use(async (cfg) => {
  if (!isProtected(cfg) || !prompt) return cfg
  const result = await prompt(details(cfg)) // { pin } or { passkey }
  if (!result) throw new Error('Cancelled')
  clearHeader(cfg, PIN)
  clearHeader(cfg, PASSKEY)
  if (result.passkey) setHeader(cfg, PASSKEY, result.passkey)
  else setHeader(cfg, PIN, result.pin)
  return cfg
})

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const cfg = error.config
    const msg = error.response?.data?.message ?? error.response?.data?.error ?? ''
    if (cfg && isProtected(cfg) && error.response?.status === 403 && /PIN|Fingerprint/i.test(msg)) {
      cfg.__pinError = msg
      return api(cfg) // show the pad again, with the error
    }
    return Promise.reject(error)
  }
)