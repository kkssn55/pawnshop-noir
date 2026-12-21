const paths = {
  phone: '<rect x="5.5" y="2.5" width="11" height="16" rx="2" transform="rotate(-34 11 10.5)"/><path d="M3 15a10 10 0 0 0 15 5l2-2.5M20 22v-4.5h-4.5"/>',
  fullscreen: '<path d="M9 4H4v5m11-5h5v5m0 6v5h-5m-6 0H4v-5"/>',
  exit: '<path d="M4 9h5V4m11 5h-5V4m5 11h-5v5m-11-5h5v5"/>',
  heart: '<path d="M3 10C.5 3.5 8 1.3 12 6c4-4.7 11.5-2.5 9 4M4 14l8 7 8-7"/><path d="M1 12h7l2-3 3 6 2-3h8"/>',
  away: '<path d="M2 12s4-7 10-7c2 0 3.8.6 5 1.5M4 14.6A11.4 11.4 0 0 0 12 19c6 0 10-7 10-7l-2-2M3 21 21 3"/><path d="M9 12a3 3 0 0 1 3-3m3 3a3 3 0 0 1-3 3"/>',
  coins: '<ellipse cx="8.5" cy="6.3" rx="6.2" ry="2.9"/><path d="M2.3 6.3v8.1c0 1.9 2.5 3.1 5.4 3.1M2.5 10.4c.8 1.6 3.5 2.4 5.8 2.4m6.4-6.5v2.3"/><circle cx="15.7" cy="15.6" r="6.3"/><path d="m15.7 12.4 2.2 3.2-2.2 3.1-2.2-3.1 2.2-3.2Z"/>',
  star: '<path d="m12 2 3.1 6.2 6.9 1-5 4.9 1.2 6.9-6.2-3.3L5.8 21 7 14.1 2 9.2l6.9-1L12 2Z"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3V9Z"/><path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3V9Zm13 1 5 5m-5 0 5-5"/>',
  settings: '<path d="m9.7 2-.6 2.3-2 .9-2.2-.9-2 3.6 1.6 1.6v3.8l-1.6 1.9 2.1 3.6 2.4-.7 1.8 1 .5 2.5h4.6l.5-2.5 1.8-1 2.4.7 2.1-3.6-1.6-1.9V9.5l1.6-1.6-2-3.6-2.2.9-2-.9-.6-2.3Z"/><circle cx="12" cy="11.8" r="3.54"/>',
  lamp: '<path d="M3 21h12m-9 0 2-2h3l2 2M9 19l-6-8 7-7 3 3m-4 6 10-9m-9 7 1-5 5-2 4 4-2 5-5 2m-4-2 7 6M19 15l2 2m-6 1v3m5-10h2"/><circle cx="3.5" cy="11" r="1.5"/>',
  uv: '<g transform="rotate(37 12 12)"><path d="M6 3h12v4l-2.5 3v11h-7V10L6 7V3Zm0 4h12M8.5 11h7m-7 7h7"/><path d="M12 14v1"/></g><path d="m18 1 1 2m3-1-1 2m2 3h-1"/>',
  rotate: '<path d="M17 6h4V2M3 12A9 9 0 0 1 19.8 6M7 18H3v4m18-10a9 9 0 0 1-16.8 6"/><path d="m9 12 3-3 3 3-3 3Z"/>',
  zoom: '<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M10 7v6m-3-3h6"/>',
  flip: '<path d="M12 3v18M8.5 6 3 9v7l5.5 3M15.5 6 21 9v7l-5.5 3"/><path d="M6 11q7 6 13 0m-3-1 3 1-1 3"/>',
  book: '<path d="M5 4.8C5 3.1 6 2 8 2h11v16H7.4a2.1 2.1 0 0 0 0 4H19M5 5v15M9 2v16m8 0v4m-5-15h4m-4 3h3"/>',
  lock: '<rect x="5.5" y="10" width="13" height="11" rx="1.8"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  balance: '<path d="M12 2v18m-5 1h10M3 6l18-2M5 6l-4 9h8L5 6Zm14-2-4 9h8l-4-9Zm-18 11q4 5 8 0m6-2q4 5 8 0"/>',
  tick: '<path d="m4 12 5 5L20 6"/>',
  bubble: '<path d="M21 11a9 8 0 0 1-9 8 9 8 0 0 1-3-.4L3 21l1.2-6A9 8 0 1 1 21 11Z"/><path d="M8 9h8m-8 4h5"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  retry: '<path d="M4 11a8 8 0 1 1 1 6M4 4v7h7"/>',
  undo: '<path d="M9 5 3 11l6 6M3 11h12a6 6 0 0 1 6 6v2"/>',
  time: '<circle cx="12" cy="13" r="8.5"/><path d="M10 1h4m-2 4V2m0 6v5l4 2M5 6 3 4"/>',
  scale: '<path d="M6 9h12l3 12H3Zm3-.5a4 4 0 1 1 6 0"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  tip: '<circle cx="12" cy="12" r="9.4"/><path d="M9 9a3 3 0 1 1 4 2.83c-1 .47-1 1.15-1 2.17m0 3v.1"/>'
}

export function icon(name, cls = '') {
  return `<svg class="icon ${cls}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${paths[name]}</svg>`
}
