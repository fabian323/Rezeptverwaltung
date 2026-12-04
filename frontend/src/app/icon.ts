import { Component, computed, input } from '@angular/core';

const P: Record<string, string> = {
  book: 'M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z',
  plus: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 8v8 M8 12h8',
  cart: 'M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 8H6 M9 20.5h.01 M17 20.5h.01',
  home: 'M3 11l9-8 9 8 M5 10v10h14V10 M10 20v-6h4v6',
  settings: 'M4 6h9 M17 6h3 M4 12h3 M11 12h9 M4 18h11 M19 18h1 M15 4v4 M9 10v4 M17 16v4',
  users: 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20 M10 12a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7 M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35 M15.5 5.2a3.5 3.5 0 0 1 0 6.6',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9c-4.5-1-8-4-8-9V6z',
  building: 'M5 21V4a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v17 M15 9h4a1 1 0 0 1 1 1v11 M3 21h18 M9 7h2 M9 11h2 M9 15h2',
  file: 'M7 3h7l5 5v13H7z M14 3v5h5 M10 13h6 M10 17h6',
  mail: 'M3 6h18v12H3z M3 7l9 7 9-7',
  phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M11 18h2',
  link:'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  inbox: 'M4 13l2-8h12l2 8 M4 13v6h16v-6 M4 13h5a3 3 0 0 0 6 0h5',
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14 M20 20l-4-4',
  clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 7v5l3 2',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v6 M14 11v6',
  edit: 'M4 20h4L19 9l-4-4L4 16z M14 6l4 4',
  share: 'M12 4v12 M7 9l5-5 5 5 M5 14v6h14v-6',
  printer: 'M7 9V3h10v6 M6 18H4v-8h16v8h-2 M7 14h10v7H7z',
  download: 'M12 4v12 M7 11l5 5 5-5 M5 20h14',
  upload: 'M12 16V4 M7 9l5-5 5 5 M5 20h14',
  camera: 'M4 8h3l2-3h6l2 3h3v12H4z M12 17a4 4 0 1 0 0-8a4 4 0 0 0 0 8',
  chef: 'M7 14a4 4 0 1 1 1.5-7.7A4.5 4.5 0 0 1 17 7a4 4 0 0 1 0 7 M7 14v6h10v-6 M7 17h10',
  key: 'M14 10a4 4 0 1 0-3.9 4.9L11 16h2v2h2v2h3v-3l-5.6-5.6 M7.5 9h.01',
  lock: 'M6 11h12v9H6z M8 11V8a4 4 0 0 1 8 0v3',
  eye: 'M2 12s4-7 10-7s10 7 10 7s-4 7-10 7S2 12 2 12 M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6',
  eyeoff: 'M3 3l18 18 M10.6 6.1A9.6 9.6 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.7 M6.5 7.5C3.8 9.1 2 12 2 12s4 7 10 7c1.4 0 2.7-.3 3.9-.8',
  refresh: 'M20 11a8 8 0 0 0-14-4L4 9 M4 4v5h5 M4 13a8 8 0 0 0 14 4l2-2 M20 20v-5h-5',
  utensils: 'M6 3v8 M9 3v8 M6 7h3 M7.5 11v10 M17 3c-2 1.5-3 4-3 7h3v11',
  save: 'M5 3h11l3 3v15H5z M8 3v6h7V3 M8 21v-7h8v7',
  grid: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  list: 'M4 6h16 M4 12h16 M4 18h16',
  check: 'M5 12l5 5 9-10',
  x: 'M6 6l12 12 M18 6L6 18',
  more: 'M12 5h.01 M12 12h.01 M12 19h.01',
  back: 'M19 12H5 M11 6l-6 6 6 6',
  user: 'M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8 M4 21a8 8 0 0 1 16 0',
  archive: 'M3 5h18v4H3z M5 9v11h14V9 M10 13h4',
  swap: 'M7 4L3 8l4 4 M3 8h14 M17 20l4-4-4-4 M21 16H7',
  info: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 11v5 M12 8h.01',
  warn: 'M12 3l10 18H2z M12 10v5 M12 18h.01',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  globe: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18',
  palette: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2s0-2 1.5-2h2a4 4 0 0 0 4-4c0-5-4-10-9-10z M7.5 11h.01 M10 7.5h.01 M14.5 7.5h.01',
  db: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3s-3.6 3-8 3s-8-1.3-8-3z M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6 M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  cloud: 'M7 18a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 8.5a4.8 4.8 0 0 1 0 9.5z',
};

/** Einheitliche Linien-Icons (ersetzen Emojis) */
@Component({
  selector: 'gd-icon',
  template: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="d()"/></svg>`,
  styles: `:host { display: inline-flex; width: 1.2em; height: 1.2em; vertical-align: -.22em; flex: none; } svg { width: 100%; height: 100%; }`,
})
export class GdIcon {
  name = input.required<string>();
  d = computed(() => P[this.name()] ?? P['info']);
}
