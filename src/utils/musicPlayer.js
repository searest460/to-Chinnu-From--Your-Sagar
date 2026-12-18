// Romantic music engine:
// 1. Automatically plays /public/music.mp3 if you drop your own song into public/music.mp3.
// 2. Otherwise plays a warm, dreamy built-in piano + strings composition via Web Audio API.

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

function createReverbImpulse(ctx, duration = 3.2, decay = 2.4) {
  const rate = ctx.sampleRate
  const length = Math.floor(rate * duration)
  const impulse = ctx.createBuffer(2, length, rate)
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch)
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay)
    }
  }
  return impulse
}

// Gentle romantic chord progression in F major (Fmaj7 -> Cmaj7 -> Dm7 -> Bbmaj7)
const CHORDS = [
  { pad: [53, 57, 60, 64], arp: [65, 69, 72, 76, 72, 69, 74, 72] }, // Fmaj7
  { pad: [48, 55, 60, 64], arp: [64, 67, 72, 76, 72, 67, 71, 67] }, // Cmaj7
  { pad: [50, 57, 60, 65], arp: [65, 69, 72, 77, 72, 69, 76, 72] }, // Dm7
  { pad: [46, 53, 57, 62], arp: [62, 65, 69, 74, 69, 65, 72, 69] }, // Bbmaj7
]

export class MusicPlayer {
  constructor() {
    this.mode = null // 'mp3' | 'synth'
    this.audioEl = null
    this.ctx = null
    this.master = null
    this.reverb = null
    this.muted = false
    this.started = false
    this.timer = null
    this.step = 0
  }

  async start() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        await this.ctx.resume()
      }
      if (this.audioEl && this.audioEl.paused) {
        this.audioEl.play().catch(() => {})
      }
      return
    }
    this.started = true

    // Check if a custom /music.mp3 exists in public/
    const hasCustomMp3 = await this.checkCustomMp3()
    if (hasCustomMp3) {
      this.startMp3()
    } else {
      this.startSynth()
    }
  }

  async checkCustomMp3() {
    try {
      const res = await fetch('/music.mp3', { method: 'HEAD' })
      if (!res.ok) return false
      const ct = (res.headers.get('content-type') || '').toLowerCase()
      return ct.startsWith('audio/') || ct.includes('octet-stream')
    } catch {
      return false
    }
  }

  startMp3() {
    this.mode = 'mp3'
    const audio = new Audio('/music.mp3')
    audio.loop = true
    audio.volume = 0
    this.audioEl = audio
    audio.play().catch(() => {})

    // Smooth 2.5s fade-in
    const targetVol = 0.72
    const t0 = performance.now()
    const fade = () => {
      if (!this.audioEl || this.muted) return
      const p = Math.min(1, (performance.now() - t0) / 2500)
      this.audioEl.volume = targetVol * p
      if (p < 1) requestAnimationFrame(fade)
    }
    requestAnimationFrame(fade)
  }

  startSynth() {
    this.mode = 'synth'
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    this.ctx = ctx

    const master = ctx.createGain()
    master.gain.setValueAtTime(0.0001, ctx.currentTime)
    master.gain.exponentialRampToValueAtTime(0.45, ctx.currentTime + 2.5)
    master.connect(ctx.destination)
    this.master = master

    // Warm reverb bus
    const convolver = ctx.createConvolver()
    convolver.buffer = createReverbImpulse(ctx, 3.4, 2.3)
    const wet = ctx.createGain()
    wet.gain.value = 0.42
    convolver.connect(wet)
    wet.connect(master)
    this.reverb = convolver

    this.step = 0
    const playStep = () => {
      if (!this.ctx || !this.started) return
      const now = this.ctx.currentTime
      const chordIdx = Math.floor(this.step / 8) % CHORDS.length
      const noteIdx = this.step % 8
      const chord = CHORDS[chordIdx]

      // Trigger warm sustained string pad at the start of each bar
      if (noteIdx === 0) {
        this.playPad(chord.pad, now, 7.6)
      }

      // Soft piano/harp melody note
      const midi = chord.arp[noteIdx]
      const vel = noteIdx === 0 || noteIdx === 3 ? 0.16 : 0.11
      this.playPianoNote(midi, now, 2.8, vel)

      this.step++
    }

    playStep()
    this.timer = setInterval(playStep, 920) // ~65 BPM dreamy pacing
  }

  playPianoNote(midi, time, duration, volume) {
    const ctx = this.ctx
    const freq = midiToFreq(midi)

    const osc1 = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    osc1.type = 'triangle'
    osc2.type = 'sine'
    osc1.frequency.setValueAtTime(freq, time)
    osc2.frequency.setValueAtTime(freq * 2, time)

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(2200, time)
    filter.frequency.exponentialRampToValueAtTime(520, time + duration)

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.linearRampToValueAtTime(volume, time + 0.035)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration)

    const osc2Gain = ctx.createGain()
    osc2Gain.gain.value = 0.18

    osc1.connect(filter)
    osc2.connect(osc2Gain)
    osc2Gain.connect(filter)
    filter.connect(gain)
    gain.connect(this.master)
    gain.connect(this.reverb)

    osc1.start(time)
    osc2.start(time)
    osc1.stop(time + duration + 0.05)
    osc2.stop(time + duration + 0.05)
  }

  playPad(midis, time, duration) {
    const ctx = this.ctx
    const padGain = ctx.createGain()
    padGain.gain.setValueAtTime(0.0001, time)
    padGain.gain.linearRampToValueAtTime(0.042, time + 2.0)
    padGain.gain.setValueAtTime(0.042, time + duration - 2.2)
    padGain.gain.exponentialRampToValueAtTime(0.0001, time + duration)

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 880
    filter.connect(padGain)
    padGain.connect(this.master)
    padGain.connect(this.reverb)

    for (const midi of midis) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(midiToFreq(midi), time)
      osc.connect(filter)
      osc.start(time)
      osc.stop(time + duration + 0.1)
    }
  }

  setMuted(muted) {
    this.muted = muted
    if (this.mode === 'mp3' && this.audioEl) {
      this.audioEl.muted = muted
    } else if (this.mode === 'synth' && this.master && this.ctx) {
      const now = this.ctx.currentTime
      this.master.gain.cancelScheduledValues(now)
      this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now)
      this.master.gain.exponentialRampToValueAtTime(muted ? 0.0001 : 0.45, now + 0.3)
    }
  }

  stop() {
    this.started = false
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
    if (this.audioEl) {
      this.audioEl.pause()
      this.audioEl = null
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {})
      this.ctx = null
    }
  }
}
