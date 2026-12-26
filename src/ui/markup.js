import { icon } from './icons.js'

const $ = id => document.getElementById(id)
const money = n => (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US')
const count = n => String(n).padStart(2, '0')
const rule = '<i class="filigree" aria-hidden="true"><i></i></i>'
const signed = n => n > 0 ? '+' + n : String(n)
function stars(n) {
  return `<span class="stars" aria-label="${n} / 5">${Array.from({ length: 5 },
    (_, i) => icon('star', i < n ? 'on' : '')).join('')}</span>`
}
function primary(action, label, image = 'arrow') {
  return `<button class="primary" data-action="${action}">${label} ${icon(image)}</button>`
}
function totals(session) {
  return `<div class="totals">${icon('coins')} ${money(session.cash)} <i class="divider"></i> ${stars(session.rep)}</div>`
}

export { $, money, count, rule, signed, stars, primary, totals }
