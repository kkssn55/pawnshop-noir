import score from './score.json' with { type: 'json' }

// A row holds the supplied start/end in seconds, word counts in KO and EN,
// and an optional incoming shot. The game owns the actual translated text.
// E.g. the spoken "three sixty" occupies one printed word, "$360".
export function timeline(cue) {
  const { beats, duration } = score[cue.id]
  const cuts = []
  const words = lang => cue.text[lang].trim().split(/\s+/u)
  const ko = words('ko'), en = words('en')
  const captions = beats.map(([start, end, k, e, shot], i) => {
    if (shot) {
      // Change angle in the breath before the line. Never advance the
      // printed words or hold them over one of the actor's silent beats.
      const at = i ? (beats[i - 1][1] + start) / 2 : 0
      if (cuts.length) cuts.at(-1).end = at
      cuts.push({ name: shot, start: at, end: duration })
    }
    return { start, end, i, ko: ko.splice(0, k).join(' '), en: en.splice(0, e).join(' ') }
  })
  return { duration, cuts, captions }
}

export function activeAt(list, seconds) {
  return list.find(c => seconds >= c.start && seconds < c.end)
}

// Keep all five existing films and their ambience. Give the picture a
// slower cadence on the dubbed print, never time-compress the actors.
// Entries are [picture rate, start of each MP3 in real seconds]. The
// original gunshot is an effect tied to picture time, not a spoken cue.
const editing = {
  clean:    [.89, .12, 7.25, 11.6],
  hook:     [.90, .65, 5.46, 10.58],
  marked:   [.91, .10, 4.18, 10.41],
  arrested: [.57, .09, 6.47],
  silenced: [.69, .11, 5.14]
}

export function filmPrint(id, subtitles, dubbed) {
  if (!dubbed) return { rate: 1, cues: subtitles }
  const [rate, ...starts] = editing[id]
  const cues = subtitles.map((line, i) => {
    if (i >= starts.length) return line
    // Convert to the video's clock so pausing, scrubbing and recovery all
    // address the same frame. Reserve a little space for cold decoders.
    const out = i + 1 < starts.length ? starts[i + 1] * rate :
      subtitles[i + 1]?.in ?? (id === 'arrested' ? 8 : 15)
    return { ...line, in: starts[i] * rate, out, rate }
  })
  return { rate, cues }
}
