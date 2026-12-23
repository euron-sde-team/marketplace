/* Icon set — inline SVG, 1.5px stroke, currentColor. No emoji, no external assets. */
type P = { className?: string; strokeWidth?: number };

const base = (children: React.ReactNode, p: P) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={p.strokeWidth ?? 1.7}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={p.className}
    aria-hidden
  >
    {children}
  </svg>
);

export const I = {
  search: (p: P = {}) => base(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>, p),
  cart: (p: P = {}) => base(<><path d="M3 4h2.2l2.1 11.2a1.6 1.6 0 0 0 1.6 1.3h7.9a1.6 1.6 0 0 0 1.6-1.3L20 7.6H6" /><circle cx="10" cy="20.2" r="1.1" fill="currentColor" stroke="none" /><circle cx="17.5" cy="20.2" r="1.1" fill="currentColor" stroke="none" /></>, p),
  bag: (p: P = {}) => base(<><path d="M6 8h12l1 12.2a1.4 1.4 0 0 1-1.4 1.5H6.4A1.4 1.4 0 0 1 5 20.2L6 8Z" /><path d="M9 10V6.5a3 3 0 0 1 6 0V10" /></>, p),
  arrowLeft: (p: P = {}) => base(<><path d="M19 12H5" /><path d="m11 6-6 6 6 6" /></>, p),
  arrowRight: (p: P = {}) => base(<><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>, p),
  heart: (p: P = {}) => base(<path d="M12 20.5C7 16.5 3.5 13.3 3.5 9.6 3.5 7 5.4 5.2 7.7 5.2c1.5 0 2.9.8 4.3 2.3 1.4-1.5 2.8-2.3 4.3-2.3 2.3 0 4.2 1.8 4.2 4.4 0 3.7-3.5 6.9-8.5 10.9Z" />, p),
  star: (p: P = {}) => base(<path d="m12 3.6 2.5 5.1 5.6.8-4 3.9.9 5.5-5-2.6-5 2.6.9-5.5-4-3.9 5.6-.8L12 3.6Z" />, p),
  check: (p: P = {}) => base(<path d="m4.5 12.5 5 5 10-11" />, { ...p, strokeWidth: p.strokeWidth ?? 2.2 }),
  shield: (p: P = {}) => base(<><path d="M12 3 5 5.8v6c0 4.6 3 7.6 7 9.2 4-1.6 7-4.6 7-9.2v-6L12 3Z" /><path d="m9 12 2.2 2.2L15.5 10" /></>, p),
  truck: (p: P = {}) => base(<><path d="M2.5 6.5h11.5V16H2.5z" /><path d="M14 10h3.8l3.2 3.2V16h-7" /><circle cx="6.5" cy="17.8" r="1.7" /><circle cx="17" cy="17.8" r="1.7" /></>, p),
  package: (p: P = {}) => base(<><path d="M12 3 4 7v10l8 4 8-4V7l-8-4Z" /><path d="m4 7 8 4 8-4" /><path d="M12 11v10" /></>, p),
  store: (p: P = {}) => base(<><path d="M4.5 9.5 5.6 4h12.8l1.1 5.5" /><path d="M4.5 9.5h15v10h-15z" /><path d="M9.5 19.5v-5h5v5" /></>, p),
  user: (p: P = {}) => base(<><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1.4-3.4 4.2-5 7.5-5s6.1 1.6 7.5 5" /></>, p),
  users: (p: P = {}) => base(<><circle cx="9" cy="8.5" r="3.5" /><path d="M3 19.5c1.2-3 3.4-4.5 6-4.5s4.8 1.5 6 4.5" /><circle cx="17" cy="9.5" r="2.7" /><path d="M16.5 15c2.2.3 3.7 1.6 4.5 4" /></>, p),
  grid: (p: P = {}) => base(<><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>, p),
  chart: (p: P = {}) => base(<><path d="M4 20V4" /><path d="M4 20h16" /><path d="M8.5 16v-5" /><path d="M13 16V8" /><path d="M17.5 16v-3" /></>, p),
  ticket: (p: P = {}) => base(<><path d="M3 9V7.5A1.5 1.5 0 0 1 4.5 6h15A1.5 1.5 0 0 1 21 7.5V9a2.5 2.5 0 0 0 0 5v2a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16v-2a2.5 2.5 0 0 0 0-5Z" /><path d="M14 6v2M14 11v2M14 16v2" strokeDasharray="1 2.5" /></>, p),
  wallet: (p: P = {}) => base(<><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10h18" /><circle cx="17" cy="14.5" r="1.2" fill="currentColor" stroke="none" /></>, p),
  plus: (p: P = {}) => base(<><path d="M12 5v14M5 12h14" /></>, { ...p, strokeWidth: p.strokeWidth ?? 2 }),
  minus: (p: P = {}) => base(<path d="M5 12h14" />, { ...p, strokeWidth: p.strokeWidth ?? 2 }),
  trash: (p: P = {}) => base(<><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6" /></>, p),
  x: (p: P = {}) => base(<><path d="M6 6l12 12M18 6 6 18" /></>, { ...p, strokeWidth: p.strokeWidth ?? 2 }),
  refresh: (p: P = {}) => base(<><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20.5 3.5v4h-4" /></>, p),
  box: (p: P = {}) => base(<><path d="M12 3 4 7v10l8 4 8-4V7l-8-4Z" /><path d="m4 7 8 4 8-4" /></>, p),
  leaf: (p: P = {}) => base(<><path d="M5 19C5 10 11 4.5 20 4c-.5 9-6 15-15 15Z" /><path d="M5 19c3-6 7-9.5 11-11.5" /></>, p),
  spark: (p: P = {}) => base(<path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.8L12 18.5l-1.8-5.9L4.5 10.8 10.2 9 12 3.5Z" />, p),
  bolt: (p: P = {}) => base(<path d="M13 2.5 5 13.5h5.5L9.5 21.5 18 10h-5.5L13 2.5Z" />, p),
  clock: (p: P = {}) => base(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>, p),
  mapPin: (p: P = {}) => base(<><path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z" /><circle cx="12" cy="10" r="2.6" /></>, p),
  tag: (p: P = {}) => base(<><path d="M3.5 12.5v-9h9L21 12l-8.5 8.5L3.5 12.5Z" /><circle cx="8" cy="8" r="1.4" fill="currentColor" stroke="none" /></>, p),
  headset: (p: P = {}) => base(<><path d="M4 13a8 8 0 0 1 16 0" /><rect x="3" y="12" width="4" height="7" rx="2" /><rect x="17" y="12" width="4" height="7" rx="2" /><path d="M19 19a3 3 0 0 1-3 3h-2" /></>, p),
  filter: (p: P = {}) => base(<path d="M4 6h16l-6.2 7.2V19l-3.6-2v-3.8L4 6Z" />, p),
  chevronDown: (p: P = {}) => base(<path d="m6 9.5 6 6 6-6" />, p),
  mail: (p: P = {}) => base(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 7 8.5 6 8.5-6" /></>, p),
  lock: (p: P = {}) => base(<><rect x="5" y="10.5" width="14" height="9.5" rx="2" /><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" /></>, p),
  logout: (p: P = {}) => base(<><path d="M14 4h-7v16h7" /><path d="M10 12h10M16 8l4 4-4 4" /></>, p),
  scale: (p: P = {}) => base(<><path d="M12 4v16M8 20h8M12 6H6m6 0h6" /><path d="M6 6 3.5 12a3 3 0 0 0 5 0L6 6Zm12 0-2.5 6a3 3 0 0 0 5 0L18 6Z" /></>, p),
  arrowUpRight: (p: P = {}) => base(<><path d="M7 17 17 7" /><path d="M8.5 7H17v8.5" /></>, p),
  eye: (p: P = {}) => base(<><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>, p),
  layers: (p: P = {}) => base(<><path d="m12 3.5 9 4.5-9 4.5-9-4.5 9-4.5Z" /><path d="m4.5 13.5 7.5 3.7 7.5-3.7" /></>, p),
  ban: (p: P = {}) => base(<><circle cx="12" cy="12" r="8.5" /><path d="M6 6l12 12" /></>, p),
  info: (p: P = {}) => base(<><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5" /><circle cx="12" cy="8" r="1.1" fill="currentColor" stroke="none" /></>, p),
};
