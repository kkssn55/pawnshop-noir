// Give up on work that gets no answer. Count visible seconds one by one
// instead of reading a clock: a phone that sleeps stops the work as well.
export function within(seconds, work, late) {
  return new Promise((resolve, reject) => {
    const timer = setInterval(() => {
      if (document.hidden || --seconds > 0) return
      clearInterval(timer)
      late?.()
      reject(new Error('No answer'))
    }, 1000)
    work.then(resolve, reject).then(() => clearInterval(timer))
  })
}
