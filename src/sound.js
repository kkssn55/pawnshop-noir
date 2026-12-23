import { jazz } from './jazz.js'

// Entire soundtrack synthesized locally. Nothing starts before a user gesture.
export class Sound {
  constructor(muted, onChange = () => {}) {
    this.onChange = onChange
    this.muted = muted
    this.ctx = null
    this.paused = false
    this.missed = null
  }

  // What the button shows. A refused start turns it off as well, without
  // changing what the player chose.
  get on() { return !this.muted && !this.refused && !this.unavailable }

  // The clock of any other context stands still. Everything scheduled on it
  // would sound at once when it goes on, for example after a phone call.
  get running() { return this.ctx?.state === 'running' }

  unlock() {
    if (this.muted || this.paused || this.unavailable) return
    try {
      if (!this.ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext
        if (!Audio) {
          this.unavailable = true
          return this.onChange()
        }
        const ctx = this.ctx = new Audio()
        this.main = ctx.createGain()
        this.main.gain.value = 0.52
        this.main.connect(ctx.destination)
        const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
        const samples = noise.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
        this.noise = noise
        // A quiet band of continuous rain under the counter sounds.
        const source = ctx.createBufferSource()
        source.buffer = noise
        source.loop = true
        const filter = ctx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = 1560
        const rain = ctx.createGain()
        rain.gain.value = 0.047
        source.connect(filter).connect(rain).connect(this.main)
        source.start()
        const schedule = jazz(ctx, this.main, noise)
        const fill = () => {
          if (!this.muted && !this.paused && ctx.state === 'running') {
            try { schedule() } catch { this.settle(ctx, true) }
          }
        }
        this.bandTimer = setInterval(fill, 350)
        fill()
      }
      const { ctx } = this
      if (this.running) return this.settle(ctx, false)
      // An iPhone can leave a start unanswered. That is a refusal as well.
      this.deadline ??= setTimeout(() => this.settle(ctx, true), 5000)
      ctx.resume()?.then(() => this.settle(ctx, false), () => this.settle(ctx, true))
    } catch {
      this.settle(this.ctx, true)
    }
  }

  // A phone call or another app can keep the speaker for a while. Drop the
  // refused context, so that the next gesture starts over with a new one.
  // The answer can arrive after that has already happened.
  settle(ctx, refused) {
    if (ctx !== this.ctx) return
    const { missed } = this
    this.missed = null
    this.deadline = clearTimeout(this.deadline)
    if (refused) {
      clearInterval(this.bandTimer)
      try { this.main?.disconnect() } catch { /* Audio session ended. */ }
      try { ctx?.close()?.catch(() => {}) } catch { /* Already closed. */ }
      this.ctx = null
    }
    if (refused !== !!this.refused) {
      this.refused = refused
      this.onChange()
    }
    // The tap that starts the speaker is over before the speaker is ready.
    if (!refused && missed && performance.now() - missed.at < 2000) this.play(missed.sound, missed.streak)
  }

  setMuted(muted) {
    this.muted = muted
    if (!muted) this.unlock()
    if (this.ctx) this.main.gain.setTargetAtTime(muted ? 0 : 0.52, this.ctx.currentTime, 0.018)
  }

  pause(hidden) {
    this.paused = hidden
    this.deadline = clearTimeout(this.deadline)
    if (!this.ctx) return
    if (!hidden && !this.muted) return this.unlock()
    try { this.ctx.suspend()?.catch(() => {}) } catch { /* Already interrupted. */ }
  }

  tone(from, to, start, length, volume, type = 'sine') {
    const ctx = this.ctx
    const t = start + ctx.currentTime
    const node = ctx.createOscillator()
    const env = ctx.createGain()
    node.type = type
    node.frequency.setValueAtTime(from, t)
    node.frequency.exponentialRampToValueAtTime(to, t + length)
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(volume, t + 0.005)
    env.gain.exponentialRampToValueAtTime(0.0001, t + length)
    node.connect(env).connect(this.main)
    node.start(t)
    node.stop(t + length + 0.02)
  }

  hit(hz, start, duration, volume) {
    const ctx = this.ctx
    const source = ctx.createBufferSource()
    source.buffer = this.noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = hz
    const env = ctx.createGain()
    const t = start + ctx.currentTime
    env.gain.setValueAtTime(volume, t)
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    source.connect(filter).connect(env).connect(this.main)
    source.start(t)
    source.stop(t + duration)
  }

  heartbeat(pressure) {
    if (!this.running || this.muted || this.paused) return
    const gain = 0.08 + pressure ** 2 * 0.38
    this.tone(113, 47, 0, 0.223, gain)
    this.tone(134, 53, 0.15, 0.166, gain * 0.7)
    this.hit(144, 0.008, 0.117, gain * 0.38)
  }

  play(sound, streak = 0) {
    if (this.muted || this.paused || this.unavailable) return
    if (!this.running) return void (this.missed = { sound, streak, at: performance.now() })
    switch (sound) {
      case 'light':
        this.hit(3400, 0, 0.057, 0.54)
        this.tone(810, 350, 0, 0.054, 0.21, 'triangle')
        this.hit(1750, 0.062, 0.081, 0.34)
        break
      case 'wood':
        this.hit(670, 0, 0.165, 0.49)
        this.tone(167, 82, 0, 0.26, 0.59)
        this.tone(267, 139, 0.017, 0.096, 0.19)
        this.hit(340, 0.103, 0.061, 0.29)
        break
      case 'coins':
        for (const [i, pitch] of [1138, 1354, 1016, 1660].entries()) {
          const time = i * 0.079
          this.hit(4800, time, 0.076, 0.134)
          this.tone(pitch, pitch * 0.985, time, 0.347, 0.124)
          this.tone(2.31 * pitch, 2.29 * pitch, time, 0.168, 0.046)
        }
        break
      case 'uv':
        this.hit(5270, 0, 0.11, 0.33)
        this.hit(3100, 0.112, 0.29, 0.22)
        this.tone(74, 121, 0.075, 0.6, 0.13, 'sawtooth')
        this.tone(2031, 2035, 0.165, 0.37, 0.038)
        break
      case 'magnet':
        this.tone(118, 663, 0, 0.15, 0.18, 'triangle')
        this.hit(1280, 0.131, 0.19, 0.7)
        this.tone(916, 554, 0.134, 0.093, 0.38)
        this.tone(2256, 2223, 0.142, 0.52, 0.126)
        break
      case 'acid':
        this.tone(840, 311, 0, 0.146, 0.21)
        this.hit(3780, 0.117, 0.95, 0.63)
        this.hit(5580, 0.29, 0.78, 0.27)
        for (let i = 0; i < 11; i++) {
          const f = 374 + (i * 277 % 586)
          this.tone(f, f * 1.68, 0.16 + 0.052 * i, 0.069, 0.082)
        }
        break
      case 'stamp':
        this.hit(490, 0, 0.24, 0.91)
        this.hit(2800, 0.05, 0.09, 0.44)
        this.tone(186, 36, 0, 0.34, 0.66)
        this.tone(105, 40, 0.084, 0.26, 0.37, 'triangle')
        break
      case 'miss':
        this.tone(277, 221, 0, 0.18, 0.23, 'triangle')
        this.tone(217, 91, 0.14, 0.38, 0.22, 'triangle')
        break
      case 'clue': {
        const f = 523.25 * 2 ** ([0, 0, 3, 7, 10, 12, 15][Math.min(6, streak)] / 12)
        this.tone(f, f, 0, 0.31, 0.17)
        this.tone(f * 1.5, f * 1.5, 0.06, 0.52, 0.116)
        break
      }
      case 'bell':
        this.tone(988, 987, 0, 1.39, 0.22)
        this.tone(1978, 1976, 0, 0.87, 0.088)
        break
      case 'combo':
      case 'jackpot':
        for (const [i, pitch] of [494, 624, 740, 988, 1248].entries()) {
          this.tone(pitch, pitch * 0.998, i * 0.061, 0.49, 0.146)
        }
        if (sound === 'jackpot') {
          this.play('impact')
          this.play('ending')
        }
        break
      case 'impact':
        this.hit(925, 0, 0.26, 0.87)
        this.hit(1960, 0.063, 0.132, 0.48)
        this.tone(196, 32, 0.009, 0.42, 0.76, 'triangle')
        this.tone(963, 455, 0.007, 0.104, 0.29)
        this.play('coins')
        break
      case 'warning':
        for (const t of [0, 0.21, 0.42]) {
          this.tone(504, 801, t, 0.144, 0.176, 'triangle')
          this.hit(1278, t, 0.083, 0.14)
        }
        break
      case 'caught':
        this.hit(730, 0, 0.39, 0.85)
        this.tone(289, 49, 0, 0.78, 0.36, 'triangle')
        this.tone(288, 52, 0.115, 0.9, 0.32, 'triangle')
        break
      case 'phone':
        for (let i = 0; i < 6; i++) this.tone(914, 900, 0.086 * i, 0.15, 0.132, 'triangle')
        break
      case 'knock':
        for (const t of [0, 0.198]) {
          this.hit(463, t, 0.14, 0.39)
          this.tone(151, 94, t, 0.12, 0.36)
        }
        break
      case 'horn':
        for (const t of [0, 0.47]) {
          this.tone(126, 115, t, 0.471, 0.32, 'triangle')
          this.tone(190, 184, t, 0.413, 0.274)
        }
        break
      case 'clank':
        this.tone(388, 312, 0, 0.11, 0.18)
        this.tone(1520, 1510, 0.012, 0.19, 0.047)
        this.hit(1690, 0, 0.08, 0.22)
        break
      case 'ending':
        for (const [i, pitch] of [110, 165, 220, 262, 392].entries()) {
          this.tone(pitch, pitch * 0.993, i * 0.157, 2.7, 0.16, 'triangle')
        }
        break
      default:
        this.hit(1130, 0, 0.065, 0.131)
        this.tone(311, 209, 0, 0.1, 0.09)
    }
  }
}
