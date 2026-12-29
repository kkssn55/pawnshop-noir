// Choose fidelity from completed work. Loading, movies, and time spent
// reading a clue tell us nothing about the cost of rotating an exhibit.
export class TurnQuality {
  constructor(software) {
    this.software = software
    this.submitted = false
    this.level = software ? 2 : 1
    this.slow = this.fast = 0
  }

  prime(pass,ms,full) {
    if (pass === 'lamp') {
      this.lamp = ms
      this.submitted = false
      this.verified = full && ms <= 26
      // Only promise the entire GLB after a timed, uncapped exposure.
      this.level = this.software ? 2 : this.verified ? 0 : 1
      this.slow = this.fast = 0
    }
    // A first texture upload alone must never demote a fast GPU.
    if (pass === 'uv' && ms > 55 && this.lamp > 64) this.level = 2
  }

  frame(ms) {
    if (this.submitted) {
      this.slow = ms > 35 ? this.slow+1 : 0
      this.fast = ms < 21 ? this.fast+1 : 0
      // Back off after sustained pressure. Require much longer evidence
      // of spare capacity to switch back, avoiding oscillation on a drag.
      if (this.slow === 3 && this.level < 2) {
        this.level++
        this.slow = 0
      } else if (this.fast === 36 && this.level > (this.verified ? 0 : 1)) {
        this.level--
        this.fast = 0
      }
    }
    this.submitted = false
  }

  get geometry() {
    return this.level === 0 ? false : this.level === 1 ? 'desk' : true
  }

  // The first two levels share the resting projection and native AA.
  // Only a stressed renderer needs a smaller, single-sampled target.
  previewScale(turning,full) {
    return Math.min(1,Math.max(.52,turning*1.2/full))
  }
}
