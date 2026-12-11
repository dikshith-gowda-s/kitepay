// 👆 WebAuthn helpers: Touch ID / fingerprint via the browser's passkey API
import api from './api'

const enc = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const dec = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

export async function passkeySupported() {
  try {
    return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
  } catch {
    return false
  }
}

export async function listPasskeys() {
  return (await api.get('/passkeys')).data
}

/** Setup: Touch ID creates a key pair; only the public key is sent to KitePay */
export async function registerPasskey() {
  const { data: o } = await api.post('/passkeys/register/options')
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: dec(o.challenge),
      rp: { id: o.rpId, name: 'KitePay' },
      user: { id: dec(o.userId), name: o.userName, displayName: o.displayName },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }], // ES256
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      excludeCredentials: o.excludeIds.map((id) => ({ type: 'public-key', id: dec(id) })),
      attestation: 'none',
      timeout: 60000,
    },
  })
  const publicKey = cred.response.getPublicKey?.()
  if (!publicKey) throw new Error('This browser cannot add a fingerprint. Try the latest Chrome.')
  const label = navigator.userAgent.includes('Mac') ? 'Touch ID · this Mac' : 'Fingerprint · this device'
  await api.post('/passkeys/register', {
    credentialId: enc(cred.rawId),
    clientDataJSON: enc(cred.response.clientDataJSON),
    publicKey: enc(publicKey),
    algorithm: cred.response.getPublicKeyAlgorithm(),
    label,
  })
}

/** Paying: Touch ID signs the server's one-time challenge */
export async function approveWithPasskey() {
  const { data: o } = await api.post('/passkeys/challenge')
  const a = await navigator.credentials.get({
    publicKey: {
      challenge: dec(o.challenge),
      rpId: o.rpId,
      allowCredentials: o.allowIds.map((id) => ({ type: 'public-key', id: dec(id) })),
      userVerification: 'required',
      timeout: 60000,
    },
  })
  return [enc(a.rawId), enc(a.response.clientDataJSON), enc(a.response.authenticatorData), enc(a.response.signature)].join('.')
}