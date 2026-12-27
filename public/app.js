'use strict';
/* KING Chat frontend — vanilla JS SPA */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let me = null, googleConfigured = false, pollTimer = null, currentConv = null, lastMsgId = 0, replyTo = null;
const EMOJIS = '😀 😂 🤣 😊 😍 🤩 😎 🔥 👑 💎 ❤️ 👍 👏 🙏 💯 🎉 🚀 ⭐ 🌙 🌸 🎮 ⛏️ 🕹️ 💻 😭 😡 🤔 👀 💪 🙌 ✨ ⚡ 🏆 🍕 ☕ 🌧️ ☀️ 🎵 📸 😴 🤯 🥳 😇 🤝 👌 ✌️ 🫡'.split(' ');

// ---------- Professional SVG icons (WhatsApp-style line icons, no emoji) ----------
const ICON_PATHS = {
  home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-6h6v6"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6"/><path d="M17.5 15.3c2 .6 3.5 2.2 4 4.7"/>',
  compass:'<circle cx="12" cy="12" r="9"/><polygon points="16 8 13.5 13.5 8 16 10.5 10.5 16 8"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6"/>',
  userPlus:'<circle cx="10" cy="8" r="4"/><path d="M2 21c.8-4 4-6 8-6 1.8 0 3.4.5 4.7 1.4"/><path d="M19 8v6M22 11h-6"/>',
  userMinus:'<circle cx="10" cy="8" r="4"/><path d="M2 21c.8-4 4-6 8-6 1.8 0 3.4.5 4.7 1.4"/><path d="M16 11h6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  bell:'<path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/>',
  settings:'<path d="M4 6h9M19 6h1M4 12h3M13 12h7M4 18h11M21 18h0"/><circle cx="16" cy="6" r="2.2"/><circle cx="10" cy="12" r="2.2"/><circle cx="18" cy="18" r="2.2"/>',
  message:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  back:'<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  chev:'<path d="m9 6 6 6-6 6"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  camera:'<path d="M4 8h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3.5"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  video:'<rect x="2" y="6" width="13" height="12" rx="2"/><path d="m15 10 7-4v12l-7-4"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/>',
  music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  poll:'<path d="M3 3v18h18"/><path d="M8 17v-6M13 17V7M18 17v-3"/>',
  mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 19v3"/>',
  stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',
  smile:'<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/>',
  clip:'<path d="m21.4 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.2-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  send:'<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  more:'<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  reply:'<path d="m9 17-5-5 5-5"/><path d="M4 12h9a7 7 0 0 1 7 7v1"/>',
  download:'<path d="M12 3v12M6 11l6 6 6-6M4 21h16"/>',
  shield:'<path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  crown:'<path d="M3 18h18"/><path d="m4 18-1-9 5 4 4-7 4 7 5-4-1 9"/>',
  lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  edit:'<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  gamepad:'<rect x="2" y="7" width="20" height="11" rx="5.5"/><path d="M7 11v4M5 13h4"/><path d="M16 11h.01M19 14h.01"/>',
  box:'<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  sparkles:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z"/>',
  cpu:'<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="10" y="10" width="4" height="4"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  book:'<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2Z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7Z"/>',
  trophy:'<path d="M8 21h8M12 17v4"/><path d="M7 4h10v6a5 5 0 0 1-10 0Z"/><path d="M7 6H4a2 2 0 0 0 2 4h1M17 6h3a2 2 0 0 1-2 4h-1"/>',
  ban:'<circle cx="12" cy="12" r="9"/><path d="m5.5 5.5 13 13"/>',
  film:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4"/>',
  key:'<circle cx="8" cy="15" r="5"/><path d="m11.5 11.5 9-9M17 5l3 3M14 8l2 2"/>',
  // ---- KING icon family (V2): original set, 1.9 stroke, round caps ----
  phone:'<path d="M6.2 3.5h3.1l1.6 4.2-2.2 1.7a13.8 13.8 0 0 0 6 6l1.7-2.2 4.2 1.6v3.1a2.3 2.3 0 0 1-2.5 2.3C10.4 19.4 4.6 13.6 3.9 5.9A2.3 2.3 0 0 1 6.2 3.5Z"/>',
  phoneIncoming:'<path d="M6.2 8.5h2.6l1.3 3.5-1.8 1.4a11.5 11.5 0 0 0 5 5l1.4-1.8 3.5 1.3v2.6a2 2 0 0 1-2.1 2C9.6 21.9 4.7 17 4.1 10.6a2 2 0 0 1 2.1-2.1Z"/><path d="M15.5 2.8v5.7M12.7 5.7l2.8 2.8 2.8-2.8"/>',
  phoneOff:'<path d="M6.2 8.5h2.6l1.3 3.5-1.8 1.4a11.5 11.5 0 0 0 5 5l1.4-1.8 3.5 1.3v2.6a2 2 0 0 1-2.1 2C9.6 21.9 4.7 17 4.1 10.6a2 2 0 0 1 2.1-2.1Z"/><path d="m15.5 2.8 5.7 5.7M21.2 2.8l-5.7 5.7"/>',
  videoCall:'<rect x="2.5" y="6" width="12" height="12" rx="3"/><path d="m14.5 10.5 6-3.5v10l-6-3.5"/><circle cx="8.5" cy="12" r="2.4"/>',
  micOff:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 19v3"/><path d="m4 4 16 16"/>',
  speaker:'<path d="M4 9.5v5h3.5L13 19V5L7.5 9.5H4Z"/><path d="M16 9a4.5 4.5 0 0 1 0 6"/><path d="M18.5 6.5a8 8 0 0 1 0 11"/>',
  speakerOff:'<path d="M4 9.5v5h3.5L13 19V5L7.5 9.5H4Z"/><path d="m16.5 9.5 5 5M21.5 9.5l-5 5"/>',
  cameraOff:'<path d="M4 8h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3.5"/><path d="m3.5 3.5 17 17"/>',
  switchCamera:'<path d="M20 8.5A8 8 0 0 0 5.6 5L4 6.6"/><path d="M4 3v4h4"/><path d="M4 15.5A8 8 0 0 0 18.4 19L20 17.4"/><path d="M20 21v-4h-4"/><circle cx="12" cy="12" r="3"/>',
  story:'<circle cx="12" cy="12" r="9" stroke-dasharray="3.6 3"/><circle cx="12" cy="12" r="3.6"/><path d="M12 5.4h.01"/>',
  live:'<circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6"/><path d="M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7.5 14h.01M12 14h.01M16.5 14h.01M7.5 17.5h.01M12 17.5h.01"/>',
  communities:'<circle cx="12" cy="8" r="3.2"/><path d="M6.5 19c.7-2.8 2.9-4.3 5.5-4.3s4.8 1.5 5.5 4.3"/><circle cx="4.8" cy="10" r="2.2"/><circle cx="19.2" cy="10" r="2.2"/><path d="M2.8 17.5c.4-1.7 1.5-2.7 3.2-3M21.2 17.5c-.4-1.7-1.5-2.7-3.2-3"/>',
  gem:'<path d="M7 3.5h10L21 9l-9 11.5L3 9Z"/><path d="M3 9h18M12 20.5 8.5 9l2-5.5M12 20.5 15.5 9l-2-5.5"/>',
  verified:'<path d="M12 21.5s7.5-3.4 7.5-9.5V5.2L12 2.5 4.5 5.2V12c0 6.1 7.5 9.5 7.5 9.5Z"/><path d="m8.8 11.8 2.2 2.2 4.2-4.5"/>',
  storage:'<ellipse cx="12" cy="5.5" rx="7.5" ry="3"/><path d="M4.5 5.5v13c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-13"/><path d="M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3"/>',
  gif:'<rect x="2.5" y="5" width="19" height="14" rx="3"/><text x="12" y="15.6" text-anchor="middle" font-size="7.5" font-weight="800" letter-spacing="1" fill="currentColor" stroke="none" font-family="inherit">GIF</text>',
  sticker:'<path d="M6 3h12a2 2 0 0 1 2 2v9.5L14.5 20H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M20 14.5h-5.5V20"/><path d="M8.5 10h.01M12.5 10h.01"/><path d="M8 13.2c.8.9 1.7 1.3 2.7 1.3"/>',
  presence:'<circle cx="12" cy="12" r="8.5" opacity=".45"/><circle cx="12" cy="12" r="4.6" fill="currentColor" stroke="none"/>',
  chats:'<path d="M8 18H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/><path d="M21 11.5a2.5 2.5 0 0 0-2.5-2.5H12A2.5 2.5 0 0 0 9.5 11.5v4L7 18.5V20h11.5A2.5 2.5 0 0 0 21 17.5Z"/><path d="M12.8 13.5h4.4M12.8 16.5h2.6"/>',
  friends:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6"/><path d="M17.5 15.3c2 .6 3.5 2.2 4 4.7"/><path d="m18.6 2.6.7 1.5 1.5.7-1.5.7-.7 1.5-.7-1.5-1.5-.7 1.5-.7Z" fill="currentColor" stroke="none"/>',
  groups:'<circle cx="12" cy="9" r="3.4"/><path d="M5.5 20c.8-3.4 3.4-5.2 6.5-5.2s5.7 1.8 6.5 5.2"/><circle cx="4.6" cy="11" r="2.3"/><circle cx="19.4" cy="11" r="2.3"/><path d="M2.2 18.6c.4-1.9 1.5-3 3.3-3.4M21.8 18.6c-.4-1.9-1.5-3-3.3-3.4"/>',
  voiceMessage:'<path d="M21 14.5a2.5 2.5 0 0 1-2.5 2.5H8l-4.5 4v-13A2.5 2.5 0 0 1 6 5.5h12.5A2.5 2.5 0 0 1 21 8Z"/><path d="M7.5 10.5v3M11 9v6M14.5 10v4M18 11v2"/>',
  vip:'<path d="M12 21.5s7.5-3.4 7.5-9.5V5.2L12 2.5 4.5 5.2V12c0 6.1 7.5 9.5 7.5 9.5Z"/><path d="m8.2 14.8-.8-5 3.2 2.4L12 8l1.4 4.2 3.2-2.4-.8 5Z"/><path d="M8.2 17h7.6"/>',
  privacy:'<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3.2"/><path d="m4.5 4.5 15 15"/>',
  security:'<path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10Z"/><rect x="9" y="11" width="6" height="5" rx="1.4"/><path d="M10.5 11V9.5a1.5 1.5 0 0 1 3 0V11"/>',
  presenceOffline:'<circle cx="12" cy="12" r="8.5" opacity=".45"/><circle cx="12" cy="12" r="4.6"/>',
  presenceBusy:'<circle cx="12" cy="12" r="8.5" opacity=".45"/><path d="M7.5 12h9" stroke-width="3.4"/>',
  presenceAway:'<circle cx="12" cy="12" r="8.5" opacity=".45"/><path d="M15.5 8.5A5 5 0 1 0 15.5 15.5 6.4 6.4 0 0 1 15.5 8.5Z" fill="currentColor" stroke="none"/>',
  presenceDnd:'<circle cx="12" cy="12" r="8.5" opacity=".45"/><path d="m7 7 10 10" stroke-width="3"/>',
};
/* Canonical V3 inventory names (44) mapped onto the one SVG family above. */
Object.assign(ICON_PATHS, {
  discover: ICON_PATHS.compass, profile: ICON_PATHS.user, notifications: ICON_PATHS.bell,
  add: ICON_PATHS.plus, gallery: ICON_PATHS.image, microphone: ICON_PATHS.mic,
  voiceCall: ICON_PATHS.phone, accept: ICON_PATHS.phoneIncoming, decline: ICON_PATHS.phoneOff,
  mute: ICON_PATHS.micOff, attach: ICON_PATHS.clip, emoji: ICON_PATHS.smile,
  gaming: ICON_PATHS.gamepad, online: ICON_PATHS.presence, offline: ICON_PATHS.presenceOffline,
  busy: ICON_PATHS.presenceBusy, away: ICON_PATHS.presenceAway, dnd: ICON_PATHS.presenceDnd,
});
ICON_PATHS.endCall = ICON_PATHS.phoneOff;
ICON_PATHS.events = ICON_PATHS.calendar;
ICON_PATHS.premium = ICON_PATHS.gem;
ICON_PATHS.badge = ICON_PATHS.verified;
ICON_PATHS.videoOff = ICON_PATHS.cameraOff;
ICON_PATHS.presenceOnline = ICON_PATHS.presence;
let _icSeq = 0;
const I = (n, size = 22, accent = false) => {
  const gid = accent ? `king-grad-${++_icSeq}` : '';
  const defs = accent ? `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#a5ff00"/><stop offset="1" stop-color="#00e5ff"/></linearGradient></defs>` : '';
  return `<svg class="svg-ic king-ic${accent ? ' king-ic-accent' : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${accent ? `url(#${gid})` : 'currentColor'}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${defs}${ICON_PATHS[n] || ''}</svg>`;
};
const emptyIcon = (n) => `<span class="state-art state-empty" aria-hidden="true"><span class="state-crown">${I('crown', 20, true)}</span>${I(n, 44, true)}</span>`;
/* Crown-themed state illustrations: empty / loading / success / warning / error */
function stateArt(kind = 'empty', size = 76) {
  const badge = { success: I('check', 22), warning: '<span class="state-bang">!</span>', error: I('x', 20), loading: '', empty: I('message', 20) }[kind] ?? '';
  return `<span class="state-art state-${kind}" style="width:${size}px;height:${size}px" aria-hidden="true">
    ${kind === 'loading' ? '<span class="state-ring"></span>' : ''}
    <span class="state-crown-lg">${I('crown', Math.round(size * 0.52), true)}</span>
    ${badge ? `<span class="state-badge">${badge}</span>` : ''}</span>`;
}
const loadingState = () => `<div class="empty" role="status">${stateArt('loading')}<div>${t('loading')}</div></div>`;
const crownImg = (style = '', cls = '') => `<img src="/assets/crown.jpg" onerror="this.onerror=null;this.src='/assets/logo.jpg'" alt="KING Chat crown" class="${cls}" style="${style}">`;
const PRESENCE = ['online', 'busy', 'away', 'dnd'];
const presenceOf = (u) => (u && PRESENCE.includes(u.presence) ? u.presence : (u && u.online ? 'online' : 'offline'));
const presenceLabel = (v) => t({ online: 'online', busy: 'busy', away: 'away', dnd: 'doNotDisturb', offline: 'offline' }[v] || 'offline');
const isVerified = (u) => !!(u && (u.verified || u.isVerified));
const verifiedBadge = (u, size = 16) => isVerified(u) ? `<span class="verified-ic" title="${esc(t('verified'))}" aria-label="${esc(t('verified'))}">${I('verified', size, true)}</span>` : '';

const CATEGORIES = ['All', 'Gaming', 'Minecraft', 'Anime', 'Tech', 'General', 'Study', 'Music', 'Sports'];
const CAT_ICON = { Gaming: 'gaming', Minecraft: 'box', Anime: 'sparkles', Tech: 'cpu', General: 'crown', Study: 'book', Music: 'music', Sports: 'trophy', All: 'globe' };

async function api(path, opts = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || t('somethingWrong'));
  return data;
}
const post = (path, body) => api(path, { method: 'POST', body: body || {} });
function toast(msg, kind) {
  const el = $('#toast'); if (!el) return;
  if (!kind) kind = /denied|failed|could not|not supported|not granted|larger than|no longer|connection was lost|not available/i.test(msg) ? 'error'
    : /busy|declined|missed|no answer|cancelled|already in a call|answer or decline/i.test(msg) ? 'warning'
    : /saved|sent|added|joined|created|copied|configured|successful|removed|unblocked|deleted|logged out|speaker on|speaker off|notifications on|notifications off|signed in/i.test(msg) ? 'success' : 'empty';
  el.innerHTML = `<span class="toast-ic toast-${kind}">${kind === 'success' ? I('check', 16) : kind === 'error' ? I('x', 15) : kind === 'warning' ? '<b>!</b>' : I('crown', 16, true)}</span><span>${esc(msg)}</span>`;
  el.classList.add('show'); clearTimeout(el._h); el._h = setTimeout(() => el.classList.remove('show'), 3200);
}
function avatarHtml(u, cls = '') {
  if (!u) return `<div class="avatar ${cls}" style="background:#1a2236;color:var(--lime)">${I('crown', cls === 'lg' ? 44 : 24)}</div>`;
  const pres = presenceOf(u);
  const dot = pres !== 'offline' ? `<span class="dot presence-${pres}" title="${esc(presenceLabel(pres))}"></span>` : '';
  if (u.avatarUrl && !u.avatarHidden) return `<span style="position:relative;flex:none"><img class="avatar ${cls}" src="${esc(u.avatarUrl)}" alt="">${dot}</span>`;
  const inner = u.avatarHidden ? I('privacy', cls === 'lg' ? 40 : 22) : esc(u.avatarEmoji || '👑');
  return `<span style="position:relative;flex:none"><span class="avatar ${cls}" style="background:linear-gradient(135deg,${esc(u.avatarColor || '#168BFF')},#0a0f1e);display:grid;color:#fff">${inner}</span>${dot}</span>`;
}
function fmtTime(ts) {
  const d = new Date(ts), now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (now - d < 7 * 864e5) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}
// ---------- Theme (Light / Dark) ----------
function applyTheme(theme) {
  const t = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('kc_theme', t); } catch (_) {}
  return t;
}
try { applyTheme(localStorage.getItem('kc_theme') || 'dark'); } catch (_) { applyTheme('dark'); }
function stopPolling() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } currentConv = null; }
function enhanceA11y(root) {
  if (!root) return;
  root.querySelectorAll('[onclick]').forEach((el) => {
    if (['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName)) return;
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
    if (!el.dataset.kb) {
      el.dataset.kb = '1';
      el.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target === el) { e.preventDefault(); el.click(); }
      });
    }
  });
}
function sheet(html) {
  $('#sheet-root').innerHTML = `<div class="sheet-wrap" onclick="if(event.target===this)closeSheet()"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
  enhanceA11y($('#sheet-root'));
}
function closeSheet() { $('#sheet-root').innerHTML = ''; }
window.closeSheet = closeSheet;

function bottomNav(active) {
  const item = (key, ic, label, fn) => `<div class="nav-item ${active === key ? 'active' : ''}" onclick="${fn}" aria-label="${esc(label)}" aria-current="${active === key ? 'page' : 'false'}"><span class="ic">${I(ic, 24, active === key)}</span>${label}</div>`;
  return `<nav class="bottom-nav">
    ${item('home', 'home', t('home'), 'showHome()')}
    ${item('friends', 'friends', t('friends'), 'showFriends()')}
    <div class="nav-item"><button class="nav-plus" onclick="showPlusMenu()" aria-label="${esc(t('add'))}">${I('add', 26)}</button></div>
    ${item('discover', 'discover', t('discover'), 'showDiscover()')}
    ${item('profile', 'profile', t('profile'), 'showProfile()')}
  </nav>`;
}
function setScreen(html, nav) { $('#app').innerHTML = html + (nav ? bottomNav(nav) : ''); enhanceA11y($('#app')); const sc = $('#app .screen'); if (sc) sc.scrollTop = 0; }
// Stable mobile shell: app height follows the visual viewport (keyboard),
// so header / bottom nav / composer never move — only content scrolls.
(function stableShell() {
  const vv = window.visualViewport;
  const apply = () => {
    const h = vv ? vv.height : window.innerHeight;
    document.documentElement.style.setProperty('--app-h', h + 'px');
    const box = document.querySelector('#messages');
    const input = document.querySelector('#msg-input');
    if (box && input && document.activeElement === input) requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
  };
  apply();
  if (vv) { vv.addEventListener('resize', apply); vv.addEventListener('scroll', apply); }
  window.addEventListener('resize', apply);
  window.addEventListener('orientationchange', () => setTimeout(apply, 60));
})();

// ---------- Auth screens ----------
function showAuth(mode = 'login') {
  stopPolling();
  setScreen(`<div class="screen no-nav center">
    ${crownImg('width:84px;height:84px;border-radius:24px;object-fit:cover;box-shadow:0 0 44px rgba(0,229,255,.45);margin-top:14px')}
    <h1 class="logo-text" style="font-size:44px">KING <span>Chat</span></h1>
    <p class="muted" style="margin-bottom:22px">${t('signIn')}<br><span class="small">Connect • Chat • Share</span></p>
    <button class="btn white" onclick="googleLogin()"><span style="font-weight:900;color:#4285F4">G</span>&nbsp; ${t('continueGoogle')}</button>
    ${googleConfigured ? '' : '<p class="small muted" style="margin-top:8px">First-time setup? Tap the Google button above to open the two-minute setup screen.</p>'}
    <div class="divider">${t('or')}</div>
    ${mode === 'register' ? '<label class="lbl" style="text-align:left">${t("displayName")}</label><input id="auth-name" placeholder="Your Name"><label class="lbl" style="text-align:left">Gmail (optional — Google sign-in will link to this account)</label><input id="auth-email" type="email" placeholder="you@gmail.com" autocomplete="email">' : ''}
    <label class="lbl" style="text-align:left">${t('username')}</label>
    <input id="auth-user" placeholder="${t('username')}" autocomplete="username">
    <label class="lbl" style="text-align:left">${t('password')}</label>
    <input id="auth-pass" type="password" placeholder="${t('password')} (min. 6 characters)" autocomplete="current-password">
    <div style="height:18px"></div>
    <button class="btn" onclick="${mode === 'register' ? 'doRegister()' : 'doLogin()'}">${mode === 'register' ? t('createAccount') : t('signIn')}</button>
    ${mode === 'login' ? '<p style="margin-top:14px;text-align:right"><a href="#" onclick="showForgot();return false">'+t('forgotPassword')+'</a></p>' : ''}
    <p style="margin-top:16px" class="muted">${mode === 'register'
      ? 'Already have an account? <a href="#" onclick="showAuth(\'login\');return false">'+t('signIn')+'</a>'
      : 'Don\'t have an account? <a href="#" onclick="showAuth(\'register\');return false">'+t('signUp')+'</a>'}</p>
  </div>`);
}
window.showAuth = showAuth;
window.googleLogin = () => {
  // App ke andar: native Google Sign-In (account picker app me hi, browser nahi)
  if (window.KingChat && KingChat.googleSignIn) { toast('Choose your Google account'); KingChat.googleSignIn(); return; }
  if (googleConfigured) location.href = '/auth/google';
  else showGoogleSetup();
};
// Android native sign-in ka result yahan aata hai
window.onNativeGoogleToken = async (idToken) => {
  try {
    const d = await post('/api/auth/google/native', { idToken });
    me = d.user; saveSessionToken(d.sessionToken); afterLogin();
    toast('Signed in with Google');
  } catch (e) { toast(e.message || 'Google sign-in failed. Please try again.'); }
};
window.onNativeGoogleError = (msg) => { toast(msg || 'Google sign-in was cancelled.'); };

// ---------- Google setup screen (pehli baar, King khud keys paste karta hai) ----------
async function showGoogleSetup() {
  stopPolling();
  let redirectUri = location.origin + '/auth/google/callback';
  try { const cfg = await api('/api/config'); if (cfg.redirectUri) redirectUri = cfg.redirectUri; } catch (_) {}
  setScreen(`<div class="screen no-nav">
    <div class="topbar"><button class="icon-btn" onclick="showAuth()" aria-label="Back">${I('back')}</button><h1 class="title">Google Login Setup</h1></div>
    <p class="muted" style="line-height:1.65">Your <b>Client ID is already created</b> and filled in below. You only need to paste the <b>Client Secret</b> — it takes one minute:</p>
    <div class="card" style="margin:16px 0;line-height:1.85">
      <b>1.</b> <a href="https://console.cloud.google.com" target="_blank" rel="noopener">console.cloud.google.com</a> — select the <b>KING Chat</b> project at the top<br>
      <b>2.</b> APIs &amp; Services → <b>Credentials</b> → click <b>KING Chat Web</b><br>
      <b>3.</b> Copy the <b>Client Secret</b> shown there and paste it below.<br>
      <b>4.</b> The Redirect URI is already configured:<br>
      <code style="display:block;background:#0d1322;border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:10px;margin:8px 0;word-break:break-all" id="gs-redirect-show">${esc(redirectUri)}</code>
      <button class="btn ghost sm" onclick="navigator.clipboard&&navigator.clipboard.writeText('${esc(redirectUri)}');toast('Redirect URI copied')">Copy</button><br>
      <b>5.</b> Tap Save — Google sign-in goes live.<br><span class="small">Note: the Google app is currently in Testing mode, so only test users can sign in. Publish the OAuth consent screen, or add your friends as test users, to let them sign in.</span>
    </div>
    <label class="lbl">Google Client ID</label>
    <input id="gs-id" value="656159139661-89m4cqclqafkhnp70v91d2cr2ti5r0vt.apps.googleusercontent.com" autocomplete="off">
    <label class="lbl">Google Client Secret</label>
    <input id="gs-secret" type="password" placeholder="GOCSPX-..." autocomplete="off">
    <label class="lbl">Redirect URI (keep the value above)</label>
    <input id="gs-redirect" value="${esc(redirectUri)}" autocomplete="off">
    <div style="height:20px"></div>
    <button class="btn" onclick="saveGoogleSetup()">Save and Sign In with Google</button>
    <p class="small muted center" style="margin-top:14px">Your keys are stored only on your server and are never shown to anyone.<br>
    Not now? <a href="#" onclick="showAuth();return false">Sign in with a username</a></p>
  </div>`);
}
window.showGoogleSetup = showGoogleSetup;
window.saveGoogleSetup = async () => {
  try {
    await post('/api/setup/google', {
      clientId: $('#gs-id').value.trim(),
      clientSecret: $('#gs-secret').value.trim(),
      redirectUri: $('#gs-redirect').value.trim(),
    });
    googleConfigured = true;
    toast('Google sign-in is configured');
    window.googleLogin();
  } catch (e) { toast(e.message); }
};
window.doLogin = async () => {
  try { const d = await post('/api/auth/login', { username: $('#auth-user').value, password: $('#auth-pass').value }); me = d.user; saveSessionToken(d.sessionToken); afterLogin(); }
  catch (e) { toast(e.message); }
};
window.doRegister = async () => {
  try { const d = await post('/api/auth/register', { username: $('#auth-user').value, password: $('#auth-pass').value, displayName: $('#auth-name').value, email: ($('#auth-email') || {}).value || '' }); me = d.user; saveSessionToken(d.sessionToken); afterLogin(); }
  catch (e) { toast(e.message); }
};
function saveSessionToken(t) { try { if (t && window.KingChat && KingChat.saveSession) KingChat.saveSession(t); } catch (_) {} }
function afterLogin() { if (me.theme) applyTheme(me.theme); if (me.language) applyLanguage(me.language); startIncomingCallPolling(); if (!me.profileComplete) showProfileSetup(); else showHome(); }

// ---------- Profile setup / edit ----------
let setupAvatar = { emoji: '👑', color: '#168BFF', image: null };
function showProfileSetup(edit = false) {
  stopPolling();
  setupAvatar = { emoji: me.avatarEmoji || '👑', color: me.avatarColor || '#168BFF', image: null, remove: false };
  setScreen(`<div class="screen no-nav">
    <div class="topbar">${edit ? '<button class="icon-btn" onclick="showProfile()" aria-label="Back">'+I('back')+'</button>' : ''}<h1 class="title">${edit ? t('editProfile') : 'Set Up Your Profile'}</h1></div>
    <p class="muted">${edit ? 'Update your profile details.' : 'Choose a username and profile photo.'}</p>
    <div class="center" style="margin:22px 0">
      <div id="setup-avatar">${avatarHtml(me, 'lg')}</div>
      <div style="margin-top:12px" class="chips" >
        <span style="flex:1"></span>
        <button class="btn ghost sm" onclick="document.getElementById('avatar-file').click()">${I('camera',16)} Upload Photo</button>
        <input type="file" id="avatar-file" accept="image/*" hidden onchange="pickAvatarFile(this)">
        <span style="flex:1"></span>
      </div>
      <div class="emoji-grid" style="margin-top:14px">${'👑 🎮 ⛏️ 🚀 ⭐ 🌙 🔥 💎 🦁 🐺 😎 🤖'.split(' ').map((e) => `<span onclick="pickEmoji('${e}')">${e}</span>`).join('')}</div>
      <div class="chips" style="justify-content:center;margin-top:10px">${['#168BFF', '#A5FF00', '#FFB800', '#FF5C8A', '#9B5CFF', '#00E5FF'].map((c) => `<span class="chip" style="background:${c};width:34px;height:34px;padding:0;border-radius:50%" onclick="pickColor('${c}')"></span>`).join('')}</div>
    </div>
    <label class="lbl">Full Name</label><input id="pf-name" value="${esc(me.displayName || '')}" placeholder="Your Name">
    <label class="lbl">${t('username')}</label><input id="pf-user" value="${esc(me.username || '')}" placeholder="King_Chat" oninput="checkUsername(this.value)">
    <p id="pf-user-status" class="small" style="margin-top:6px"></p>
    <label class="lbl">Bio</label><input id="pf-bio" value="${esc(me.bio || '')}" placeholder="Tell people about yourself...">
    ${me.email ? `<label class="lbl">Email</label><input value="${esc(me.email)}" disabled>` : ''}
    <div style="height:20px"></div>
    <button class="btn" onclick="saveProfile(${edit})">${edit ? t('saveChanges') : t('continueBtn')}</button>
    ${edit ? '' : '<p class="muted small center" style="margin-top:12px">You can change this later.</p>'}
  </div>`);
  checkUsername(me.username || '');
}
window.showProfileSetup = showProfileSetup;
window.pickEmoji = (e) => { setupAvatar.emoji = e; setupAvatar.image = null; setupAvatar.remove = true; me.avatarEmoji = e; me.avatarUrl = null; $('#setup-avatar').innerHTML = avatarHtml({ ...me, avatarEmoji: e, avatarColor: setupAvatar.color }, 'lg'); };
window.pickColor = (c) => { setupAvatar.color = c; $('#setup-avatar').innerHTML = avatarHtml({ ...me, avatarEmoji: setupAvatar.emoji, avatarColor: c, avatarUrl: setupAvatar.image ? me.avatarUrl : null }, 'lg'); };
window.pickAvatarFile = (input) => {
  const f = input.files[0]; if (!f) return;
  // Photo ko 512px JPEG me chhota karke bhejo — database me save hoti hai,
  // sabko fast dikhti hai aur permanent rehti hai.
  const url = URL.createObjectURL(f); const img = new Image();
  img.onload = () => {
    const size = Math.min(img.width, img.height), out = Math.min(512, size);
    const c = document.createElement('canvas'); c.width = out; c.height = out;
    c.getContext('2d').drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, out, out);
    URL.revokeObjectURL(url);
    const dataUrl = c.toDataURL('image/jpeg', 0.85);
    setupAvatar.image = { filename: 'avatar.jpg', mime: 'image/jpeg', dataBase64: dataUrl.split(',')[1] };
    setupAvatar.remove = false;
    $('#setup-avatar').innerHTML = `<img class="avatar lg" src="${dataUrl}">`;
  };
  img.onerror = () => toast('That image could not be read.');
  img.src = url;
};
let userCheckTimer;
window.checkUsername = (v) => {
  clearTimeout(userCheckTimer);
  userCheckTimer = setTimeout(async () => {
    const el = $('#pf-user-status'); if (!el) return;
    if (!v) { el.textContent = ''; return; }
    const d = await api('/api/auth/username-available?username=' + encodeURIComponent(v)).catch(() => null);
    if (!d) return;
    el.innerHTML = d.available ? '<span class="lime">Username is available</span>' : `<span style="color:var(--red)">${esc(d.reason || 'This username is taken')}</span>`;
  }, 350);
};
window.saveProfile = async (edit) => {
  try {
    const d = await post('/api/profile', {
      username: $('#pf-user').value.trim(), displayName: $('#pf-name').value.trim(), bio: $('#pf-bio').value.trim(),
      avatarEmoji: setupAvatar.emoji, avatarColor: setupAvatar.color, avatarImage: setupAvatar.image, removeAvatar: !!setupAvatar.remove && !setupAvatar.image,
    });
    me = d.user; toast('Profile saved'); edit ? showProfile() : showHome();
  } catch (e) { toast(e.message); }
};
function readFileB64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve({ filename: file.name, mime: file.type || 'application/octet-stream', dataBase64: String(r.result).split(',')[1] });
    r.onerror = reject; r.readAsDataURL(file);
  });
}

// ---------- Home ----------
async function showHome() {
  stopPolling();
  setScreen('<div class="screen">'+loadingState()+'</div>', 'home');
  const [convs, stats] = await Promise.all([api('/api/conversations'), api('/api/stats')]);
  const recent = convs.conversations;
  setScreen(`<div class="screen">
    <div class="topbar">
      ${crownImg('width:44px;height:44px;border-radius:13px;object-fit:cover')}
      <h1 class="title">KING <span class="lime" style="font-style:italic">Chat</span></h1>
      <div class="spacer"></div>
      <button class="icon-btn" onclick="showSearch()" aria-label="${esc(t('search'))}">${I('search')}</button>
      <button class="icon-btn" onclick="showNotifications()" aria-label="${esc(t('notifications'))}">${I('notifications')}${stats.unreadNotifs ? `<span class="badge">${stats.unreadNotifs}</span>` : ''}</button>
      <button class="icon-btn" onclick="showSettings()" aria-label="${esc(t('settings'))}">${I('settings')}</button>
    </div>
    <div class="banner"><div style="flex:1"><h2>${t('welcomeBack')}, ${esc(me.displayName || me.username)}</h2>
      <p class="muted small" style="margin-top:5px">${t('welcomeSub')}</p></div>
      ${crownImg('')}</div>
    <div class="tiles home-tiles">
      <div class="tile" onclick="showChats()" aria-label="${esc(t('chats'))}"><span class="ic">${I('chats',26)}</span>${t('chats')}<span class="tile-count">${stats.chats}</span></div>
      <div class="tile" onclick="showFriends()" aria-label="${esc(t('friends'))}"><span class="ic">${I('friends',26)}</span>${t('friends')}<span class="tile-count">${stats.friends}</span></div>
      <div class="tile" onclick="showGroups()" aria-label="${esc(t('groups'))}"><span class="ic">${I('groups',26)}</span>${t('groups')}<span class="tile-count">${stats.groups}</span></div>
      <div class="tile" onclick="showDiscover()" aria-label="${esc(t('discover'))}"><span class="ic">${I('discover',26)}</span>${t('discover')}<span class="tile-count">${I('story',14)}</span></div>
    </div>
    <div style="display:flex;align-items:center"><h2 class="sec" style="flex:1;margin:6px 0">${t('recentChats')}</h2>
      <a href="#" onclick="showChats();return false" class="small">${t('seeAll')}</a></div>
    ${recent.length ? recent.slice(0, 12).map(convRow).join('') : `<div class="empty">${emptyIcon('chats')}Welcome to KING Chat!<br>You have no chats yet. Search for a friend by username to send a friend request, or tap + to create your first group.</div>`}
  </div>`, 'home');
}
window.showHome = showHome;
function convRow(c) {
  const last = c.lastMessage;
  const preview = !last ? 'Start chatting' : last.type === 'text' || last.type === 'system' ? last.text : last.type[0].toUpperCase() + last.type.slice(1);
  const av = c.type === 'direct' && c.other ? avatarHtml(c.other) : `<span class="avatar" style="background:linear-gradient(135deg,#168BFF,#0a0f1e);display:grid">${esc(c.avatarEmoji)}</span>`;
  return `<div class="row" onclick="openChat(${c.id})">${av}
    <div class="grow"><div style="display:flex;gap:8px"><b class="ellipsis" style="flex:1">${esc(c.title)}</b>
    <span class="small muted">${last ? fmtTime(last.createdAt) : ''}</span></div>
    <div class="muted small ellipsis">${esc(preview)}</div></div>
    ${c.unread ? `<span class="unread">${c.unread}</span>` : ''}</div>`;
}
async function showChats() {
  stopPolling();
  const d = await api('/api/conversations');
  setScreen(`<div class="screen"><div class="topbar"><button class="icon-btn" onclick="showHome()" aria-label="Back">${I('back')}</button><h1 class="title">${t('chats')}</h1></div>
    ${d.conversations.length ? d.conversations.map(convRow).join('') : '<div class="empty">'+emptyIcon('chats')+'You have no chats yet.<br>Add friends from the Friends tab and your chats will appear here.</div>'}
  </div>`, 'home');
}
window.showChats = showChats;
function showPlusMenu() {
  sheet(`<h2 class="sec" style="margin-top:0">What would you like to do?</h2>
    <div class="menu-item" onclick="closeSheet();showSearch()"><span class="ic">${I('userPlus')}</span>${t('addFriend')} / New Chat<span class="chev">${I('chev',18)}</span></div>
    <div class="menu-item" onclick="closeSheet();showCreateGroup()"><span class="ic">${I('groups')}</span>${t('createGroup')}<span class="chev">${I('chev',18)}</span></div>
    <div class="menu-item" onclick="closeSheet();showGroups()"><span class="ic">${I('communities')}</span>Join a Public Group<span class="chev">${I('chev',18)}</span></div>
    <div class="menu-item" onclick="closeSheet();showFriends('requests')"><span class="ic">${I('mail')}</span>${t('requests')}<span class="chev">${I('chev',18)}</span></div>`);
}
window.showPlusMenu = showPlusMenu;

// ---------- Search / people ----------
function relationBtn(u) {
  if (u.relation === 'friends') return `<button class="btn sm" onclick="startDirect(${u.id})">${t('chat')}</button>`;
  if (u.relation === 'sent') return `<button class="btn ghost sm" disabled>Requested</button>`;
  if (u.relation === 'incoming') return `<button class="btn sm" onclick="showFriends('requests')">Respond</button>`;
  if (u.relation === 'blocked') return `<button class="btn ghost sm" onclick="unblockUser(${u.id})">Unblock</button>`;
  return `<button class="btn sm" onclick="sendRequest(${u.id},this)">+ ${t('addFriend')}</button>`;
}
function userRow(u, extra = '') {
  return `<div class="row" style="cursor:default">${avatarHtml(u)}
    <div class="grow"><b>${esc(u.displayName || u.username)}</b> ${verifiedBadge(u)} ${presenceOf(u) !== 'offline' ? `<span class="presence-txt presence-${presenceOf(u)} small">${I(presenceOf(u),13)} ${esc(presenceLabel(presenceOf(u)))}</span>` : ''}
    <div class="muted small ellipsis">@${esc(u.username)}${u.bio ? ' • ' + esc(u.bio) : ''}</div></div>${extra || relationBtn(u)}</div>`;
}
function showSearch() {
  stopPolling();
  setScreen(`<div class="screen"><div class="topbar"><button class="icon-btn" onclick="showHome()" aria-label="Back">${I('back')}</button><h1 class="title">Find Friends</h1></div>
    <input id="search-q" placeholder="Search by username..." oninput="doSearch(this.value)">
    <div id="search-results" style="margin-top:12px"><div class="empty">${emptyIcon('search')}Type a username to find your friend.</div></div>
  </div>`, 'friends');
  doSearch('');
}
window.showSearch = showSearch;
let searchTimer;
window.doSearch = (v) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(async () => {
    const d = await api('/api/users/search?q=' + encodeURIComponent(v)).catch(() => ({ users: [] }));
    const el = $('#search-results'); if (!el) return;
    el.innerHTML = d.users.length ? d.users.map((u) => userRow(u)).join('') : '<div class="empty">'+emptyIcon('search')+'No users found.</div>';
  }, 250);
};
window.sendRequest = async (id, btn) => {
  try { await post('/api/friends/request', { userId: id }); toast('Friend request sent'); if (btn) { btn.textContent = 'Requested'; btn.disabled = true; } }
  catch (e) { toast(e.message); }
};
window.unblockUser = async (id) => { await post('/api/friends/block', { userId: id, unblock: true }); toast('User unblocked'); showSearch(); };
window.startDirect = async (id) => {
  try { const d = await post('/api/conversations/direct', { userId: id }); openChat(d.conversation.id); }
  catch (e) { toast(e.message); }
};

// ---------- Friends ----------
async function showFriends(tab = 'all') {
  stopPolling();
  setScreen('<div class="screen">'+loadingState()+'</div>', 'friends');
  const [f, r] = await Promise.all([api('/api/friends'), api('/api/friends/requests')]);
  let body = '';
  if (tab === 'all' || tab === 'online') {
    const list = tab === 'online' ? f.friends.filter((u) => u.online) : f.friends;
    body = list.length ? list.map((u) => userRow(u, `<button class="btn sm" onclick="startDirect(${u.id})">Chat</button>
      <button class="icon-btn" onclick="friendMenu(${u.id},'${esc(u.username)}')" aria-label="More options for ${esc(u.username)}">${I('more')}</button>`)).join('')
      : `<div class="empty">${emptyIcon('groups')}${tab === 'online' ? 'No friends are online right now.' : 'You have no friends yet.<br>Search to add a friend!'}</div>`;
  } else if (tab === 'requests') {
    body = `<h2 class="sec">${t('incomingRequests')} (${r.incoming.length})</h2>` +
      (r.incoming.length ? r.incoming.map((x) => `<div class="card" style="margin-bottom:10px">${userRow(x.user, '')}
        <p class="muted small">Wants to be your friend.</p>
        <div style="display:flex;gap:10px;margin-top:12px">
        <button class="btn sm" style="flex:1;background:var(--blue);color:#fff" onclick="reqAction(${x.requestId},'accept')">${t('accept')}</button>
        <button class="btn ghost sm" style="flex:1" onclick="reqAction(${x.requestId},'decline')">${t('decline')}</button></div></div>`).join('')
        : '<div class="empty">'+emptyIcon('friends')+'No new requests.</div>') +
      `<h2 class="sec">${t('sentRequests')} (${r.sent.length})</h2>` +
      (r.sent.length ? r.sent.map((x) => userRow(x.user, `<button class="btn ghost sm" onclick="reqAction(${x.requestId},'cancel')">${t('cancel')}</button>`)).join('')
        : '<p class="muted small">No pending sent requests.</p>');
  }
  setScreen(`<div class="screen">
    <div class="topbar"><h1 class="title" style="flex:1">${t('friends')}</h1>
      <button class="icon-btn" onclick="showSearch()" aria-label="${esc(t('search'))}">${I('search')}</button>
      <button class="icon-btn" onclick="showSearch()" aria-label="${esc(t('addFriend'))}">${I('userPlus')}</button></div>
    <div class="tabs">
      <button class="tab ${tab === 'all' ? 'active' : ''}" onclick="showFriends('all')">${t('all')}</button>
      <button class="tab ${tab === 'online' ? 'active' : ''}" onclick="showFriends('online')">${t('online')}</button>
      <button class="tab ${tab === 'requests' ? 'active' : ''}" onclick="showFriends('requests')">${t('requests')} (${r.incoming.length})</button>
    </div>${body}</div>`, 'friends');
}
window.showFriends = showFriends;
window.reqAction = async (id, action) => {
  try { await post(`/api/friends/request/${id}/${action}`); toast(action === 'accept' ? 'Friend added' : 'Done'); showFriends('requests'); }
  catch (e) { toast(e.message); }
};
window.friendMenu = (id, username) => {
  sheet(`<h2 class="sec" style="margin-top:0">@${esc(username)}</h2>
    <div class="menu-item" onclick="closeSheet();startDirect(${id})"><span class="ic">${I('message')}</span>${t('chat')}</div>
    <div class="menu-item" onclick="removeFriend(${id})"><span class="ic">${I('userMinus')}</span>Remove friend</div>
    <div class="menu-item" onclick="blockUser(${id})"><span class="ic">${I('ban')}</span><span style="color:var(--red)">Block user</span></div>`);
};
window.removeFriend = async (id) => { await post('/api/friends/remove', { userId: id }); closeSheet(); toast('Friend removed'); showFriends(); };
window.blockUser = async (id) => { await post('/api/friends/block', { userId: id }); closeSheet(); toast('User blocked'); showFriends(); };

// ---------- Groups / Discover ----------
async function showGroups(tab = 'popular', cat = 'All') {
  stopPolling();
  setScreen('<div class="screen">'+loadingState()+'</div>', 'discover');
  let groups = [];
  if (tab === 'mine') {
    const d = await api('/api/conversations');
    groups = d.conversations.filter((c) => c.type === 'group').map((c) => ({ ...c, joined: true }));
  } else {
    const d = await api('/api/groups?category=' + encodeURIComponent(cat));
    groups = d.groups;
  }
  setScreen(`<div class="screen">
    <div class="topbar"><button class="icon-btn" onclick="showHome()" aria-label="Back">${I('back')}</button><h1 class="title" style="flex:1">${t('groups')}</h1>
      <button class="icon-btn" onclick="showCreateGroup()" aria-label="${esc(t('createGroup'))}">${I('add')}</button></div>
    <div class="tabs">
      <button class="tab ${tab === 'popular' ? 'active' : ''}" onclick="showGroups('popular')">${t('popular')}</button>
      <button class="tab ${tab === 'mine' ? 'active' : ''}" onclick="showGroups('mine')">${t('myGroups')}</button>
    </div>
    ${tab === 'popular' ? `<div class="chips" style="margin-bottom:14px">${CATEGORIES.map((c) => `<span class="chip ${cat === c ? 'active' : ''}" onclick="showGroups('popular','${c}')">${I(CAT_ICON[c],16)} ${c}</span>`).join('')}</div>` : ''}
    ${groups.length ? groups.map((g) => `<div class="row" onclick="openChat(${g.id})">
      <span class="avatar" style="background:linear-gradient(135deg,#168BFF,#0a0f1e);display:grid">${esc(g.avatarEmoji)}</span>
      <div class="grow"><b class="ellipsis">${esc(g.title)}</b>
      <div class="muted small ellipsis">${esc(g.category)} • ${g.memberCount} ${t('members')}${g.description ? ' • ' + esc(g.description) : ''}</div></div>
      ${g.joined ? '<button class="btn ghost sm" onclick="event.stopPropagation();openChat(' + g.id + ')">'+t('open')+'</button>'
        : `<button class="btn sm" style="background:var(--blue);color:#fff" onclick="event.stopPropagation();joinGroup(${g.id})">${t('join')}</button>`}
      ${g.unread ? `<span class="unread">${g.unread}</span>` : ''}</div>`).join('')
      : '<div class="empty">'+emptyIcon('groups')+'No groups found. Create the first one!</div>'}
    <div style="height:16px"></div><button class="btn" onclick="showCreateGroup()">${t('createGroup')}</button>
  </div>`, 'discover');
}
window.showGroups = showGroups;
window.joinGroup = async (id) => {
  try { await post(`/api/groups/${id}/join`); toast('You joined the group'); openChat(id); }
  catch (e) { toast(e.message); }
};
function showCreateGroup() {
  stopPolling();
  setScreen(`<div class="screen no-nav">
    <div class="topbar"><button class="icon-btn" onclick="showGroups()" aria-label="Back">${I('back')}</button><h1 class="title">${t('createGroup')}</h1></div>
    <label class="lbl">Group Name</label><input id="g-name" placeholder="My Group">
    <label class="lbl">Category</label>
    <div class="chips" id="g-cats">${CATEGORIES.slice(1).map((c, i) => `<span class="chip ${i === 4 ? 'active' : ''}" data-cat="${c}" onclick="pickChip(this,'g-cats')">${I(CAT_ICON[c],16)} ${c}</span>`).join('')}</div>
    <label class="lbl">Group Icon</label>
    <div class="emoji-grid">${'👑 🎮 ⛏️ 🌸 💻 🚀 ⭐ 🔥 🏆 🎵'.split(' ').map((e) => `<span onclick="document.getElementById('g-emoji').value='${e}';toast('Icon: ${e}')">${e}</span>`).join('')}</div>
    <input id="g-emoji" value="👑" style="margin-top:8px">
    <label class="lbl">Description</label><input id="g-desc" placeholder="What is this group about?">
    <div class="menu-item"><span class="ic">${I('globe')}</span>Public group (anyone can join)
      <span class="switch on" id="g-public" role="switch" aria-checked="true" aria-label="Public group" onclick="this.classList.toggle('on');this.setAttribute('aria-checked',this.classList.contains('on'))"></span></div>
    <div style="height:18px"></div>
    <button class="btn" onclick="doCreateGroup()">${t('createGroup')}</button>
  </div>`);
}
window.showCreateGroup = showCreateGroup;
window.pickChip = (el, wrapId) => { document.querySelectorAll('#' + wrapId + ' .chip').forEach((c) => c.classList.remove('active')); el.classList.add('active'); };
window.doCreateGroup = async () => {
  const cat = document.querySelector('#g-cats .chip.active')?.dataset.cat || 'General';
  try {
    const d = await post('/api/groups', {
      name: $('#g-name').value, category: cat, description: $('#g-desc').value,
      avatarEmoji: $('#g-emoji').value || '👑', isPublic: $('#g-public').classList.contains('on'),
    });
    toast('Group created'); openChat(d.conversation.id);
  } catch (e) { toast(e.message); }
};
async function showDiscover() {
  stopPolling();
  const [g, p] = await Promise.all([api('/api/groups'), api('/api/discover/people')]);
  setScreen(`<div class="screen">
    <div class="topbar"><h1 class="title">${t('discover')}</h1></div>
    <h2 class="sec" style="margin-top:4px">${t('categories')}</h2>
    <div class="tiles" style="grid-template-columns:repeat(4,1fr)">
      ${CATEGORIES.slice(1).map((c) => `<div class="tile" onclick="showGroups('popular','${c}')"><span class="ic">${I(CAT_ICON[c],26)}</span>${c}</div>`).join('')}
    </div>
    <h2 class="sec">${t('popular')} ${t('groups')}</h2>
    ${g.groups.length ? g.groups.slice(0, 6).map((x) => `<div class="row" onclick="openChat(${x.id})">
      <span class="avatar" style="background:linear-gradient(135deg,#168BFF,#0a0f1e);display:grid">${esc(x.avatarEmoji)}</span>
      <div class="grow"><b>${esc(x.title)}</b><div class="muted small">${x.memberCount} ${t('members')} • ${esc(x.category)}</div></div>
      ${x.joined ? '<span class="lime small">Joined</span>' : `<button class="btn sm" style="background:var(--blue);color:#fff" onclick="event.stopPropagation();joinGroup(${x.id})">${t('join')}</button>`}</div>`).join('')
      : '<div class="empty">'+emptyIcon('groups')+'There are no public groups yet.<br>Choose a category and create the first group!</div>'}
    <h2 class="sec">${t('suggestedPeople')}</h2>
    ${p.users.slice(0, 8).map((u) => userRow(u)).join('') || '<div class="empty">'+emptyIcon('groups')+'There are no other users yet.<br>Share the app link with your friends so they can join with Google!</div>'}
  </div>`, 'discover');
}
window.showDiscover = showDiscover;

// ---------- Chat ----------
async function openChat(convId) {
  stopPolling();
  const convs = await api('/api/conversations');
  let conv = convs.conversations.find((c) => c.id === convId);
  if (!conv) { // public group not joined yet -> join first
    try { const d = await post(`/api/groups/${convId}/join`); conv = d.conversation; }
    catch (e) { toast(e.message); return showGroups(); }
  }
  currentConv = conv; lastMsgId = 0; replyTo = null;
  const sub = conv.type === 'group' ? `${conv.memberCount} ${t('members')} • ${esc(conv.category)}`
    : (conv.other?.online ? t('online') : 'last seen ' + (conv.other?.lastSeen ? fmtTime(conv.other.lastSeen) : '—'));
  const av = conv.type === 'direct' && conv.other ? avatarHtml(conv.other, 'sm')
    : `<span class="avatar sm" style="background:linear-gradient(135deg,#168BFF,#0a0f1e);display:grid">${esc(conv.avatarEmoji)}</span>`;
  setScreen(`
    <div class="chat-head">
      <button class="icon-btn" onclick="showHome()" aria-label="Back">${I('back')}</button>${av}
      <div style="flex:1;min-width:0"><b class="ellipsis" style="display:block">${esc(conv.title)}</b>
      <span class="small muted">${sub}</span></div>
      <button class="icon-btn call-btn upcoming" onclick="showCallingUpcoming('voice')" aria-label="${esc(t('voiceCall'))} — ${esc(t('upcoming'))}" title="${esc(t('voiceCall'))} — ${esc(t('upcoming'))}">${I('voiceCall', 21)}<span class="upcoming-badge">${esc(t('upcoming'))}</span></button>
      <button class="icon-btn call-btn upcoming" onclick="showCallingUpcoming('video')" aria-label="${esc(t('videoCall'))} — ${esc(t('upcoming'))}" title="${esc(t('videoCall'))} — ${esc(t('upcoming'))}">${I('videoCall', 22)}<span class="upcoming-badge">${esc(t('upcoming'))}</span></button>
      ${conv.type === 'group' ? `<button class="icon-btn" onclick="groupInfo(${conv.id})" aria-label="Group info">${I('info')}</button>` : ''}
    </div>
    <div class="messages" id="messages">${loadingState()}</div>
    <div class="typing" id="typing"></div>
    <div id="reply-bar"></div>
    <div class="composer">
      <button class="round-btn" onclick="showAttachSheet()" aria-label="${esc(t('attach'))}">${I('attach')}</button>
      <input id="msg-input" placeholder="${t('typeMessage')}" autocomplete="off"
        onkeydown="if(event.key==='Enter')sendText()" oninput="sendTyping()">
      <button class="round-btn gif-btn" onclick="showGifPicker()" title="Send a GIF" aria-label="Send a GIF">${I('gif', 26)}</button>
      <button class="round-btn" onclick="showEmojiPicker()" aria-label="${esc(t('emoji'))}">${I('emoji')}</button>
      <button class="round-btn" id="mic-btn" onclick="toggleVoice()" aria-label="${esc(t('voiceMessage'))}">${I('voiceMessage')}</button>
      <button class="send-btn" onclick="sendText()" aria-label="${esc(t('send'))}">${I('send')}</button>
    </div>`);
  await loadMessages(true);
  pollTimer = setInterval(() => loadMessages(false), 2000);
}
window.openChat = openChat;
async function loadMessages(first) {
  if (!currentConv) return;
  try {
    const d = await api(`/api/conversations/${currentConv.id}/messages?after=${first ? 0 : lastMsgId}`);
    const box = $('#messages'); if (!box) return;
    if (first) box.innerHTML = d.messages.length ? '' : '<div class="empty">'+emptyIcon('chats')+'Send the first message!</div>';
    for (const m of d.messages) { box.insertAdjacentHTML('beforeend', msgHtml(m)); lastMsgId = Math.max(lastMsgId, m.id); }
    if (d.messages.length || first) box.scrollTop = box.scrollHeight;
    const t = $('#typing');
    if (t) t.textContent = d.typing.length ? `${d.typing.join(', ')} typing...` : '';
  } catch (e) { /* polling error ignore */ }
}
function msgHtml(m) {
  if (m.type === 'system') return `<div class="msg system" id="msg-${m.id}">${esc(m.text)}</div>`;
  const mine = m.senderId === me.id;
  let inner = '';
  if (!mine && currentConv?.type === 'group') inner += `<div class="sender">${esc(m.sender?.displayName || m.sender?.username || '')}</div>`;
  if (m.reply) inner += `<div class="quote"><b>${esc(m.reply.senderName)}</b><br>${esc(m.reply.text)}</div>`;
  if (m.deleted) inner += '<span>This message was deleted</span>';
  else if (m.type === 'sticker') inner += `<div class="sticker-big">${esc(m.text)}</div>`;
  else if ((m.type === 'image' || m.type === 'gif') && m.attachment) inner += `<img src="${m.attachment.url}" loading="lazy">${m.text ? `<div>${esc(m.text)}</div>` : ''}`;
  else if (m.type === 'video' && m.attachment) inner += `<video src="${m.attachment.url}" controls playsinline></video>${m.text ? `<div>${esc(m.text)}</div>` : ''}`;
  else if (m.type === 'audio' && m.attachment) inner += `<div>${I('voiceMessage',16)} Voice message</div><audio src="${m.attachment.url}" controls></audio>`;
  else if (m.type === 'file' && m.attachment) inner += `<div class="file-card"><span class="file-ic">${I('file',26)}</span><div style="flex:1;min-width:0"><b class="ellipsis" style="display:block">${esc(m.attachment.filename)}</b><span class="small">${(m.attachment.size / 1024).toFixed(1)} KB</span></div><a href="${m.attachment.url}" download aria-label="Download">${I('download',22)}</a></div>${m.text ? `<div>${esc(m.text)}</div>` : ''}`;
  else if (m.type === 'location') inner += `<div>${I('pin',18)} <b>${esc(m.meta.label || 'Location')}</b><br><a href="https://maps.google.com/?q=${m.meta.lat},${m.meta.lng}" target="_blank" rel="noopener">Open in Google Maps</a></div>`;
  else if (m.type === 'contact') inner += `<div class="file-card"><span class="file-ic">${I('user',26)}</span><div><b>${esc(m.meta.name)}</b><br><a href="tel:${esc(m.meta.phone)}">${esc(m.meta.phone)}</a></div></div>`;
  else if (m.type === 'poll') {
    inner += `<div><b>${esc(m.text)}</b></div>` + m.meta.options.map((o, i) => {
      const pct = m.meta.totalVotes ? Math.round((m.meta.counts[i] / m.meta.totalVotes) * 100) : 0;
      return `<div class="poll-opt" onclick="votePoll(${m.id},${i})"><div class="poll-bar" style="width:${pct}%"></div><span>${m.meta.myVote === i ? I('check',15)+' ' : ''}${esc(o)} — ${pct}% (${m.meta.counts[i]})</span></div>`;
    }).join('') + `<div class="small" style="margin-top:6px">${m.meta.totalVotes} votes</div>`;
  } else inner += `<div>${esc(m.text).replace(/\n/g, '<br>')}</div>`;
  const ticks = mine ? (m.readers > 0 ? ' <span style="color:#0b5cad;font-weight:900">✓✓</span>' : ' ✓') : '';
  inner += `<div class="meta">${fmtTime(m.createdAt)}${ticks}</div>`;
  return `<div class="msg ${mine ? 'mine' : ''} ${m.deleted ? 'deleted' : ''}" id="msg-${m.id}" onclick="msgMenu(${m.id},${mine},'${esc((m.text || m.type)).replace(/'/g, '')}')">${inner}</div>`;
}
window.msgMenu = (id, mine, text) => {
  if (event.target.closest('a,video,audio,.poll-opt')) return;
  sheet(`<h2 class="sec" style="margin-top:0">Message</h2>
    <div class="menu-item" onclick="setReply(${id},'${esc(text).slice(0, 60)}')"><span class="ic">${I('reply')}</span>${t('reply')}</div>
    <div class="menu-item" onclick="navigator.clipboard&&navigator.clipboard.writeText('${esc(text)}');closeSheet();toast('Copied')"><span class="ic">${I('copy')}</span>${t('copy')}</div>
    ${mine ? `<div class="menu-item" onclick="deleteMsg(${id})"><span class="ic">${I('trash')}</span><span style="color:var(--red)">${t('deleteMessage')}</span></div>` : ''}`);
};
window.setReply = (id, text) => {
  replyTo = id; closeSheet();
  $('#reply-bar').innerHTML = `<div class="reply-bar">${I('reply',18)} <span style="flex:1" class="ellipsis">${esc(text)}</span><button class="icon-btn" onclick="cancelReply()" aria-label="Cancel reply">${I('x',18)}</button></div>`;
  $('#msg-input')?.focus();
};
window.cancelReply = () => { replyTo = null; $('#reply-bar').innerHTML = ''; };
window.deleteMsg = async (id) => {
  await post(`/api/messages/${id}/delete`); closeSheet();
  const el = $('#msg-' + id); if (el) el.outerHTML = `<div class="msg ${el.classList.contains('mine') ? 'mine' : ''} deleted" id="msg-${id}">This message was deleted</div>`;
};
window.votePoll = async (id, idx) => {
  try { const d = await post(`/api/messages/${id}/vote`, { optionIdx: idx }); const el = $('#msg-' + id); if (el) el.outerHTML = msgHtml(d.message); }
  catch (e) { toast(e.message); }
};
let typingSent = 0;
window.sendTyping = () => {
  if (Date.now() - typingSent < 2500 || !currentConv) return;
  typingSent = Date.now();
  post(`/api/conversations/${currentConv.id}/typing`).catch(() => {});
};
async function sendPayload(payload) {
  const d = await post(`/api/conversations/${currentConv.id}/messages`, { ...payload, replyTo });
  const box = $('#messages');
  if (box) { if (box.querySelector('.empty')) box.innerHTML = ''; box.insertAdjacentHTML('beforeend', msgHtml(d.message)); box.scrollTop = box.scrollHeight; }
  lastMsgId = Math.max(lastMsgId, d.message.id);
  cancelReply();
  return d;
}
window.sendText = async () => {
  const input = $('#msg-input'); const text = input.value.trim();
  if (!text) return;
  input.value = '';
  try { await sendPayload({ type: 'text', text }); } catch (e) { toast(e.message); input.value = text; }
};

// ---------- Attachments ----------
function showAttachSheet() {
  const items = [
    ['gallery', 'Gallery', "pickFile('image/*','image')"], ['camera', 'Camera', "pickFile('image/*','image',true)"],
    ['video', 'Video', "pickFile('video/*','video')"], ['music', 'Audio', "pickFile('audio/*','audio')"],
    ['file', 'Document', "pickFile('*/*','file')"], ['pin', 'Location', 'sendLocation()'],
    ['user', 'Contact', 'showContactForm()'], ['poll', 'Poll', 'showPollForm()'],
    ['gif', 'GIF', 'showGifPicker()'], ['sticker', 'Stickers', 'showStickers()'],
  ];
  sheet(`<div style="display:flex;align-items:center"><h2 class="sec" style="flex:1;margin:0">${t('sendMedia')}</h2>
    <button class="icon-btn" onclick="closeSheet()" aria-label="Close">${I('x')}</button></div>
    <div class="media-grid">${items.map(([ic, label, fn]) => `<div class="media-item" onclick="${fn}"><span class="ic">${I(ic,28)}</span>${label}</div>`).join('')}</div>
    <p class="small muted center" style="margin-top:14px">Max file size: 15MB</p>
    <input type="file" id="attach-file" hidden>`);
}
window.showAttachSheet = showAttachSheet;
window.pickFile = (accept, type, camera) => {
  const input = $('#attach-file');
  input.accept = accept;
  if (camera) input.setAttribute('capture', 'environment'); else input.removeAttribute('capture');
  input.onchange = async () => {
    const f = input.files[0]; if (!f) return;
    if (f.size > 15 * 1024 * 1024) return toast('This file is larger than 15 MB.');
    closeSheet(); toast('Uploading...');
    try {
      const data = await readFileB64(f);
      let t = type;
      if (f.type.startsWith('image/') && f.type !== 'image/gif') t = 'image';
      else if (f.type === 'image/gif') t = 'gif';
      else if (f.type.startsWith('video/')) t = 'video';
      else if (f.type.startsWith('audio/')) t = 'audio';
      await sendPayload({ type: t, text: '', file: data });
      toast('Sent');
    } catch (e) { toast(e.message); }
  };
  input.click();
};
window.sendLocation = () => {
  closeSheet();
  if (!navigator.geolocation) return toast('Location is not supported on this device.');
  toast('Getting your location...');
  navigator.geolocation.getCurrentPosition(
    async (pos) => { try { await sendPayload({ type: 'location', text: '', meta: { lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'My Location' } }); } catch (e) { toast(e.message); } },
    () => toast('Location permission was not granted.'));
};
window.showContactForm = () => sheet(`<h2 class="sec" style="margin-top:0">Send Contact</h2>
  <label class="lbl">Name</label><input id="ct-name" placeholder="Contact name">
  <label class="lbl">Phone number</label><input id="ct-phone" placeholder="+91 98765 43210" inputmode="tel">
  <div style="height:16px"></div><button class="btn" onclick="sendContact()">Send Contact</button>`);
window.sendContact = async () => {
  try { await sendPayload({ type: 'contact', text: '', meta: { name: $('#ct-name').value, phone: $('#ct-phone').value } }); closeSheet(); }
  catch (e) { toast(e.message); }
};
window.showPollForm = () => sheet(`<h2 class="sec" style="margin-top:0">Create Poll</h2>
  <label class="lbl">Question</label><input id="poll-q" placeholder="Shall we play a game today?">
  <label class="lbl">Option 1</label><input id="poll-1" placeholder="Yes">
  <label class="lbl">Option 2</label><input id="poll-2" placeholder="Tomorrow, for sure">
  <label class="lbl">Option 3 (optional)</label><input id="poll-3" placeholder="">
  <label class="lbl">Option 4 (optional)</label><input id="poll-4" placeholder="">
  <div style="height:16px"></div><button class="btn" onclick="sendPoll()">Send Poll</button>`);
window.sendPoll = async () => {
  const options = [1, 2, 3, 4].map((i) => $('#poll-' + i).value.trim()).filter(Boolean);
  try { await sendPayload({ type: 'poll', text: $('#poll-q').value.trim(), meta: { options } }); closeSheet(); }
  catch (e) { toast(e.message); }
};
// ---------- GIF picker (built-in animated pack + apna GIF upload) ----------
const GIF_PACK = [
  { file: 'crown', name: 'King Crown', cat: 'Reactions', tags: 'king crown royal' },
  { file: 'laugh', name: 'Hasna', cat: 'Reactions', tags: 'laugh funny hasi lol' },
  { file: 'cool', name: 'Cool', cat: 'Reactions', tags: 'cool attitude swag' },
  { file: 'thumbsup', name: 'Thumbs Up', cat: 'Reactions', tags: 'ok good yes done' },
  { file: 'clap', name: 'Taali', cat: 'Reactions', tags: 'clap applause wah' },
  { file: 'fire', name: 'Fire', cat: 'Reactions', tags: 'fire hot lit aag' },
  { file: 'heart', name: 'Dil', cat: 'Love', tags: 'love heart dil pyaar' },
  { file: 'diamond', name: 'Diamond', cat: 'Love', tags: 'diamond heera shine' },
  { file: 'star', name: 'Star', cat: 'Party', tags: 'star chamak' },
  { file: 'party', name: 'Party', cat: 'Party', tags: 'party celebration confetti' },
  { file: 'rocket', name: 'Rocket', cat: 'Gaming', tags: 'rocket launch fast' },
  { file: 'gamepad', name: 'Gaming', cat: 'Gaming', tags: 'game gaming controller khelo' },
];
let gifCat = 'All';
function showGifPicker() {
  sheet(`<div style="display:flex;align-items:center"><h2 class="sec" style="flex:1;margin:0">Send a GIF</h2>
    <button class="icon-btn" onclick="closeSheet()" aria-label="Close">${I('x')}</button></div>
    <input id="gif-search" placeholder="Search GIFs... (king, fire, heart)" style="margin-top:12px" oninput="renderGifs()">
    <div class="chips" style="margin-top:12px" id="gif-cats">
      ${['All', 'Reactions', 'Love', 'Party', 'Gaming'].map((c) => `<span class="chip ${gifCat === c ? 'active' : ''}" data-cat="${c}" onclick="pickGifCat('${c}')">${c}</span>`).join('')}
    </div>
    <div class="gif-grid" id="gif-grid"></div>
    <div style="height:16px"></div>
    <button class="btn ghost" onclick="pickFile('image/gif','gif')">Upload your own GIF</button>
    <input type="file" id="attach-file" hidden>`);
  renderGifs();
}
window.showGifPicker = showGifPicker;
window.pickGifCat = (c) => {
  gifCat = c;
  document.querySelectorAll('#gif-cats .chip').forEach((el) => el.classList.toggle('active', el.dataset.cat === c));
  renderGifs();
};
window.renderGifs = () => {
  const q = ($('#gif-search')?.value || '').toLowerCase().trim();
  const list = GIF_PACK.filter((g) => (gifCat === 'All' || g.cat === gifCat) &&
    (!q || (g.name + ' ' + g.tags + ' ' + g.cat).toLowerCase().includes(q)));
  const grid = $('#gif-grid'); if (!grid) return;
  grid.innerHTML = list.length
    ? list.map((g) => `<div class="gif-item" onclick="sendGif('${g.file}')"><img src="/assets/gifs/${g.file}.gif" alt="${esc(g.name)}" loading="lazy"><div>${esc(g.name)}</div></div>`).join('')
    : '<div class="empty" style="grid-column:1/-1">'+emptyIcon('gif')+'No GIFs found for that search.<br>You can upload your own GIF below.</div>';
};
window.sendGif = async (file) => {
  closeSheet(); toast('Sending GIF...');
  try {
    const res = await fetch('/assets/gifs/' + file + '.gif');
    const blob = await res.blob();
    const f = new File([blob], file + '.gif', { type: 'image/gif' });
    const data = await readFileB64(f);
    await sendPayload({ type: 'gif', text: '', file: data });
  } catch (e) { toast(e.message); }
};
window.showStickers = () => sheet(`<h2 class="sec" style="margin-top:0">Stickers</h2>
  <div class="emoji-grid" style="font-size:44px">${'👑 🔥 💎 🎮 ⛏️ 🚀 🏆 😂 😍 🤩 👍 🙏'.split(' ').map((e) => `<span onclick="sendSticker('${e}')">${e}</span>`).join('')}</div>`);
window.sendSticker = async (e) => { closeSheet(); try { await sendPayload({ type: 'sticker', text: e }); } catch (err) { toast(err.message); } };
window.showEmojiPicker = () => sheet(`<h2 class="sec" style="margin-top:0">Emoji</h2>
  <div class="emoji-grid">${EMOJIS.map((e) => `<span onclick="insertEmoji('${e}')">${e}</span>`).join('')}</div>`);
window.insertEmoji = (e) => { const i = $('#msg-input'); if (i) { i.value += e; i.focus(); } closeSheet(); };
// Voice note via MediaRecorder
let recorder = null, recChunks = [];
window.toggleVoice = async () => {
  const btn = $('#mic-btn');
  if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined')
    return toast('Voice recording is not supported in this browser. Please send an audio file.');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recorder = new MediaRecorder(stream); recChunks = [];
    recorder.ondataavailable = (e) => recChunks.push(e.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      if (btn) btn.innerHTML = I('voiceMessage');
      const blob = new Blob(recChunks, { type: recorder.mimeType || 'audio/webm' });
      const file = new File([blob], 'voice-note.webm', { type: blob.type });
      try { const data = await readFileB64(file); await sendPayload({ type: 'audio', text: '', file: data }); toast('Voice note sent'); }
      catch (e) { toast(e.message); }
    };
    recorder.start();
    if (btn) btn.innerHTML = I('stop');
    toast('Recording... Tap again to stop.');
  } catch (e) { toast('Microphone permission was not granted.'); }
};
async function groupInfo(id) {
  const d = await api(`/api/groups/${id}/members`);
  sheet(`<h2 class="sec" style="margin-top:0">${esc(currentConv.title)} — ${d.members.length} ${t('members')}</h2>
    ${d.members.map((u) => userRow(u, u.role === 'admin' ? '<span class="lime small">Admin</span>' : '')).join('')}
    <div style="height:14px"></div>
    <button class="btn danger" onclick="leaveGroup(${id})">Leave Group</button>`);
}
window.groupInfo = groupInfo;
window.leaveGroup = async (id) => { await post(`/api/groups/${id}/leave`); closeSheet(); toast('You left the group'); showHome(); };

// ---------- Notifications / Profile / Settings ----------
async function showNotifications() {
  stopPolling();
  const d = await api('/api/notifications');
  setScreen(`<div class="screen"><div class="topbar"><button class="icon-btn" onclick="showHome()" aria-label="Back">${I('back')}</button>
    <h1 class="title" style="flex:1">${t('notifications')}</h1></div>
    ${d.notifications.length ? d.notifications.map((n) => `<div class="card" style="margin-bottom:10px;${n.isRead ? 'opacity:.65' : 'border-color:rgba(165,255,0,.45)'}">
      <b>${esc(n.title)}</b><div class="muted small" style="margin-top:3px">${esc(n.body)}</div>
      <div class="muted small" style="margin-top:5px">${fmtTime(n.createdAt)}</div></div>`).join('')
      : '<div class="empty">'+emptyIcon('notifications')+'No notifications yet.</div>'}
  </div>`, 'home');
  post('/api/notifications/read').catch(() => {});
}
window.showNotifications = showNotifications;
async function showProfile() {
  stopPolling();
  const [stats, f] = await Promise.all([api('/api/stats'), api('/api/friends')]);
  setScreen(`<div class="screen">
    <div class="topbar"><h1 class="title" style="flex:1">${t('profile')}</h1>
      <button class="icon-btn" onclick="showNotifications()" aria-label="${esc(t('notifications'))}">${I('notifications')}${stats.unreadNotifs ? `<span class="badge">${stats.unreadNotifs}</span>` : ''}</button>
      <button class="icon-btn" onclick="showSettings()" aria-label="${esc(t('settings'))}">${I('settings')}</button></div>
    <div class="center" style="margin:10px 0 18px">
      <div style="display:flex;justify-content:center">${avatarHtml(me, 'lg')}</div>
      <h2 style="margin-top:12px">${esc(me.displayName || me.username)} ${verifiedBadge(me,20)}</h2>
      <p class="muted">@${esc(me.username)}${me.bio ? ' • ' + esc(me.bio) : ''}</p>
      ${me.isAdmin ? `<p style="margin-top:8px"><span class="vip-chip">${I('vip',16)} ${esc(t('vip'))}</span></p>` : ''}
      <div class="presence-picker" role="group" aria-label="${esc(t('presence'))}">${PRESENCE.map((v) => `<button class="chip presence-chip ${presenceOf(me) === v ? 'active' : ''}" onclick="setPresence('${v}')" aria-pressed="${presenceOf(me) === v}"><span class="presence-txt presence-${v}">${I(v,16)}</span> ${esc(presenceLabel(v))}</button>`).join('')}</div>
      <p style="margin-top:8px"><b>${stats.friends}</b> <span class="muted">${t('friends').toLowerCase()}</span> &nbsp;•&nbsp; <b>${stats.groups}</b> <span class="muted">${t('groups').toLowerCase()}</span> &nbsp;•&nbsp; <b>${stats.chats}</b> <span class="muted">${t('chats').toLowerCase()}</span></p>
      <div style="height:14px"></div>
      <button class="btn" style="max-width:280px;margin:0 auto" onclick="showProfileSetup(true)">${I('edit',17)} ${t('editProfile')}</button>
    </div>
    <div class="tabs">
      <button class="tab active" onclick="showChats()">${t('chats')}</button>
      <button class="tab" onclick="showFriends('requests')">${t('requests')} (${stats.pendingRequests})</button>
      <button class="tab" onclick="showGroups('mine')">${t('myGroups')}</button>
    </div>
    <h2 class="sec">${t('friends')}</h2>
    ${f.friends.length ? f.friends.map((u) => userRow(u, `<button class="btn sm" onclick="startDirect(${u.id})">Chat</button>`)).join('')
      : '<div class="empty">'+emptyIcon('groups')+'No friends yet.</div>'}
  </div>`, 'profile');
}
window.showProfile = showProfile;
async function showSettings() {
  stopPolling();
  const stats = await api('/api/stats');
  setScreen(`<div class="screen">
    <div class="topbar"><button class="icon-btn" onclick="showProfile()" aria-label="Back">${I('back')}</button><h1 class="title">${t('settings')}</h1></div>
    <div class="row" onclick="showProfileSetup(true)">${avatarHtml(me)}
      <div class="grow"><b>${esc(me.displayName || me.username)}</b>
      <div class="muted small">@${esc(me.username)}${me.email ? ' • ' + esc(me.email) : ''}</div></div><span class="chev muted">${I('chev',18)}</span></div>
    <div style="height:10px"></div>
    <div class="menu-item"><span class="ic">${I('notifications')}</span>${t('notifications')}
      <span class="switch ${me.notifEnabled ? 'on' : ''}" role="switch" aria-checked="${!!me.notifEnabled}" aria-label="${esc(t('notifications'))}" onclick="toggleSetting('notif',this)"></span></div>
    <div class="menu-item" onclick="presenceSheet()"><span class="ic">${I(presenceOf(me))}</span>${t('presence')}
      <span class="muted small" style="margin-left:auto">${esc(presenceLabel(presenceOf(me)))}</span><span class="chev">${I('chev',18)}</span></div>
    <div class="menu-item" onclick="privacySheet()"><span class="ic">${I('privacy')}</span>${t('privacy')}
      <span class="muted small" style="margin-left:auto">${me.privacyMsg === 'everyone' ? 'Everyone can message you' : 'Only friends can message you'}</span><span class="chev">${I('chev',18)}</span></div>
    <div class="menu-item" onclick="avatarPrivacySheet()"><span class="ic">${I('gallery')}</span>${t('profilePhotoPrivacy')}
      <span class="muted small" style="margin-left:auto">${esc(t({ everyone: 'everyone', friends: 'friendsOnly', nobody: 'nobody' }[me.avatarPrivacy] || 'everyone'))}</span><span class="chev">${I('chev',18)}</span></div>
    <div class="menu-item"><span class="ic">${I(me.theme === 'light' ? 'sun' : 'moon')}</span>${t('appearance')} — ${me.theme === 'light' ? t('lightMode') : t('darkMode')}
      <span class="switch ${me.theme !== 'light' ? 'on' : ''}" role="switch" aria-checked="${me.theme !== 'light'}" aria-label="${esc(t('darkMode'))}" title="Dark mode on/off" onclick="toggleTheme(this)"></span></div>
        <div class="menu-item" onclick="languageSheet()"><span class="ic">${I('globe')}</span>${t('language')}
      <span class="muted small" style="margin-left:auto">${esc(kcLangName(kcLang))}</span><span class="chev">${I('chev',18)}</span></div>
    <div class="menu-item" onclick="changePasswordSheet()"><span class="ic">${I('security')}</span>${t('changePassword')}<span class="chev">${I('chev',18)}</span></div>
    ${me.isAdmin ? '<div class="menu-item" onclick="location.href=\'/admin.html\'"><span class="ic">'+I('crown')+'</span>Owner Panel<span class="muted small" style="margin-left:auto">Users, statistics and permissions</span><span class="chev">'+I('chev',18)+'</span></div>' : ''}
    <div class="menu-item" onclick="helpSheet()"><span class="ic">${I('help')}</span>${t('help')}<span class="chev">${I('chev',18)}</span></div>
    <div class="menu-item" onclick="aboutSheet()"><span class="ic">${I('info')}</span>${t('about')}<span class="chev">${I('chev',18)}</span></div>
    <div style="height:22px"></div>
    <button class="btn danger" onclick="doLogout()">${I('logout',18)} ${t('logOut')}</button>
    <div style="height:12px"></div>
    <button class="btn ghost" style="color:var(--red)" onclick="deleteAccount()">${t('deleteAccount')}</button>
  </div>`, 'profile');
}
window.showSettings = showSettings;
window.toggleSetting = async (key, el) => {
  el.classList.toggle('on');
  const on = el.classList.contains('on');
  const d = await post('/api/settings', { notifEnabled: on });
  me = d.user; toast(on ? 'Notifications on' : 'Notifications off');
};
window.toggleTheme = async (el) => {
  const theme = el.classList.contains('on') ? 'light' : 'dark';
  applyTheme(theme); // turant poori app badal jayegi
  try {
    const d = await post('/api/settings', { theme });
    me = d.user;
    toast(theme === 'light' ? t('lightMode') : t('darkMode'));
    showSettings();
  } catch (e) { toast(e.message); }
};

window.languageSheet = () => {
  sheet(`<h2 class="sec" style="margin-top:0">${t('language')}</h2>
    <input id="lang-search" placeholder="Search language..." oninput="renderLanguages(this.value)">
    <div id="lang-list" style="max-height:52vh;overflow:auto;margin-top:10px"></div>`);
  renderLanguages('');
};
window.renderLanguages = (q) => {
  const query = String(q || '').toLowerCase().trim();
  const list = KC_LANGS.filter((l) => !query || l.name.toLowerCase().includes(query) || l.native.toLowerCase().includes(query) || l.code === query);
  const el = $('#lang-list'); if (!el) return;
  el.innerHTML = list.length ? list.map((l) => `<div class="menu-item" onclick="setLanguage('${l.code}')"><span class="ic">${I('globe')}</span><span>${esc(l.native)}<br><span class="muted small">${esc(l.name)}</span></span>${kcLang === l.code ? '<span class="lime" style="margin-left:auto">'+I('check',18)+'</span>' : ''}</div>`).join('')
    : '<div class="empty">'+emptyIcon('search')+'No language found.</div>';
};
window.setLanguage = async (code) => {
  applyLanguage(code);
  try { const d = await post('/api/settings', { language: code }); me = d.user; } catch (_) {}
  closeSheet(); toast(kcLangName(code)); showSettings();
};
window.privacySheet = () => sheet(`<h2 class="sec" style="margin-top:0">Privacy — who can message you?</h2>
  <div class="menu-item" onclick="setPrivacy('friends')"><span class="ic">${I('friends')}</span>Friends only ${me.privacyMsg === 'friends' ? '<span class="lime" style="margin-left:auto">'+I('check',18)+'</span>' : ''}</div>
  <div class="menu-item" onclick="setPrivacy('everyone')"><span class="ic">${I('globe')}</span>Everyone ${me.privacyMsg === 'everyone' ? '<span class="lime" style="margin-left:auto">'+I('check',18)+'</span>' : ''}</div>`);
window.setPrivacy = async (v) => { try { const d = await post('/api/settings', { privacyMsg: v }); me = d.user; closeSheet(); toast(t('privacySaved'), 'success'); showSettings(); } catch (e) { toast(e.message, 'error'); } };
window.avatarPrivacySheet = () => sheet(`<h2 class="sec" style="margin-top:0">${I('privacy',20,true)} ${t('profilePhotoPrivacy')}</h2>
  <p class="muted small" style="line-height:1.6;margin-bottom:8px">${t('whoCanSeePhoto')}</p>
  ${[['everyone','globe','everyone'],['friends','friends','friendsOnly'],['nobody','privacy','nobody']].map(([v,ic,key]) => `<div class="menu-item" onclick="setAvatarPrivacy('${v}')" aria-label="${esc(t(key))}"><span class="ic">${I(ic)}</span>${t(key)} ${(me.avatarPrivacy || 'everyone') === v ? '<span class="lime" style="margin-left:auto">'+I('check',18)+'</span>' : ''}</div>`).join('')}`);
window.setAvatarPrivacy = async (v) => {
  try { const d = await post('/api/settings', { avatarPrivacy: v }); if (d.user) me = d.user; else me.avatarPrivacy = v;
    closeSheet(); toast(t('privacySaved'), 'success'); showSettings(); }
  catch (e) { toast(e.message, 'error'); }
};
window.presenceSheet = () => sheet(`<h2 class="sec" style="margin-top:0">${t('presence')}</h2>
  ${PRESENCE.map((v) => `<div class="menu-item" onclick="setPresence('${v}');closeSheet()" aria-label="${esc(presenceLabel(v))}"><span class="ic presence-txt presence-${v}">${I(v)}</span>${esc(presenceLabel(v))} ${presenceOf(me) === v ? '<span class="lime" style="margin-left:auto">'+I('check',18)+'</span>' : ''}</div>`).join('')}`);
window.setPresence = async (v) => {
  if (!PRESENCE.includes(v)) return;
  const prev = me.presence; me.presence = v;
  try { const d = await post('/api/settings', { presence: v }); if (d.user) me = d.user; else me.presence = v;
    toast(t('presenceSaved'), 'success');
    if ($('#app .presence-picker')) showProfile(); else if (document.body.innerHTML.includes(t('settings'))) showSettings();
  } catch (e) { me.presence = prev; toast(e.message, 'error'); }
};
window.helpSheet = () => sheet(`<h2 class="sec" style="margin-top:0">${t('help')}</h2>
  <p class="muted" style="line-height:1.7">• To add a friend, search for their exact username.<br>
  • In a chat, tap the attachment button to send photos, videos, files, polls and your location.<br>
  • Tap a message to reply to it or delete it.<br>
  • Change your language and appearance anytime in Settings.</p>`);
window.aboutSheet = () => sheet(`<div class="center">${crownImg('width:90px;height:90px;border-radius:24px;object-fit:cover')}
  <h2 class="sec">KING Chat v1.3.0</h2><p class="muted">Connect • Chat • Share<br>A premium chat app for you and your friends.</p></div>`);
window.doLogout = async () => { stopIncomingCallPolling(); cleanupCall(); await post('/api/auth/logout'); try { if (window.KingChat && KingChat.clearSession) KingChat.clearSession(); } catch (_) {} me = null; stopPolling(); showAuth(); toast('You have been logged out'); };
window.deleteAccount = () => sheet(`<h2 class="sec" style="margin-top:0;color:var(--red)">Delete Account?</h2>
  <p class="muted">This cannot be undone. Are you sure you want to delete your account?</p>
  <div style="height:16px"></div><button class="btn danger" onclick="confirmDelete()">Yes, delete my account</button>
  <div style="height:10px"></div><button class="btn ghost" onclick="closeSheet()">${t('cancel')}</button>`);
window.confirmDelete = async () => { stopIncomingCallPolling(); cleanupCall(); await post('/api/account/delete'); closeSheet(); me = null; showAuth(); toast('Your account has been deleted.'); };


// ---------- Forgot / reset / change password ----------
function showForgot() {
  stopPolling();
  setScreen(`<div class="screen no-nav">
    <div class="topbar"><button class="icon-btn" onclick="showAuth()" aria-label="Back">${I('back')}</button><h1 class="title">${t('forgotPassword')}</h1></div>
    <p class="muted" style="line-height:1.65">Enter the Gmail address linked to your account. We will email you a 6-digit verification code.</p>
    <label class="lbl">Gmail</label>
    <input id="fp-email" type="email" placeholder="you@gmail.com" autocomplete="email">
    <div style="height:20px"></div>
    <button class="btn" id="fp-send" onclick="sendResetCode()">${t('sendCode')}</button>
    <div id="fp-step2" hidden>
      <p class="muted small" style="margin-top:18px;line-height:1.6">If an account exists for this email, a code has been sent. Check your inbox (and spam folder). The code expires in 10 minutes.</p>
      <label class="lbl">${t('verificationCode')}</label>
      <input id="fp-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456" style="letter-spacing:6px;font-size:20px;text-align:center">
      <label class="lbl">${t('newPassword')}</label>
      <input id="fp-new" type="password" placeholder="${t('newPassword')} (min. 6 characters)" autocomplete="new-password">
      <label class="lbl">${t('confirmPassword')}</label>
      <input id="fp-confirm" type="password" placeholder="${t('confirmPassword')}" autocomplete="new-password">
      <div style="height:20px"></div>
      <button class="btn" onclick="doResetPassword()">${t('resetPassword')}</button>
      <p class="center muted small" style="margin-top:16px">Did not receive the code? <a href="#" onclick="sendResetCode();return false">Resend code</a></p>
    </div>
  </div>`);
}
window.showForgot = showForgot;
window.sendResetCode = async () => {
  const email = $('#fp-email').value.trim();
  if (!email) return toast('Please enter your Gmail address.');
  const btn = $('#fp-send'); if (btn) btn.disabled = true;
  try {
    await post('/api/auth/forgot-password', { email });
    $('#fp-step2').hidden = false;
    toast('Verification code sent. Check your Gmail.');
  } catch (e) { toast(e.message); }
  if (btn) btn.disabled = false;
};
window.doResetPassword = async () => {
  const email = $('#fp-email').value.trim(), code = $('#fp-code').value.trim();
  const nw = $('#fp-new').value, cf = $('#fp-confirm').value;
  if (!/^[0-9]{6}$/.test(code)) return toast('Please enter the 6-digit code from your Gmail.');
  if (nw.length < 6) return toast('Password must be at least 6 characters.');
  if (nw !== cf) return toast('Passwords do not match.');
  try {
    await post('/api/auth/reset-password', { email, code, newPassword: nw });
    toast('Password reset successful. Please sign in.');
    showAuth();
  } catch (e) { toast(e.message); }
};
window.changePasswordSheet = () => sheet(`<h2 class="sec" style="margin-top:0">${t('changePassword')}</h2>
  ${me.isGoogle ? '<p class="muted small" style="line-height:1.6">You sign in with Google. You can also set a password for username sign-in.</p>' : ''}
  <label class="lbl">${t('currentPassword')}</label>
  <input id="cp-current" type="password" placeholder="${t('currentPassword')}" autocomplete="current-password">
  <label class="lbl">${t('newPassword')}</label>
  <input id="cp-new" type="password" placeholder="${t('newPassword')} (min. 6 characters)" autocomplete="new-password">
  <label class="lbl">${t('confirmPassword')}</label>
  <input id="cp-confirm" type="password" placeholder="${t('confirmPassword')}" autocomplete="new-password">
  <div style="height:18px"></div>
  <button class="btn" onclick="doChangePassword()">${t('changePassword')}</button>`);
window.doChangePassword = async () => {
  const nw = $('#cp-new').value, cf = $('#cp-confirm').value;
  if (nw.length < 6) return toast('Password must be at least 6 characters.');
  if (nw !== cf) return toast('Passwords do not match.');
  try {
    await post('/api/auth/change-password', { currentPassword: $('#cp-current').value, newPassword: nw });
    closeSheet(); toast('Your password has been changed.');
  } catch (e) { toast(e.message); }
};

// ---------- Voice & video calls (real WebRTC mesh) ----------
// V3.0: calling is UPCOMING. Engine below stays ready but the UI gate keeps
// every entry point closed: no call starts, no incoming-call screen opens.
const CALLING_ENABLED = false;
window.showCallingUpcoming = (type) => {
  const other = currentConv && currentConv.type === 'direct' ? currentConv.other : null;
  const name = other ? (other.displayName || other.username) : 'KING Chat';
  const av = other ? avatarHtml(other, 'xl') : crownImg('width:118px;height:118px;border-radius:50%;object-fit:cover;border:3px solid rgba(0,229,255,.55);box-shadow:0 0 44px rgba(0,229,255,.35)');
  const act = (ic, label, cls) => `<div class="call-action"><span class="call-round ${cls || ''}" aria-hidden="true">${I(ic, 24)}</span>${label}</div>`;
  sheet(`<div class="center upcoming-call">
    <div class="call-preview" aria-label="${esc(t('callingComingSoon'))}">
      ${type === 'video' ? `<div class="call-preview-video">${I('videoCall', 26)}</div>` : ''}
      <div class="call-kicker">${I(type === 'video' ? 'videoCall' : 'voiceCall', 16)} ${esc(t(type === 'video' ? 'videoCall' : 'voiceCall'))}</div>
      <div class="call-avatar-pulse">${av}</div>
      <div class="call-name">${esc(name)}</div>
      ${other ? `<div class="call-sub">@${esc(other.username)}</div>` : ''}
      <div class="call-status">${esc(t('upcoming'))}</div>
      <div class="call-preview-actions">
        ${act('mute', 'Mute')}${act('speaker', 'Speaker')}${act(type === 'video' ? 'videoCall' : 'voiceCall', t(type === 'video' ? 'videoCall' : 'voiceCall'), 'accept')}${act('endCall', 'End', 'decline')}
      </div>
    </div>
    <h2 class="sec" style="margin:0 0 6px">${esc(t('callingComingSoon'))}</h2>
    <p class="muted" style="line-height:1.65">${esc(t('callingComingSoonSub'))}</p>
    <p style="margin:16px 0"><span class="upcoming-pill">${I(type === 'video' ? 'videoCall' : 'voiceCall', 16)} ${esc(t(type === 'video' ? 'videoCall' : 'voiceCall'))} • ${esc(t('upcoming'))}</span></p>
    <button class="btn" onclick="closeSheet()">${esc(t('gotIt'))}</button>
  </div>`);
};
const RTC_CONFIG = { iceServers: [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
] };
const CALL_ACCEPTED = ['accepted', 'connected', 'joined', 'active'];
const CALL_ENDED = ['ended', 'declined', 'missed', 'cancelled', 'canceled', 'busy', 'failed', 'no_answer'];
let callState = null;        // active/outgoing call session
let incomingCall = null;     // ringing incoming call being shown
let incomingTimer = null, incomingSince = 0;
let ringCtx = null, ringTimer = null, vibrateTimer = null;

function callRoot() {
  let el = $('#call-root');
  if (!el) { el = document.createElement('div'); el.id = 'call-root'; document.body.appendChild(el); }
  return el;
}
function removeCallRoot() { const el = $('#call-root'); if (el) el.remove(); }
function initialsOf(u) {
  const name = String((u && (u.displayName || u.username)) || '?').trim();
  return name.split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
}
function callAvatarHtml(u, cls = '') {
  if (u && u.avatarUrl) return `<span class="call-avatar-wrap ${cls}"><img class="call-avatar ${cls}" src="${esc(u.avatarUrl)}" alt="">${u.online ? '<span class="presence-dot"></span>' : ''}</span>`;
  const color = esc((u && u.avatarColor) || '#168BFF');
  return `<span class="call-avatar-wrap ${cls}"><span class="call-avatar ${cls}" style="background:linear-gradient(135deg,${color},#0a0f1e)">${esc(initialsOf(u))}</span>${u && u.online ? '<span class="presence-dot"></span>' : ''}</span>`;
}
const participantsOf = (call) => (call && call.participants) || [];
const peerParticipants = () => participantsOf(callState && callState.call).filter((p) => p.user && p.user.id !== me.id);
const primaryPeer = () => {
  const ps = peerParticipants();
  if (!callState.isCaller && callState.call.caller) return callState.call.caller;
  return (ps[0] && ps[0].user) || callState.call.caller || null;
};
const isAcceptedState = (s) => CALL_ACCEPTED.includes(String(s || '').toLowerCase());
const isEndedState = (s) => CALL_ENDED.includes(String(s || '').toLowerCase());
function fmtDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? h + ':' : ''}${mm}:${String(sec).padStart(2, '0')}`;
}

// Ringtone: WebAudio beep loop (no external file) + vibration
function startRingtone() {
  stopRingtone();
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      ringCtx = new AC();
      if (ringCtx.resume) ringCtx.resume().catch(() => {});
      const beep = () => {
        if (!ringCtx) return;
        [880, 660].forEach((freq, i) => {
          const osc = ringCtx.createOscillator(), gain = ringCtx.createGain();
          const t0 = ringCtx.currentTime + i * 0.28;
          osc.type = 'sine'; osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.exponentialRampToValueAtTime(0.16, t0 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
          osc.connect(gain); gain.connect(ringCtx.destination);
          osc.start(t0); osc.stop(t0 + 0.26);
        });
      };
      beep(); ringTimer = setInterval(beep, 1600);
    }
  } catch (_) { /* audio not available; vibration/visual still work */ }
  if (navigator.vibrate) {
    const buzz = () => { try { navigator.vibrate([400, 200, 400]); } catch (_) {} };
    buzz(); vibrateTimer = setInterval(buzz, 2000);
  }
}
function stopRingtone() {
  if (ringTimer) { clearInterval(ringTimer); ringTimer = null; }
  if (vibrateTimer) { clearInterval(vibrateTimer); vibrateTimer = null; }
  if (navigator.vibrate) { try { navigator.vibrate(0); } catch (_) {} }
  if (ringCtx) { try { ringCtx.close(); } catch (_) {} ringCtx = null; }
}

// Incoming-call polling (every 2s while logged in)
function startIncomingCallPolling() {
  if (!CALLING_ENABLED) return; // upcoming: never poll / never open a call screen
  if (incomingTimer || !me) return;
  checkIncomingCalls();
  incomingTimer = setInterval(checkIncomingCalls, 2000);
}
function stopIncomingCallPolling() {
  if (incomingTimer) { clearInterval(incomingTimer); incomingTimer = null; }
  stopRingtone(); incomingCall = null;
}
async function checkIncomingCalls() {
  if (!CALLING_ENABLED || !me || callState) return; // already in a call: do not interrupt
  let d;
  try { d = await api('/api/calls/incoming'); } catch (_) { return; }
  const calls = (d.calls || []).filter((c) => c && !isEndedState(c.state));
  if (calls.length) {
    if (!incomingCall || incomingCall.id !== calls[0].id) showIncomingCall(calls[0]);
    else {
      const prevAv = incomingCall.caller && incomingCall.caller.avatarUrl;
      incomingCall = calls[0];
      if ((calls[0].caller && calls[0].caller.avatarUrl) !== prevAv) { const since = incomingSince; showIncomingCall(calls[0]); incomingSince = since; }
    }
    if (Date.now() - incomingSince > 60000) closeIncomingCall(); // caller gave up / timed out
  } else if (incomingCall) {
    closeIncomingCall();
    toast('Missed call');
  }
}
function closeIncomingCall() { incomingCall = null; stopRingtone(); removeCallRoot(); }
function showIncomingCall(call) {
  if (!CALLING_ENABLED) return;
  incomingCall = call; incomingSince = Date.now();
  const caller = call.caller || (participantsOf(call).find((p) => p.user && p.user.id === call.callerId) || {}).user || {};
  const isGroup = participantsOf(call).length > 2;
  const typeLabel = call.type === 'video' ? 'video call' : 'voice call';
  callRoot().innerHTML = `<div class="call-screen incoming">
    <div class="call-top">
      <div class="call-kicker">${I(call.type === 'video' ? 'videoCall' : 'phoneIncoming', 18, true)} ${isGroup ? 'Group ' + typeLabel : 'Incoming ' + typeLabel}</div>
      <div class="call-avatar-pulse">${callAvatarHtml(caller, 'xl')}</div>
      <h2 class="call-name">${esc(caller.displayName || caller.username || 'KING Chat user')}</h2>
      <p class="call-sub">${caller.username ? '@' + esc(caller.username) + ' • KING ID' : 'KING Chat'}${isGroup ? ` • ${participantsOf(call).length} participants` : ''}</p>
      <p class="call-sub">${presenceOf(caller) !== 'offline' ? `<span class="presence-txt presence-${presenceOf(caller)}">${I(presenceOf(caller),14)} ${esc(presenceLabel(presenceOf(caller)))}</span>` : ''} ${isVerified(caller) ? `<span class="verified-ic">${I('verified',16,true)}</span> ${esc(t('verified'))}` : ''}</p>
      <p class="call-status">${isGroup ? esc(caller.displayName || caller.username || 'Someone') + ' is inviting you to a group ' + typeLabel : 'Incoming ' + typeLabel + '…'}</p>
    </div>
    <div class="call-actions">
      <div class="call-action"><button class="call-round decline" onclick="declineIncomingCall()" aria-label="Decline call"><span class="end-ic">${I('decline', 30)}</span></button><span>Decline</span></div>
      <div class="call-action"><button class="call-round accept" onclick="acceptIncomingCall()" aria-label="Accept call">${I(call.type === 'video' ? 'videoCall' : 'accept', 30)}</button><span>Accept</span></div>
    </div>
  </div>`;
  startRingtone();
}
window.declineIncomingCall = async () => {
  if (!incomingCall) return;
  const id = incomingCall.id;
  closeIncomingCall();
  try { await post(`/api/calls/${id}/decline`); } catch (e) { toast(e.message); }
};
window.acceptIncomingCall = async () => {
  if (!incomingCall) return;
  const ringing = incomingCall;
  stopRingtone(); incomingCall = null;
  let call;
  try { call = (await post(`/api/calls/${ringing.id}/accept`)).call; }
  catch (e) { removeCallRoot(); toast(e.message || 'This call is no longer available.'); return; }
  beginCallSession(call, { isCaller: false, title: null });
  await acquireLocalMedia(call.id);
};

// Local media (camera denial on video falls back to voice, with explanation)
async function acquireLocalMedia(callId) {
  if (!callState || callState.call.id !== callId) return;
  const wantVideo = callState.call.type === 'video';
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Calling needs a secure connection (HTTPS) with microphone access.');
    }
    let stream, videoFallback = false, videoErr = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia(wantVideo
        ? { audio: true, video: { facingMode: callState.facingMode } }
        : { audio: true });
    } catch (err) {
      if (!wantVideo) throw err;
      videoErr = err;
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      videoFallback = true;
    }
    if (!callState || callState.call.id !== callId) { stream.getTracks().forEach((t) => t.stop()); return; }
    callState.localStream = stream;
    callState.cameraOff = videoFallback || !stream.getVideoTracks().length;
    if (videoFallback) toast(videoErr && videoErr.name === 'NotAllowedError'
      ? 'Camera permission was denied, so this video call is continuing with voice only.'
      : 'No camera is available, so this video call is continuing with voice only.');
    // Attach tracks to any peer connections created while permission was pending
    callState.peers.forEach((peer) => addLocalTracks(peer));
    handleCallUpdate(callState.call);
    renderCall(true);
  } catch (err) {
    if (!callState || callState.call.id !== callId) return;
    const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
    toast(denied ? 'Microphone permission was denied, so the call cannot continue.' : (err.message || 'Microphone is not available on this device.'));
    finishCall(callState.isGroup && callState.connectedAtLocal ? 'leave' : 'end');
  }
}
function addLocalTracks(peer) {
  if (!callState.localStream) return;
  const senders = peer.pc.getSenders();
  callState.localStream.getTracks().forEach((track) => {
    if (!senders.some((s) => s.track === track)) {
      try { peer.pc.addTrack(track, callState.localStream); } catch (_) {}
    }
  });
}

// Start a call from the open chat (DM = userId, group = convId)
window.startCall = async (type) => {
  if (!CALLING_ENABLED) { showCallingUpcoming(type); return; }
  if (!me || !currentConv) return;
  if (callState) return toast('You are already in a call.');
  if (incomingCall) return toast('Please answer or decline the incoming call first.');
  const isGroup = currentConv.type === 'group';
  const payload = isGroup || !currentConv.other ? { type, convId: currentConv.id } : { type, userId: currentConv.other.id };
  let call;
  try { call = (await post('/api/calls', payload)).call; }
  catch (e) { return toast(e.message || 'The call could not be started.'); } // blocked / busy / not friends
  beginCallSession(call, { isCaller: true, title: currentConv.title, isGroup });
  await acquireLocalMedia(call.id);
};

function beginCallSession(call, opts) {
  const isGroup = opts.isGroup != null ? opts.isGroup : participantsOf(call).length > 2;
  try { if (window.KingAndroid && KingAndroid.setKeepScreenOn) KingAndroid.setKeepScreenOn(true); } catch (_) {}
  callState = {
    call, isCaller: !!opts.isCaller, isGroup, title: opts.title || null,
    localStream: null, peers: new Map(), lastSignalId: 0,
    knownAccepted: new Set(participantsOf(call).filter((p) => p.user && p.user.id !== me.id && isAcceptedState(p.state)).map((p) => p.user.id)),
    fallbackTried: new Map(), muted: false, cameraOff: call.type !== 'video',
    speakerOn: call.type === 'video', facingMode: 'user',
    connectedAtLocal: null, startedAtLocal: Date.now(),
    pollTimer: null, tickTimer: null, pollInFlight: false, pollFailures: 0, lastSignature: '',
  };
  renderCall(true);
  callState.levelTimer = setInterval(updateSpeaking, 180);
  callState.pollTimer = setInterval(pollCallTick, 700);
  callState.tickTimer = setInterval(updateCallClock, 500);
  pollCallTick();
}
async function pollCallTick() {
  if (!callState || callState.pollInFlight) return;
  const session = callState, id = session.call.id;
  session.pollInFlight = true;
  try {
    const jobs = [api(`/api/calls/${id}`)];
    if (session.localStream) jobs.push(api(`/api/calls/${id}/signals?after=${session.lastSignalId}`));
    const [callRes, sigRes] = await Promise.all(jobs);
    if (callState !== session) return;
    session.pollFailures = 0;
    if (sigRes && sigRes.signals) {
      for (const sig of sigRes.signals) {
        session.lastSignalId = Math.max(session.lastSignalId, sig.id || 0);
        if (sig.fromId !== me.id) await handleSignal(sig);
        if (callState !== session) return;
      }
    }
    if (callRes.call) handleCallUpdate(callRes.call);
  } catch (_) {
    if (callState === session && ++session.pollFailures >= 8) {
      cleanupCall();
      toast('Call connection was lost.');
    }
  } finally { session.pollInFlight = false; }
}
function handleCallUpdate(call) {
  if (!callState) return;
  callState.call = call;
  if (isEndedState(call.state)) {
    const reason = { declined: 'Call declined', busy: 'The user is busy on another call', missed: 'No answer', no_answer: 'No answer', cancelled: 'Call cancelled', canceled: 'Call cancelled', failed: 'Call failed' }[String(call.state).toLowerCase()];
    cleanupCall();
    toast(reason || 'Call ended');
    return;
  }
  const peers = peerParticipants();
  // DM peer declined/left before the call record itself ends
  if (!callState.isGroup && peers.length && ['declined', 'left', 'busy', 'missed'].includes(String(peers[0].state || '').toLowerCase())) {
    const st = String(peers[0].state).toLowerCase();
    const wasConnected = !!callState.connectedAtLocal;
    cleanupCall();
    toast(!wasConnected && st === 'declined' ? 'Call declined' : st === 'busy' ? 'The user is busy on another call' : 'Call ended');
    return;
  }
  peers.forEach((p) => {
    const st = String(p.state || '').toLowerCase();
    if (['left', 'declined', 'ended'].includes(st)) {
      const peer = callState.peers.get(p.user.id);
      if (peer) { try { peer.pc.close(); } catch (_) {} callState.peers.delete(p.user.id); }
      callState.knownAccepted.delete(p.user.id);
      return;
    }
    if (!isAcceptedState(st) || !callState.localStream) return;
    if (!callState.knownAccepted.has(p.user.id)) {
      // Participant accepted after me (caller sees callee accept): I create the offer.
      callState.knownAccepted.add(p.user.id);
      createOfferTo(ensurePeer(p.user));
    } else if (!callState.peers.has(p.user.id) && me.id < p.user.id
        && Date.now() - callState.startedAtLocal > 5000
        && Date.now() - (callState.fallbackTried.get(p.user.id) || 0) > 10000) {
      // Both sides saw each other as already-accepted (simultaneous group join):
      // the lower user id offers, deterministically, so the mesh still connects.
      callState.fallbackTried.set(p.user.id, Date.now());
      createOfferTo(ensurePeer(p.user));
    }
  });
  // Outgoing ringing timeout
  if (callState.isCaller && !callState.connectedAtLocal
      && !peers.some((p) => isAcceptedState(p.state))
      && Date.now() - callState.startedAtLocal > 60000) {
    toast('No answer');
    finishCall('end');
    return;
  }
  renderCall();
}

// ---- Peer connections (one per remote participant: full mesh) ----
function ensurePeer(user) {
  const existing = callState.peers.get(user.id);
  if (existing) { existing.user = user; return existing; }
  const pc = new RTCPeerConnection(RTC_CONFIG);
  const peer = { user, pc, remoteStream: null, pendingIce: [], makingOffer: false, polite: me.id > user.id, disconnectTimer: null };
  callState.peers.set(user.id, peer);
  addLocalTracks(peer);
  pc.onicecandidate = (e) => {
    if (e.candidate && callState) sendSignal(user.id, 'ice', e.candidate.toJSON ? e.candidate.toJSON() : e.candidate);
  };
  pc.ontrack = (e) => {
    if (e.streams && e.streams[0]) peer.remoteStream = e.streams[0];
    else {
      if (!peer.remoteStream) peer.remoteStream = new MediaStream();
      if (!peer.remoteStream.getTracks().includes(e.track)) peer.remoteStream.addTrack(e.track);
    }
    e.track.onmute = e.track.onunmute = e.track.onended = () => renderCall();
    renderCall(true);
  };
  const onConnState = () => {
    if (!callState || !callState.peers.has(user.id)) return;
    const st = pc.connectionState;
    if (st === 'connected') {
      if (peer.disconnectTimer) { clearTimeout(peer.disconnectTimer); peer.disconnectTimer = null; }
      if (!callState.connectedAtLocal) callState.connectedAtLocal = Date.now();
      renderCall(true);
    } else if (st === 'disconnected') {
      if (!peer.disconnectTimer) peer.disconnectTimer = setTimeout(() => {
        if (callState && pc.connectionState === 'disconnected') onPeerFailed(peer);
      }, 8000);
    } else if (st === 'failed' || st === 'closed') {
      if (st === 'failed') onPeerFailed(peer);
    }
  };
  pc.onconnectionstatechange = onConnState;
  pc.oniceconnectionstatechange = () => {
    if (!callState) return;
    if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
      if (!callState.connectedAtLocal) callState.connectedAtLocal = Date.now();
      renderCall(true);
    } else if (pc.iceConnectionState === 'failed') onPeerFailed(peer);
  };
  return peer;
}
function onPeerFailed(peer) {
  if (!callState || !callState.peers.has(peer.user.id)) return;
  try { peer.pc.close(); } catch (_) {}
  callState.peers.delete(peer.user.id);
  if (callState.isGroup) {
    toast(`Connection to ${peer.user.displayName || peer.user.username || 'a participant'} failed.`);
    renderCall(true);
  } else {
    toast('Connection failed. The call has ended.');
    finishCall('end');
  }
}
async function sendSignal(toId, kind, payload) {
  if (!callState) return;
  try { await post(`/api/calls/${callState.call.id}/signal`, { toId, kind, payload }); }
  catch (_) { /* transient signaling failure; ICE/renegotiation may still recover */ }
}
async function createOfferTo(peer) {
  if (!callState || !callState.localStream || peer.makingOffer) return;
  if (peer.pc.signalingState !== 'stable') return;
  peer.makingOffer = true;
  try {
    await peer.pc.setLocalDescription(await peer.pc.createOffer());
    const desc = peer.pc.localDescription;
    await sendSignal(peer.user.id, 'offer', desc.toJSON ? desc.toJSON() : { type: desc.type, sdp: desc.sdp });
  } catch (err) { console.warn('KING Chat call: offer failed', err); }
  finally { peer.makingOffer = false; }
}
async function flushPendingIce(peer) {
  const queued = peer.pendingIce.splice(0);
  for (const cand of queued) {
    try { await peer.pc.addIceCandidate(cand); } catch (_) {}
  }
}
async function handleSignal(sig) {
  if (!callState) return;
  let payload = sig.payload;
  if (typeof payload === 'string') { try { payload = JSON.parse(payload); } catch (_) {} }
  const fromUser = (participantsOf(callState.call).find((p) => p.user && p.user.id === sig.fromId) || {}).user || { id: sig.fromId };
  const peer = ensurePeer(fromUser);
  try {
    if (sig.kind === 'offer') {
      const collision = peer.makingOffer || peer.pc.signalingState !== 'stable';
      if (collision && !peer.polite) return; // impolite peer keeps its own offer
      if (collision) await peer.pc.setLocalDescription({ type: 'rollback' });
      await peer.pc.setRemoteDescription(payload);
      await flushPendingIce(peer);
      await peer.pc.setLocalDescription(await peer.pc.createAnswer());
      const desc = peer.pc.localDescription;
      await sendSignal(sig.fromId, 'answer', desc.toJSON ? desc.toJSON() : { type: desc.type, sdp: desc.sdp });
    } else if (sig.kind === 'answer') {
      if (peer.pc.signalingState === 'have-local-offer') {
        await peer.pc.setRemoteDescription(payload);
        await flushPendingIce(peer);
      }
    } else if (sig.kind === 'ice') {
      if (peer.pc.remoteDescription) { try { await peer.pc.addIceCandidate(payload); } catch (_) {} }
      else peer.pendingIce.push(payload);
    }
  } catch (err) { console.warn('KING Chat call: signal failed', sig.kind, err); }
}

// ---- Call screens ----
function callPhase() {
  if (callState.connectedAtLocal) return 'active';
  const anyAccepted = peerParticipants().some((p) => isAcceptedState(p.state));
  if (callState.isCaller && !anyAccepted) return 'outgoing';
  return 'connecting';
}
function callStatusText() {
  if (callState.connectedAtLocal) return fmtDuration(Date.now() - callState.connectedAtLocal);
  const phase = callPhase();
  if (phase === 'outgoing') {
    const ringing = peerParticipants().some((p) => ['ringing', 'invited'].includes(String(p.state || '').toLowerCase()));
    return callState.isGroup ? 'Calling group…' : (ringing ? 'Ringing…' : 'Calling…');
  }
  return 'Connecting…';
}
function callSignature() {
  const trackSig = (s) => s ? s.getTracks().map((t) => `${t.kind}:${t.id}:${t.muted ? 1 : 0}:${t.enabled ? 1 : 0}`).join(',') : '';
  return JSON.stringify([
    callPhase(), callState.call.type, callState.isGroup, callState.muted, callState.cameraOff, callState.speakerOn,
    !!callState.connectedAtLocal, trackSig(callState.localStream),
    peerParticipants().map((p) => `${p.user.id}:${p.state}:${p.user.avatarUrl || ''}:${presenceOf(p.user)}:${isVerified(p.user) ? 1 : 0}:${trackSig((callState.peers.get(p.user.id) || {}).remoteStream)}`),
    me.avatarUrl || '',
  ]);
}
function controlBtn(action, icon, label, cls = '') {
  return `<div class="call-action"><button class="call-round ${cls}" onclick="${action}" aria-label="${label}">${icon}</button><span>${label}</span></div>`;
}
function callControlsHtml() {
  const phase = callPhase();
  const endBtn = controlBtn('endCall()', `<span class="end-ic">${I('endCall', 28)}</span>`, callState.isGroup && callState.connectedAtLocal ? 'Leave' : 'End', 'decline');
  if (phase === 'outgoing') return `<div class="call-actions">${endBtn}</div>`;
  const muteBtn = controlBtn('toggleCallMute()', I(callState.muted ? 'mute' : 'microphone', 26), callState.muted ? 'Unmute' : 'Mute', callState.muted ? 'off' : '');
  const speakerBtn = controlBtn('toggleCallSpeaker()', I(callState.speakerOn ? 'speaker' : 'speakerOff', 26), callState.speakerOn ? 'Speaker' : 'Earpiece', callState.speakerOn ? 'on' : '');
  if (callState.call.type === 'video') {
    const camBtn = controlBtn('toggleCallCamera()', I(callState.cameraOff ? 'cameraOff' : 'videoCall', 26), callState.cameraOff ? 'Camera on' : 'Camera off', callState.cameraOff ? 'off' : '');
    const switchBtn = controlBtn('switchCallCamera()', I('switchCamera', 26), 'Flip');
    return `<div class="call-actions">${muteBtn}${camBtn}${switchBtn}${speakerBtn}${endBtn}</div>`;
  }
  return `<div class="call-actions">${muteBtn}${speakerBtn}${endBtn}</div>`;
}
function remoteVideoLive(peer) {
  if (!peer || !peer.remoteStream) return false;
  const t = peer.remoteStream.getVideoTracks()[0];
  return !!(t && t.readyState === 'live' && !t.muted);
}
function renderCall(force = false) {
  if (!callState) return;
  const sig = callSignature();
  const root = callRoot();
  if (!force && sig === callState.lastSignature && root.firstChild) { updateCallClock(); return; }
  callState.lastSignature = sig;
  const call = callState.call, phase = callPhase();
  const typeLabel = call.type === 'video' ? 'Video call' : 'Voice call';
  let body = '';
  if (callState.isGroup) {
    const tiles = [{ user: me, self: true, state: 'accepted' }]
      .concat(peerParticipants().map((p) => ({ user: p.user, self: false, state: p.state })));
    body = `<div class="call-screen group">
      <div class="call-head-bar"><div><b>${esc(callState.title || 'Group call')}</b>
        <div class="call-sub" id="call-status">${esc(callStatusText())}</div></div>
        <span class="call-kicker">${I(call.type === 'video' ? 'videoCall' : 'voiceCall', 16, true)} ${typeLabel}</span></div>
      <div class="call-grid">${tiles.map((t) => {
        const peer = t.self ? null : callState.peers.get(t.user.id);
        const live = t.self ? !!(callState.localStream && callState.localStream.getVideoTracks().length && !callState.cameraOff) : remoteVideoLive(peer);
        const remoteMuted = !t.self && peer && peer.remoteStream && peer.remoteStream.getAudioTracks().length
          ? peer.remoteStream.getAudioTracks()[0].muted : false;
        const stateLabel = t.self ? (callState.muted ? 'Muted' : 'You')
          : isAcceptedState(t.state) ? (remoteMuted ? 'Muted' : '') : (t.state || 'Ringing');
        return `<div class="call-tile" data-call-tile="${t.user.id}">
          ${call.type === 'video' && live
            ? (t.self ? '<video id="call-local-video" autoplay playsinline muted></video>'
                      : `<video data-remote-video="${t.user.id}" autoplay playsinline></video>`)
            : callAvatarHtml(t.user, 'md')}
          ${!t.self && call.type !== 'video' ? `<audio data-remote-audio="${t.user.id}" autoplay></audio>` : ''}
          <div class="call-tile-name">${esc(t.self ? 'You' : (t.user.displayName || t.user.username || ''))}
            ${(t.self && callState.muted) || remoteMuted ? `<span class="call-tile-mute" title="Muted" aria-label="Muted">${I('mute', 14)}</span>` : ''}
            ${call.type === 'video' ? `<span class="call-tile-video" title="${live ? 'Camera on' : 'Camera off'}" aria-label="${live ? 'Camera on' : 'Camera off'}">${I(live ? 'videoCall' : 'cameraOff', 14)}</span>` : ''}
            ${stateLabel && stateLabel !== 'You' ? `<span class="call-tile-state">${esc(stateLabel)}</span>` : ''}</div>
        </div>`;
      }).join('')}</div>
      ${callControlsHtml()}
    </div>`;
  } else if (call.type === 'video' && phase !== 'outgoing') {
    const peerUser = primaryPeer() || {};
    const peer = callState.peers.get(peerUser.id);
    const live = remoteVideoLive(peer);
    body = `<div class="call-screen video">
      <video class="call-remote-video" data-remote-video="${peerUser.id || ''}" autoplay playsinline></video>
      ${live ? '' : `<div class="call-video-fallback">${callAvatarHtml(peerUser, 'xl')}
        <h2 class="call-name">${esc(peerUser.displayName || peerUser.username || '')}</h2>
        <p class="call-sub">${phase === 'connecting' ? 'Connecting…' : 'Camera is off'}</p></div>`}
      <div class="call-head-bar overlay"><div><b>${esc(peerUser.displayName || peerUser.username || '')}</b>
        <div class="call-sub" id="call-status">${esc(callStatusText())}</div></div>
        <span class="call-kicker">${I('videoCall', 16, true)} Video call</span></div>
      ${callState.localStream && callState.localStream.getVideoTracks().length && !callState.cameraOff
        ? '<video id="call-local-video" class="call-pip" autoplay playsinline muted></video>'
        : `<div class="call-pip call-pip-avatar">${callAvatarHtml(me, 'sm')}</div>`}
      ${callControlsHtml()}
    </div>`;
  } else {
    const peerUser = primaryPeer() || {};
    body = `<div class="call-screen voice">
      <div class="call-top">
        <div class="call-kicker">${I(call.type === 'video' ? 'videoCall' : 'voiceCall', 18, true)} ${typeLabel}</div>
        <div class="${phase === 'outgoing' ? 'call-avatar-pulse' : 'call-avatar-ring'}" data-call-tile="${peerUser.id || ''}">${callAvatarHtml(peerUser, 'xl')}</div>
        <h2 class="call-name">${esc(peerUser.displayName || peerUser.username || callState.title || 'KING Chat')}</h2>
        ${peerUser.username ? `<p class="call-sub">@${esc(peerUser.username)} • KING ID ${verifiedBadge(peerUser,16)}</p>` : ''}
        ${presenceOf(peerUser) !== 'offline' ? `<p class="call-sub"><span class="presence-txt presence-${presenceOf(peerUser)}">${I(presenceOf(peerUser),14)} ${esc(presenceLabel(presenceOf(peerUser)))}</span></p>` : ''}
        <p class="call-status" id="call-status">${esc(callStatusText())}</p>
      </div>
      ${peerUser.id ? `<audio data-remote-audio="${peerUser.id}" autoplay></audio>` : ''}
      ${callControlsHtml()}
    </div>`;
  }
  root.innerHTML = body;
  attachCallStreams();
}
function ensureAnalyser(id, stream) {
  if (!callState || !stream || !stream.getAudioTracks().length) return;
  callState.analysers = callState.analysers || new Map();
  const prev = callState.analysers.get(id);
  if (prev && prev.stream === stream) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    callState.audioCtx = callState.audioCtx || new AC();
    if (callState.audioCtx.state === 'suspended') callState.audioCtx.resume().catch(() => {});
    const src = callState.audioCtx.createMediaStreamSource(stream);
    const analyser = callState.audioCtx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser); // analysis only; playback stays on the <audio>/<video> element
    callState.analysers.set(id, { stream, analyser, data: new Uint8Array(analyser.fftSize) });
  } catch (_) { /* speaking highlight is best-effort */ }
}
function updateSpeaking() {
  if (!callState || !callState.analysers) return;
  callState.analysers.forEach((entry, id) => {
    entry.analyser.getByteTimeDomainData(entry.data);
    let sum = 0;
    for (let i = 0; i < entry.data.length; i++) { const v = (entry.data[i] - 128) / 128; sum += v * v; }
    const level = Math.sqrt(sum / entry.data.length);
    const speaking = level > 0.045 && !(id === me.id && callState.muted);
    document.querySelectorAll(`[data-call-tile="${id}"]`).forEach((el) => el.classList.toggle('speaking', speaking));
  });
}
function attachCallStreams() {
  if (!callState) return;
  if (callState.localStream) ensureAnalyser(me.id, callState.localStream);
  callState.peers.forEach((peer) => { if (peer.remoteStream) ensureAnalyser(peer.user.id, peer.remoteStream); });
  const local = $('#call-local-video');
  if (local && callState.localStream && local.srcObject !== callState.localStream) {
    local.srcObject = callState.localStream;
    local.play().catch(() => {});
  }
  document.querySelectorAll('[data-remote-video]').forEach((el) => {
    const peer = callState.peers.get(Number(el.dataset.remoteVideo));
    if (peer && peer.remoteStream && el.srcObject !== peer.remoteStream) {
      el.srcObject = peer.remoteStream;
      el.play().catch(() => {});
    }
    applySpeakerTo(el);
  });
  document.querySelectorAll('[data-remote-audio]').forEach((el) => {
    const peer = callState.peers.get(Number(el.dataset.remoteAudio));
    if (peer && peer.remoteStream && el.srcObject !== peer.remoteStream) {
      el.srcObject = peer.remoteStream;
      el.play().catch(() => {});
    }
    applySpeakerTo(el);
  });
}
function updateCallClock() {
  if (!callState || !callState.connectedAtLocal) return;
  const el = $('#call-status');
  if (el) el.textContent = fmtDuration(Date.now() - callState.connectedAtLocal);
}
function applySpeakerTo(el) {
  if (!callState || !el.setSinkId || !callState.speakerSinkId) return;
  el.setSinkId(callState.speakerSinkId).catch(() => {});
}

// ---- In-call controls ----
window.toggleCallMute = () => {
  if (!callState || !callState.localStream) return;
  callState.muted = !callState.muted;
  callState.localStream.getAudioTracks().forEach((t) => { t.enabled = !callState.muted; });
  renderCall(true);
};
window.toggleCallCamera = async () => {
  if (!callState) return;
  if (!callState.localStream) return toast('Your microphone and camera are still starting. Please wait a moment.');
  const tracks = callState.localStream.getVideoTracks();
  if (tracks.length) {
    callState.cameraOff = !callState.cameraOff;
    tracks.forEach((t) => { t.enabled = !callState.cameraOff; });
    renderCall(true);
    return;
  }
  // Camera was denied/unavailable at join: try again now and renegotiate.
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: callState.facingMode } });
    if (!callState) { stream.getTracks().forEach((t) => t.stop()); return; }
    stream.getVideoTracks().forEach((t) => callState.localStream.addTrack(t));
    callState.cameraOff = false;
    callState.peers.forEach((peer) => { addLocalTracks(peer); createOfferTo(peer); });
    renderCall(true);
  } catch (_) { toast('Camera permission was denied. The call is continuing with voice only.'); }
};
window.switchCallCamera = async () => {
  if (!callState || !callState.localStream || !callState.localStream.getVideoTracks().length) {
    return toast('No camera is active to switch.');
  }
  const next = callState.facingMode === 'user' ? 'environment' : 'user';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: next } });
    if (!callState) { stream.getTracks().forEach((t) => t.stop()); return; }
    const newTrack = stream.getVideoTracks()[0];
    const oldTrack = callState.localStream.getVideoTracks()[0];
    newTrack.enabled = !callState.cameraOff;
    callState.localStream.removeTrack(oldTrack);
    callState.localStream.addTrack(newTrack);
    oldTrack.stop();
    callState.facingMode = next;
    callState.peers.forEach((peer) => {
      peer.pc.getSenders().filter((s) => s.track && s.track.kind === 'video')
        .forEach((s) => s.replaceTrack(newTrack).catch(() => {}));
    });
    renderCall(true);
  } catch (_) { toast('Could not switch camera on this device.'); }
};
window.toggleCallSpeaker = async () => {
  if (!callState) return;
  callState.speakerOn = !callState.speakerOn;
  const on = callState.speakerOn;
  // Android app bridge first (real earpiece/speaker routing), then setSinkId.
  try {
    if (window.KingChat && KingChat.setSpeakerphone) { KingChat.setSpeakerphone(on); renderCall(true); return toast(on ? 'Speaker on' : 'Speaker off'); }
    if (window.Android && Android.setSpeakerphone) { Android.setSpeakerphone(on); renderCall(true); return toast(on ? 'Speaker on' : 'Speaker off'); }
  } catch (_) {}
  const els = document.querySelectorAll('[data-remote-audio],[data-remote-video]');
  if (els.length && els[0].setSinkId && navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const outputs = devices.filter((d) => d.kind === 'audiooutput');
      const speaker = outputs.find((d) => /speaker/i.test(d.label)) || outputs[0];
      const earpiece = outputs.find((d) => /earpiece|receiver/i.test(d.label));
      const target = on ? speaker : (earpiece || speaker);
      if (target) {
        callState.speakerSinkId = target.deviceId;
        els.forEach((el) => el.setSinkId(target.deviceId).catch(() => {}));
        renderCall(true);
        return toast(on ? 'Speaker on' : 'Speaker off');
      }
    } catch (_) {}
  }
  renderCall(true);
  toast('Speaker switching is not supported on this device.');
};
window.endCall = () => {
  if (!callState) return;
  finishCall(callState.isGroup && callState.connectedAtLocal ? 'leave' : 'end');
};
async function finishCall(action) {
  if (!callState) return;
  const id = callState.call.id;
  cleanupCall();
  try { await post(`/api/calls/${id}/${action}`); } catch (_) {}
}
function cleanupCall() {
  stopRingtone();
  try { if (window.KingAndroid && KingAndroid.setKeepScreenOn) KingAndroid.setKeepScreenOn(false); if (window.KingAndroid && KingAndroid.setSpeakerphone) KingAndroid.setSpeakerphone(false); } catch (_) {}
  if (callState) {
    if (callState.levelTimer) clearInterval(callState.levelTimer);
    if (callState.audioCtx) { try { callState.audioCtx.close(); } catch (_) {} }
    if (callState.pollTimer) clearInterval(callState.pollTimer);
    if (callState.tickTimer) clearInterval(callState.tickTimer);
    callState.peers.forEach((peer) => {
      if (peer.disconnectTimer) clearTimeout(peer.disconnectTimer);
      try { peer.pc.close(); } catch (_) {}
    });
    if (callState.localStream) callState.localStream.getTracks().forEach((t) => t.stop());
    callState = null;
  }
  incomingCall = null;
  removeCallRoot();
  if (me && incomingTimer) setTimeout(checkIncomingCalls, 400);
}
window.addEventListener('pagehide', () => {
  if (!callState) return;
  const action = callState.isGroup && callState.connectedAtLocal ? 'leave' : 'end';
  try { fetch(`/api/calls/${callState.call.id}/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', keepalive: true }); } catch (_) {}
});

// ---------- Boot ----------
(async function boot() {
  const params = new URLSearchParams(location.search);
  try { const cfg = await Promise.race([api('/api/config'), new Promise((_,rj)=>setTimeout(rj,6000))]); googleConfigured = cfg.googleConfigured; } catch (_) {}
  try { const d = await Promise.race([api('/api/auth/me'), new Promise((_,rj)=>setTimeout(rj,6000))]); me = d.user; saveSessionToken(d.sessionToken); } catch (_) { me = null; }
  setTimeout(() => {
    const sp = $('#splash'); if (sp) sp.remove();
    $('#app').hidden = false;
    if (params.get('google_error')) toast('Google sign-in failed: ' + params.get('google_error'));
    if (params.get('google_setup') && !me) showGoogleSetup(); else if (me) afterLogin(); else showAuth();
  }, 1100);
})();
