// Drawn icons (inline SVG): the interface speaks in pictures and numbers.
const s = (body: string, vb = '0 0 24 24') => `<svg viewBox="${vb}" aria-hidden="true">${body}</svg>`;
export const IC = {
  flame: s('<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3-1-4 0-7 1-9z" fill="#ff8a2e"/><path d="M12 11c1 2 3 3 3 6a3 3 0 0 1-6 0c0-2 2-3 3-6z" fill="#ffd25a"/>'),
  warmth: s('<circle cx="12" cy="12" r="6.5" fill="#ffc83a" stroke="#e8902a" stroke-width="1.5"/><g stroke="#ffc83a" stroke-width="2" stroke-linecap="round"><path d="M12 1.5v2.5M12 20v2.5M1.5 12h2.5M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/></g><circle cx="10" cy="10" r="2" fill="#fff3c0"/>'),
  snow: s('<g stroke="#9ad0ff" stroke-width="2" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10"/><path d="M9 4l3 2 3-2M9 20l3-2 3 2M3 10.5l3.5-.5-1-3.3M21 13.5l-3.5.5 1 3.3M3 13.5l3.5.5-1 3.3M21 10.5l-3.5-.5 1-3.3"/></g>'),
  flower: s('<g fill="#ff7aa8"><circle cx="12" cy="6.5" r="3.5"/><circle cx="17.2" cy="10.3" r="3.5"/><circle cx="15.2" cy="16.4" r="3.5"/><circle cx="8.8" cy="16.4" r="3.5"/><circle cx="6.8" cy="10.3" r="3.5"/></g><circle cx="12" cy="12" r="3" fill="#ffd34d"/>'),
  play: s('<path d="M7 4.5v15l13-7.5z" fill="currentColor"/>'),
  book: s('<path d="M3 5c3-1.5 6-1.5 9 0v15c-3-1.5-6-1.5-9 0zM21 5c-3-1.5-6-1.5-9 0v15c3-1.5 6-1.5 9 0z" fill="currentColor" opacity=".9"/><path d="M12 5v15" stroke="#00000033" stroke-width="1"/>'),
  sound: s('<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>'),
  mute: s('<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  map: s('<path d="M3 17c2-6 5-10 9-10s7 4 9 10" fill="#7cc455"/><path d="M2 18h20" stroke="#4ac0ff" stroke-width="3" stroke-linecap="round"/><circle cx="12" cy="11" r="1.6" fill="#ff8a2e"/><path d="M6 15l2-4 2 4z" fill="#2f6e3e"/>'),
  lock: s('<rect x="5" y="10.5" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" stroke="currentColor" stroke-width="2.4" fill="none"/>'),
  star: s('<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" fill="#ffd34d" stroke="#e8902a" stroke-width="1"/>'),
  look: s('<circle cx="12" cy="13" r="7" fill="#ffd25a"/><path d="M8 7l1.5-4 2.5 3 2.5-3L16 7" fill="#ff8a2e"/><circle cx="9.5" cy="12.5" r="1.2" fill="#3a1a0a"/><circle cx="14.5" cy="12.5" r="1.2" fill="#3a1a0a"/>'),
  sun: s('<circle cx="12" cy="12" r="5" fill="#ffd25a"/><g stroke="#ffb02e" stroke-width="2.2" stroke-linecap="round"><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></g><path d="M12 9v3l2 1.5" stroke="#b8601a" stroke-width="1.6" fill="none" stroke-linecap="round"/>'),
  glow: s('<circle cx="12" cy="12" r="3.5" fill="#ffd25a"/><circle cx="12" cy="12" r="6.5" stroke="#ffb02e" stroke-width="1.8" fill="none" opacity=".8"/><circle cx="12" cy="12" r="9.8" stroke="#ff8a2e" stroke-width="1.5" fill="none" opacity=".5"/>'),
  luck: s('<g fill="#5ac85a"><circle cx="8.5" cy="8.5" r="4"/><circle cx="15.5" cy="8.5" r="4"/><circle cx="8.5" cy="15.5" r="4"/><circle cx="15.5" cy="15.5" r="4"/></g><path d="M12 12c2 3 3 6 6 9" stroke="#2f8a3a" stroke-width="1.8" fill="none"/><circle cx="12" cy="12" r="1.6" fill="#ffd34d"/>'),
  heart: s('<path d="M12 21C5 15 2 11.5 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 3.5-3 7-10 13z" fill="#ff5a7a"/>'),
  daily: s('<rect x="3" y="5" width="18" height="16" rx="3" fill="#cfe9ff"/><rect x="3" y="5" width="18" height="5" rx="2" fill="#4ab0ff"/><path d="M12 12l1 2.6 2.7.2-2.1 1.7.7 2.6-2.3-1.5-2.3 1.5.7-2.6-2.1-1.7 2.7-.2z" fill="#4ab0ff"/><path d="M8 3v4M16 3v4" stroke="#2a6a9a" stroke-width="2" stroke-linecap="round"/>'),
  close: s('<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'),
  hand: s('<path d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10h.5V3a1.5 1.5 0 0 1 3 0v7h.5V4.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 7-6.5 7-3 0-4.5-1.5-6-4L4 13a1.6 1.6 0 0 1 2.6-1.8z" fill="#fff" stroke="#33415a" stroke-width="1.3"/>'),
  mouse: s('<rect x="6" y="2.5" width="12" height="19" rx="6" fill="#fff" stroke="#33415a" stroke-width="1.5"/><path d="M12 2.5v6" stroke="#33415a" stroke-width="1.5"/><rect x="11" y="5" width="2" height="3" rx="1" fill="#ff8a2e"/>'),
};
