// Saved paths contain identifiers only. Names and hints can change language
// between plays. Never turn strings from local storage into HTML.
export const stages = [
  ['buy', 'cut', 'refuse', 'bluff'],
  ['buy', 'cut', 'refuse', 'bluff', 'tip'],
  ['confront', 'blind', 'contract', 'bluff', 'expose'],
  ['won', 'left', 'timeout', 'caught'],
  ['clean', 'hook', 'marked', 'ledger']
]

// How each deal reads to the visitors who come after it. Slot 0 is the first
// visitor, slot 1 the second, slot 2 the last. Honest deals build trust,
// ruthless ones spread through the district. Anything else stays neutral.
const STANCE = [
  { buy: 'honest', cut: 'honest', refuse: 'ruthless', bluff: 'ruthless' },
  { buy: 'neutral', cut: 'ruthless', refuse: 'honest', tip: 'honest', bluff: 'ruthless' },
  { confront: 'honest', expose: 'honest', blind: 'ruthless', contract: 'ruthless', bluff: 'ruthless' }
]

export function stance(stage, id) {
  return STANCE[stage]?.[id] ?? 'neutral'
}

// Derive the same conscience/greed score for both a live and a saved path.
export function alignment(path) {
  if (path.includes('legacy')) return null
  return path.slice(0, 3).reduce((total, id, i) => {
    const value = stance(i, id)
    return total + (value === 'honest' ? 1 : value === 'ruthless' ? -1 : 0)
  }, 0)
}

export function validChoice(i, id) {
  return stages[i]?.includes(id) || ((i === 0 || i === 1) && id === 'legacy')
}

function validPath(path) {
  return Array.isArray(path) && path.length === stages.length &&
    stages.every((_, i) => validChoice(i, path[i]))
}

export function readSave(raw) {
  try { return JSON.parse(raw || 'null') } catch { return null }
}

// Only a real story settlement writes a path. Retry, practice, replay and
// redraw never touch this book. Missing pre-v1 transactions stay unknown.
export class RouteBook {
  constructor(raw) {
    const saved = readSave(raw)
    this.runs = saved?.v === 1 && Array.isArray(saved.runs) ? saved.runs.filter(validPath) : []
    this.recorded = new WeakSet()
    this.seen = stages.map((_, i) => new Set(this.runs.map(path => path[i]).filter(id => id !== 'legacy')))
  }

  get count() { return this.runs.length }
  get unlocked() { return this.seen.at(-1).size }

  record(session) {
    if (session.practice || session.phase !== 'ending' || this.recorded.has(session)) return false
    const result = stages[3].includes(session.scaleResult) ? session.scaleResult : 'left'
    const path = [...session.history.map(h => h.choice.id), result, session.ending]
    if (!validPath(path)) return false
    this.recorded.add(session)
    this.runs.push(path)
    path.forEach((id, i) => { if (id !== 'legacy') this.seen[i].add(id) })
    return true
  }

  toJSON() { return { v: 1, runs: this.runs } }
}
