// KitePay sounds, generated live with the Web Audio API (no audio files).

let ctx

function audio() {
  ctx ??= new (window.AudioContext || window.webkitAudioContext)()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

export function isSoundOn() {
  try {
    return localStorage.getItem('kitepay-sound') !== 'off'
  } catch {
    return true
  }
}

export function setSoundOn(on) {
  try {
    localStorage.setItem('kitepay-sound', on ? 'on' : 'off')
  } catch {
    /* ignore */
  }
}

// One note with a soft bell-like fade
function tone(ac, freq, start, dur, type, gain, out) {
  const osc = ac.createOscillator()
  const g = ac.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(gain, start + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  osc.connect(g).connect(out)
  osc.start(start)
  osc.stop(start + dur + 0.05)
}

// A short gust of wind: filtered noise sweeping upward
function whoosh(ac, start, out) {
  const length = Math.floor(ac.sampleRate * 0.5)
  const buffer = ac.createBuffer(1, length, ac.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1

  const src = ac.createBufferSource()
  src.buffer = buffer
  const filter = ac.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 1.2
  filter.frequency.setValueAtTime(400, start)
  filter.frequency.exponentialRampToValueAtTime(3000, start + 0.45)
  const g = ac.createGain()
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(0.12, start + 0.12)
  g.gain.exponentialRampToValueAtTime(0.0001, start + 0.5)

  src.connect(filter).connect(g).connect(out)
  src.start(start)
  src.stop(start + 0.5)
}

/** 🪁 "Kite Rise": wind + rising notes + sparkle. Plays after a successful payment. */
export function playPaymentSuccess() {
  if (!isSoundOn()) return
  try {
    const ac = audio()
    const t = ac.currentTime + 0.02
    const master = ac.createGain()
    master.gain.value = 0.6
    master.connect(ac.destination)

    whoosh(ac, t, master)
    // C5 → E5 → G5 → C6, climbing like a kite
    ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(ac, f, t + 0.08 + i * 0.07, 0.5, 'triangle', 0.25, master)
      tone(ac, f * 2, t + 0.08 + i * 0.07, 0.3, 'sine', 0.06, master)
    })
    // Sparkle at the top
    tone(ac, 1567.98, t + 0.42, 0.9, 'sine', 0.12, master)
    tone(ac, 2093.0, t + 0.48, 0.7, 'sine', 0.06, master)

    navigator.vibrate?.([30, 40, 60])
  } catch {
    /* sound is optional, never break a payment because of it */
  }
}

/** Soft "down" sound for a failed or blocked payment. */
export function playPaymentFailed() {
  if (!isSoundOn()) return
  try {
    const ac = audio()
    const t = ac.currentTime + 0.02
    const master = ac.createGain()
    master.gain.value = 0.5
    master.connect(ac.destination)
    tone(ac, 440, t, 0.25, 'triangle', 0.2, master)
    tone(ac, 349.23, t + 0.16, 0.4, 'triangle', 0.2, master)
    navigator.vibrate?.([80])
  } catch {
    /* ignore */
  }
}