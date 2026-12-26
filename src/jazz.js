// A slow sixteen-bar minor blues. The audio clock carries the swing when
// the render thread is decoding geometry or rebuilding a WebGL layer.
// Bar entries: bass root, upper voicing, muted horn on the swung eighths.
const chart = [
  [38, [53, 60, 64, 69], [0, 0, 69, 72, 74, 0, 0, 72]],
  [43, [53, 59, 64, 69], [71, 0, 0, 69, 0, 67, 65]],
  [38, [53, 60, 64, 69], [64, 0, 0, 65, 69]],
  [45, [55, 61, 65, 70], [0, 0, 64, 65, 67, 0, 61]],
  [43, [53, 58, 62, 69], [62, 0, 0, 0, 0, 65, 69, 70]],
  [36, [52, 58, 62, 67], [72, 0, 0, 70, 0, 67, 64]],
  [41, [52, 57, 60, 67], [65, 0, 0, 0, 0, 69, 72]],
  [46, [53, 57, 62, 65], [74, 0, 0, 72, 69]],
  [40, [55, 58, 62, 65], [0, 0, 67, 0, 0, 70, 74]],
  [45, [55, 61, 65, 70], [73, 0, 0, 70, 69, 0, 0, 67]],
  [38, [53, 60, 64, 69], [65, 64, 62, 0, 0, 0, 0, 60]],
  [35, [51, 57, 62, 66], [63]],
  [34, [50, 56, 60, 65], [0, 0, 62, 65, 68, 0, 0, 69]],
  [45, [55, 61, 65, 70], [70, 0, 0, 69, 67, 0, 64, 61]],
  [38, [53, 59, 64, 69], [62, 0, 0, 0, 0, 65, 64]],
  [45, [55, 61, 64, 70], [0, 0, 0, 0, 0, 61, 64, 67]]
]
const hz = midi => 440 * 2 ** ((midi - 69) / 12)
const beat = 60 / 74

export function jazz(ctx, main, noise) {
  const band = ctx.createGain()
  band.gain.value = 0.43
  const shade = ctx.createBiquadFilter()
  shade.type = 'lowpass'
  shade.frequency.value = 2300
  band.connect(shade).connect(main)
  const room = ctx.createDelay(1)
  room.delayTime.value = beat * 0.67
  const wet = ctx.createGain()
  wet.gain.value = 0.17
  shade.connect(room).connect(wet).connect(main)

  function voice(midi, at, length, level, attack, waveform = 'sine', bend = 0) {
    const oscillator = ctx.createOscillator()
    const amp = ctx.createGain()
    oscillator.type = waveform
    oscillator.frequency.setValueAtTime(hz(midi + bend), at)
    oscillator.frequency.exponentialRampToValueAtTime(hz(midi), at + Math.max(0.055, attack))
    amp.gain.setValueAtTime(0.0001, at)
    amp.gain.linearRampToValueAtTime(level, at + attack)
    amp.gain.exponentialRampToValueAtTime(level * 0.18, at + length * 0.72)
    amp.gain.exponentialRampToValueAtTime(0.0001, at + length)
    oscillator.connect(amp).connect(band)
    oscillator.start(at)
    oscillator.stop(at + length + 0.01)
  }

  function brush(at, accent) {
    const source = ctx.createBufferSource()
    source.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = accent ? 4100 : 6700
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(0.0001, at)
    amp.gain.linearRampToValueAtTime(accent ? 0.068 : 0.038, at + (accent ? 0.07 : 0.006))
    amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.36)
    source.connect(filter).connect(amp).connect(main)
    source.start(at, (tick % 11) * 0.18, 0.37)
  }

  let tick = 0, next = ctx.currentTime + 0.08
  return function schedule() {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.04
    while (next < ctx.currentTime + 1.8) {
      const bar = Math.floor(tick / 4) % chart.length
      const step = tick % 4
      const [root, chord, melody] = chart[bar]
      const chorus = Math.floor(tick / (chart.length * 4)) % 3
      const lead = chart[(bar + 1) % chart.length][0]
      const bass = [root, root + (bar % 2 ? 3 : 7), root + (bar % 2 ? 7 : 5), lead + (lead > root ? -1 : 1)][step]
      voice(bass, next, beat * 1.07, 0.32, 0.014, 'sine', 0.38)
      voice(bass + 12, next, 0.36, 0.075, 0.012, 'triangle')
      brush(next, !!(step % 2))
      if (step % 2) brush(next + beat * 0.66, false)
      if (step === 0 || step === (chorus === 1 ? 1 : 2)) {
        const down = step === 0
        chord.forEach((note, i) => {
          const at = next + (down ? 0.035 : beat * 0.65) + i * 0.014
          voice(note, at, down ? 1.67 : 0.71, down ? 0.077 : 0.049, 0.017, 'triangle')
          voice(note + 12, at, 0.31, 0.015, 0.008)
        })
      }
      for (let eighth = 0; eighth < 2; eighth++) {
        const i = 2 * step + eighth
        const note = melody[i]
        if (!note || (chorus === 1 && bar % 4 < 3) || (chorus === 2 && eighth)) continue
        const at = next + 0.055 + eighth * beat * 0.66
        const length = melody[i + 1] ? (eighth ? 0.27 : 0.55) : 1.21
        voice(note, at, length, 0.102, 0.072, 'triangle', -0.35)
        voice(note + 12, at, length * 0.81, 0.029, 0.068, 'sine', -0.29)
      }
      next += beat
      tick++
    }
  }
}
