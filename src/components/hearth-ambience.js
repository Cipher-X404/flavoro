/**
 * Procedural Live-Oak Hearth Fire Audio Ambience
 * ---------------------------------------------------------------------------
 * Uses Web Audio API to procedurally generate the organic sound of a
 * crackling live-oak wood fire:
 *  - Low frequency filtered brown noise for the deep warm firebox rumble
 *  - High-pass filtered intermittent micro-bursts for organic timber crackles & pops
 *  - Gentle sinusoidal modulation for the natural breathing draft of the hearth
 *
 * 100% synthesized in the browser — 0 KB external audio files, works offline,
 * and completely silent until the guest clicks the toggle.
 */

class HearthAmbience {
  constructor() {
    this.ctx = null
    this.isPlaying = false
    this.masterGain = null
    this.crackTimer = null
  }

  initAudio() {
    if (this.ctx) return
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    this.ctx = new AudioCtx()

    // Master volume gain with gentle ramp
    this.masterGain = this.ctx.createGain()
    this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime)
    this.masterGain.connect(this.ctx.destination)

    // 1. Warm Firebox Rumble (Pink/Brown noise passed through low-pass resonant filter)
    const bufferSize = this.ctx.sampleRate * 2
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate)
    const output = noiseBuffer.getChannelData(0)
    let lastOut = 0.0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      output[i] = (lastOut + 0.02 * white) / 1.02
      lastOut = output[i]
      output[i] *= 3.5 // scale
    }

    const whiteNoise = this.ctx.createBufferSource()
    whiteNoise.buffer = noiseBuffer
    whiteNoise.loop = true

    const lowFilter = this.ctx.createBiquadFilter()
    lowFilter.type = 'lowpass'
    lowFilter.frequency.setValueAtTime(280, this.ctx.currentTime)
    lowFilter.Q.setValueAtTime(1.8, this.ctx.currentTime)

    const rumbleGain = this.ctx.createGain()
    rumbleGain.gain.setValueAtTime(0.18, this.ctx.currentTime)

    whiteNoise.connect(lowFilter)
    lowFilter.connect(rumbleGain)
    rumbleGain.connect(this.masterGain)
    whiteNoise.start()

    // 2. Draft Breather (Low frequency oscillator to simulate air draft moving the coals)
    const lfo = this.ctx.createOscillator()
    lfo.frequency.setValueAtTime(0.35, this.ctx.currentTime)
    const lfoGain = this.ctx.createGain()
    lfoGain.gain.setValueAtTime(45, this.ctx.currentTime)
    lfo.connect(lfoGain)
    lfoGain.connect(lowFilter.frequency)
    lfo.start()
  }

  playCrack() {
    if (!this.isPlaying || !this.ctx) return

    // Create an individual timber snap/pop
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    const filter = this.ctx.createBiquadFilter()

    osc.type = Math.random() > 0.4 ? 'triangle' : 'sine'
    // Crack pitch varies between 900Hz and 3200Hz
    const freq = 900 + Math.random() * 2300
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime)

    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(freq, this.ctx.currentTime)
    filter.Q.setValueAtTime(3.5, this.ctx.currentTime)

    const now = this.ctx.currentTime
    const duration = 0.02 + Math.random() * 0.04
    const crackVol = 0.08 + Math.random() * 0.16

    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(crackVol, now + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

    osc.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain)

    osc.start(now)
    osc.stop(now + duration + 0.01)

    // Schedule next crackle organically (between 40ms and 360ms)
    const nextInterval = 40 + Math.random() * 320
    this.crackTimer = setTimeout(() => this.playCrack(), nextInterval)
  }

  toggle() {
    this.initAudio()
    if (!this.ctx) return false

    if (this.ctx.state === 'suspended') {
      this.ctx.resume()
    }

    if (this.isPlaying) {
      // Fade out
      this.masterGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.6)
      clearTimeout(this.crackTimer)
      this.isPlaying = false
    } else {
      // Fade in
      this.isPlaying = true
      this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime)
      this.masterGain.gain.linearRampToValueAtTime(0.5, this.ctx.currentTime + 1.2)
      this.playCrack()
    }
    return this.isPlaying
  }
}

export const hearthSound = new HearthAmbience()

export function initHearthAmbienceUI(root = document) {
  // If button already exists, skip
  if (root.querySelector('.hearth-ambience-bar')) return () => {}

  const bar = document.createElement('div')
  bar.className = 'hearth-ambience-bar'
  bar.innerHTML = `
    <button type="button" class="hearth-audio-btn" id="hearth-audio-toggle" aria-pressed="false" aria-label="Toggle wood-fire hearth sound ambience" title="Listen to the live-oak hearth fire">
      <span class="hearth-flame-icon">🔥</span>
      <span class="hearth-audio-bars" aria-hidden="true">
        <span class="bar bar-1"></span>
        <span class="bar bar-2"></span>
        <span class="bar bar-3"></span>
      </span>
      <span class="hearth-audio-label">Hearth Fire Ambience: <b id="hearth-audio-state">Off</b></span>
    </button>
  `

  document.body.appendChild(bar)

  const btn = bar.querySelector('#hearth-audio-toggle')
  const stateLabel = bar.querySelector('#hearth-audio-state')
  const bars = bar.querySelector('.hearth-audio-bars')

  btn.addEventListener('click', () => {
    const active = hearthSound.toggle()
    btn.classList.toggle('is-playing', active)
    btn.setAttribute('aria-pressed', String(active))
    if (stateLabel) stateLabel.textContent = active ? 'Listening' : 'Off'
  })

  return () => bar.remove()
}
