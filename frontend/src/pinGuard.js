// 🔐 Adds the KitePay PIN to every payment request, and asks again if it was wrong.
import api from './api'

const HEADER = 'X-KitePay-Pin'
const PROTECTED = [/\/payments\/send$/, /\/international\/send$/, /\/autopay$/, /\/autopay\/\d+\/run$/]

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
    autopay: /\/autopay$/.test(cfg.url ?? ''),
    error: cfg.__pinError,
  }
}

api.interceptors.request.use(async (cfg) => {
  if (!isProtected(cfg) || !prompt) return cfg
  const pin = await prompt(details(cfg))
  if (!pin) throw new Error('Payment cancelled')
  if (cfg.headers?.set) cfg.headers.set(HEADER, pin)
  else cfg.headers[HEADER] = pin
  return cfg
})

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const cfg = error.config
    const msg = error.response?.data?.message ?? error.response?.data?.error ?? ''
    if (cfg && isProtected(cfg) && error.response?.status === 403 && /PIN/i.test(msg)) {
      cfg.__pinError = msg
      return api(cfg) // show the PIN pad again, with the error
    }
    return Promise.reject(error)
  }
)