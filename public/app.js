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
};
const I = (n, size = 22) => `<svg class="svg-ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[n] || ''}</svg>`;
const emptyIcon = (n) => `<span class="big empty-ic">${I(n, 52)}</span>`;

const CATEGORIES = ['All', 'Gaming', 'Minecraft', 'Anime', 'Tech', 'General', 'Study', 'Music', 'Sports'];
const CAT_ICON = { Gaming: 'gamepad', Minecraft: 'box', Anime: 'sparkles', Tech: 'cpu', General: 'crown', Study: 'book', Music: 'music', Sports: 'trophy', All: 'globe' };

async function api(path, opts = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || t('somethingWrong'));
  return data;
}
const post = (path, body) => api(path, { method: 'POST', body: body || {} });
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2800); }
function avatarHtml(u, cls = '') {
  if (!u) return `<div class="avatar ${cls}" style="background:#1a2236;color:var(--lime)">${I('crown', cls === 'lg' ? 44 : 24)}</div>`;
  if (u.avatarUrl) return `<span style="position:relative;flex:none"><img class="avatar ${cls}" src="${u.avatarUrl}" alt="">${u.online ? '<span class="dot"></span>' : ''}</span>`;
  return `<span style="position:relative;flex:none"><span class="avatar ${cls}" style="background:linear-gradient(135deg,${esc(u.avatarColor || '#168BFF')},#0a0f1e);display:grid">${esc(u.avatarEmoji || '👑')}</span>${u.online ? '<span class="dot"></span>' : ''}</span>`;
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
function sheet(html) {
  $('#sheet-root').innerHTML = `<div class="sheet-wrap" onclick="if(event.target===this)closeSheet()"><div class="sheet">${html}</div></div>`;
}
function closeSheet() { $('#sheet-root').innerHTML = ''; }
window.closeSheet = closeSheet;

function bottomNav(active) {
  const item = (key, ic, label, fn) => `<div class="nav-item ${active === key ? 'active' : ''}" onclick="${fn}"><span class="ic">${I(ic, 24)}</span>${label}</div>`;
  return `<nav class="bottom-nav">
    ${item('home', 'home', t('home'), 'showHome()')}
    ${item('friends', 'users', t('friends'), 'showFriends()')}
    <div class="nav-item"><button class="nav-plus" onclick="showPlusMenu()" aria-label="New">${I('plus', 26)}</button></div>
    ${item('discover', 'compass', t('discover'), 'showDiscover()')}
    ${item('profile', 'user', t('profile'), 'showProfile()')}
  </nav>`;
}
function setScreen(html, nav) { $('#app').innerHTML = html + (nav ? bottomNav(nav) : ''); window.scrollTo(0, 0); }

// ---------- Auth screens ----------
function showAuth(mode = 'login') {
  stopPolling();
  setScreen(`<div class="screen no-nav center">
    <img src="/assets/logo.jpg" style="width:84px;height:84px;border-radius:24px;object-fit:cover;box-shadow:0 0 44px rgba(0,229,255,.45);margin-top:14px">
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
    <div class="topbar"><button class="icon-btn" onclick="showAuth()">${I('back')}</button><h1 class="title">Google Login Setup</h1></div>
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
function afterLogin() { if (me.theme) applyTheme(me.theme); if (me.language) applyLanguage(me.language); if (!me.profileComplete) showProfileSetup(); else showHome(); }

// ---------- Profile setup / edit ----------
let setupAvatar = { emoji: '👑', color: '#168BFF', image: null };
function showProfileSetup(edit = false) {
  stopPolling();
  setupAvatar = { emoji: me.avatarEmoji || '👑', color: me.avatarColor || '#168BFF', image: null, remove: false };
  setScreen(`<div class="screen no-nav">
    <div class="topbar">${edit ? '<button class="icon-btn" onclick="showProfile()">'+I('back')+'</button>' : ''}<h1 class="title">${edit ? t('editProfile') : 'Set Up Your Profile'}</h1></div>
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
  setScreen('<div class="screen"><div class="empty">'+emptyIcon('message')+t('loading')+'</div></div>', 'home');
  const [convs, stats] = await Promise.all([api('/api/conversations'), api('/api/stats')]);
  const recent = convs.conversations;
  setScreen(`<div class="screen">
    <div class="topbar">
      <img src="/assets/logo.jpg" style="width:42px;height:42px;border-radius:13px;object-fit:cover">
      <h1 class="title">KING <span class="lime" style="font-style:italic">Chat</span></h1>
      <div class="spacer"></div>
      <button class="icon-btn" onclick="showSearch()">${I('search')}</button>
      <button class="icon-btn" onclick="showNotifications()">${I('bell')}${stats.unreadNotifs ? `<span class="badge">${stats.unreadNotifs}</span>` : ''}</button>
      <button class="icon-btn" onclick="showSettings()">${I('settings')}</button>
    </div>
    <div class="banner"><div style="flex:1"><h2>${t('welcomeBack')}, ${esc(me.displayName || me.username)}</h2>
      <p class="muted small" style="margin-top:5px">${t('welcomeSub')}</p></div>
      <img src="/assets/logo.jpg"></div>
    <div style="display:flex;align-items:center"><h2 class="sec" style="flex:1;margin:6px 0">${t('recentChats')}</h2>
      <a href="#" onclick="showChats();return false" class="small">${t('seeAll')}</a></div>
    ${recent.length ? recent.slice(0, 12).map(convRow).join('') : `<div class="empty">${emptyIcon('message')}Welcome to KING Chat!<br>You have no chats yet. Search for a friend by username to send a friend request, or tap + to create your first group.</div>`}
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
  setScreen(`<div class="screen"><div class="topbar"><button class="icon-btn" onclick="showHome()">${I('back')}</button><h1 class="title">${t('chats')}</h1></div>
    ${d.conversations.length ? d.conversations.map(convRow).join('') : '<div class="empty">'+emptyIcon('message')+'You have no chats yet.<br>Add friends from the Friends tab and your chats will appear here.</div>'}
  </div>`, 'home');
}
window.showChats = showChats;
function showPlusMenu() {
  sheet(`<h2 class="sec" style="margin-top:0">What would you like to do?</h2>
    <div class="menu-item" onclick="closeSheet();showSearch()"><span class="ic">${I('userPlus')}</span>${t('addFriend')} / New Chat<span class="chev">${I('chev',18)}</span></div>
    <div class="menu-item" onclick="closeSheet();showCreateGroup()"><span class="ic">${I('users')}</span>${t('createGroup')}<span class="chev">${I('chev',18)}</span></div>
    <div class="menu-item" onclick="closeSheet();showGroups()"><span class="ic">${I('globe')}</span>Join a Public Group<span class="chev">${I('chev',18)}</span></div>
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
    <div class="grow"><b>${esc(u.displayName || u.username)}</b> ${u.online ? '<span class="lime small">● '+t('online')+'</span>' : ''}
    <div class="muted small ellipsis">@${esc(u.username)}${u.bio ? ' • ' + esc(u.bio) : ''}</div></div>${extra || relationBtn(u)}</div>`;
}
function showSearch() {
  stopPolling();
  setScreen(`<div class="screen"><div class="topbar"><button class="icon-btn" onclick="showHome()">${I('back')}</button><h1 class="title">Find Friends</h1></div>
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
    el.innerHTML = d.users.length ? d.users.map((u) => userRow(u)).join('') : '<div class="empty">No users found.</div>';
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
  setScreen('<div class="screen"><div class="empty">'+t('loading')+'</div></div>', 'friends');
  const [f, r] = await Promise.all([api('/api/friends'), api('/api/friends/requests')]);
  let body = '';
  if (tab === 'all' || tab === 'online') {
    const list = tab === 'online' ? f.friends.filter((u) => u.online) : f.friends;
    body = list.length ? list.map((u) => userRow(u, `<button class="btn sm" onclick="startDirect(${u.id})">Chat</button>
      <button class="icon-btn" onclick="friendMenu(${u.id},'${esc(u.username)}')">${I('more')}</button>`)).join('')
      : `<div class="empty">${emptyIcon('users')}${tab === 'online' ? 'No friends are online right now.' : 'You have no friends yet.<br>Search to add a friend!'}</div>`;
  } else if (tab === 'requests') {
    body = `<h2 class="sec">${t('incomingRequests')} (${r.incoming.length})</h2>` +
      (r.incoming.length ? r.incoming.map((x) => `<div class="card" style="margin-bottom:10px">${userRow(x.user, '')}
        <p class="muted small">Wants to be your friend.</p>
        <div style="display:flex;gap:10px;margin-top:12px">
        <button class="btn sm" style="flex:1;background:var(--blue);color:#fff" onclick="reqAction(${x.requestId},'accept')">${t('accept')}</button>
        <button class="btn ghost sm" style="flex:1" onclick="reqAction(${x.requestId},'decline')">${t('decline')}</button></div></div>`).join('')
        : '<div class="empty">No new requests.</div>') +
      `<h2 class="sec">${t('sentRequests')} (${r.sent.length})</h2>` +
      (r.sent.length ? r.sent.map((x) => userRow(x.user, `<button class="btn ghost sm" onclick="reqAction(${x.requestId},'cancel')">${t('cancel')}</button>`)).join('')
        : '<p class="muted small">No pending sent requests.</p>');
  }
  setScreen(`<div class="screen">
    <div class="topbar"><h1 class="title" style="flex:1">${t('friends')}</h1>
      <button class="icon-btn" onclick="showSearch()">${I('search')}</button>
      <button class="icon-btn" onclick="showSearch()">${I('userPlus')}</button></div>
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
  setScreen('<div class="screen"><div class="empty">'+t('loading')+'</div></div>', 'discover');
  let groups = [];
  if (tab === 'mine') {
    const d = await api('/api/conversations');
    groups = d.conversations.filter((c) => c.type === 'group').map((c) => ({ ...c, joined: true }));
  } else {
    const d = await api('/api/groups?category=' + encodeURIComponent(cat));
    groups = d.groups;
  }
  setScreen(`<div class="screen">
    <div class="topbar"><button class="icon-btn" onclick="showHome()">${I('back')}</button><h1 class="title" style="flex:1">${t('groups')}</h1>
      <button class="icon-btn" onclick="showCreateGroup()">${I('plus')}</button></div>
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
      : '<div class="empty">'+emptyIcon('users')+'No groups found. Create the first one!</div>'}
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
    <div class="topbar"><button class="icon-btn" onclick="showGroups()">${I('back')}</button><h1 class="title">${t('createGroup')}</h1></div>
    <label class="lbl">Group Name</label><input id="g-name" placeholder="My Group">
    <label class="lbl">Category</label>
    <div class="chips" id="g-cats">${CATEGORIES.slice(1).map((c, i) => `<span class="chip ${i === 4 ? 'active' : ''}" data-cat="${c}" onclick="pickChip(this,'g-cats')">${I(CAT_ICON[c],16)} ${c}</span>`).join('')}</div>
    <label class="lbl">Group Icon</label>
    <div class="emoji-grid">${'👑 🎮 ⛏️ 🌸 💻 🚀 ⭐ 🔥 🏆 🎵'.split(' ').map((e) => `<span onclick="document.getElementById('g-emoji').value='${e}';toast('Icon: ${e}')">${e}</span>`).join('')}</div>
    <input id="g-emoji" value="👑" style="margin-top:8px">
    <label class="lbl">Description</label><input id="g-desc" placeholder="What is this group about?">
    <div class="menu-item"><span class="ic">${I('globe')}</span>Public group (anyone can join)
      <span class="switch on" id="g-public" onclick="this.classList.toggle('on')"></span></div>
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
      : '<div class="empty">'+emptyIcon('users')+'There are no public groups yet.<br>Choose a category and create the first group!</div>'}
    <h2 class="sec">${t('suggestedPeople')}</h2>
    ${p.users.slice(0, 8).map((u) => userRow(u)).join('') || '<div class="empty">'+emptyIcon('users')+'There are no other users yet.<br>Share the app link with your friends so they can join with Google!</div>'}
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
      <button class="icon-btn" onclick="showHome()">${I('back')}</button>${av}
      <div style="flex:1;min-width:0"><b class="ellipsis" style="display:block">${esc(conv.title)}</b>
      <span class="small muted">${sub}</span></div>
      ${conv.type === 'group' ? `<button class="icon-btn" onclick="groupInfo(${conv.id})">${I('info')}</button>` : ''}
    </div>
    <div class="messages" id="messages"><div class="empty">${t('loading')}</div></div>
    <div class="typing" id="typing"></div>
    <div id="reply-bar"></div>
    <div class="composer">
      <button class="round-btn" onclick="showAttachSheet()" aria-label="Attach">${I('clip')}</button>
      <input id="msg-input" placeholder="${t('typeMessage')}" autocomplete="off"
        onkeydown="if(event.key==='Enter')sendText()" oninput="sendTyping()">
      <button class="round-btn gif-btn" onclick="showGifPicker()" title="Send a GIF">GIF</button>
      <button class="round-btn" onclick="showEmojiPicker()" aria-label="Emoji">${I('smile')}</button>
      <button class="round-btn" id="mic-btn" onclick="toggleVoice()" aria-label="Voice note">${I('mic')}</button>
      <button class="send-btn" onclick="sendText()" aria-label="Send">${I('send')}</button>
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
    if (first) box.innerHTML = d.messages.length ? '' : '<div class="empty">'+emptyIcon('message')+'Send the first message!</div>';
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
  else if (m.type === 'audio' && m.attachment) inner += `<div>Voice message</div><audio src="${m.attachment.url}" controls></audio>`;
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
  $('#reply-bar').innerHTML = `<div class="reply-bar">${I('reply',18)} <span style="flex:1" class="ellipsis">${esc(text)}</span><button class="icon-btn" onclick="cancelReply()">${I('x',18)}</button></div>`;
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
    ['image', 'Gallery', "pickFile('image/*','image')"], ['camera', 'Camera', "pickFile('image/*','image',true)"],
    ['video', 'Video', "pickFile('video/*','video')"], ['music', 'Audio', "pickFile('audio/*','audio')"],
    ['file', 'Document', "pickFile('*/*','file')"], ['pin', 'Location', 'sendLocation()'],
    ['user', 'Contact', 'showContactForm()'], ['poll', 'Poll', 'showPollForm()'],
    ['film', 'GIF', 'showGifPicker()'], ['smile', 'Stickers', 'showStickers()'],
  ];
  sheet(`<div style="display:flex;align-items:center"><h2 class="sec" style="flex:1;margin:0">${t('sendMedia')}</h2>
    <button class="icon-btn" onclick="closeSheet()">${I('x')}</button></div>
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
    <button class="icon-btn" onclick="closeSheet()">${I('x')}</button></div>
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
    : '<div class="empty" style="grid-column:1/-1">No GIFs found for that search.<br>You can upload your own GIF below.</div>';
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
      if (btn) btn.innerHTML = I('mic');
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
  setScreen(`<div class="screen"><div class="topbar"><button class="icon-btn" onclick="showHome()">${I('back')}</button>
    <h1 class="title" style="flex:1">${t('notifications')}</h1></div>
    ${d.notifications.length ? d.notifications.map((n) => `<div class="card" style="margin-bottom:10px;${n.isRead ? 'opacity:.65' : 'border-color:rgba(165,255,0,.45)'}">
      <b>${esc(n.title)}</b><div class="muted small" style="margin-top:3px">${esc(n.body)}</div>
      <div class="muted small" style="margin-top:5px">${fmtTime(n.createdAt)}</div></div>`).join('')
      : '<div class="empty">'+emptyIcon('bell')+'No notifications yet.</div>'}
  </div>`, 'home');
  post('/api/notifications/read').catch(() => {});
}
window.showNotifications = showNotifications;
async function showProfile() {
  stopPolling();
  const [stats, f] = await Promise.all([api('/api/stats'), api('/api/friends')]);
  setScreen(`<div class="screen">
    <div class="topbar"><h1 class="title" style="flex:1">${t('profile')}</h1>
      <button class="icon-btn" onclick="showNotifications()">${I('bell')}${stats.unreadNotifs ? `<span class="badge">${stats.unreadNotifs}</span>` : ''}</button>
      <button class="icon-btn" onclick="showSettings()">${I('settings')}</button></div>
    <div class="center" style="margin:10px 0 18px">
      <div style="display:flex;justify-content:center">${avatarHtml(me, 'lg')}</div>
      <h2 style="margin-top:12px">${esc(me.displayName || me.username)} <span class="lime">${I('check',18)}</span></h2>
      <p class="muted">@${esc(me.username)}${me.bio ? ' • ' + esc(me.bio) : ''}</p>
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
      : '<div class="empty">'+emptyIcon('users')+'No friends yet.</div>'}
  </div>`, 'profile');
}
window.showProfile = showProfile;
async function showSettings() {
  stopPolling();
  const stats = await api('/api/stats');
  setScreen(`<div class="screen">
    <div class="topbar"><button class="icon-btn" onclick="showProfile()">${I('back')}</button><h1 class="title">${t('settings')}</h1></div>
    <div class="row" onclick="showProfileSetup(true)">${avatarHtml(me)}
      <div class="grow"><b>${esc(me.displayName || me.username)}</b>
      <div class="muted small">@${esc(me.username)}${me.email ? ' • ' + esc(me.email) : ''}</div></div><span class="chev muted">${I('chev',18)}</span></div>
    <div style="height:10px"></div>
    <div class="menu-item"><span class="ic">${I('bell')}</span>${t('notifications')}
      <span class="switch ${me.notifEnabled ? 'on' : ''}" onclick="toggleSetting('notif',this)"></span></div>
    <div class="menu-item" onclick="privacySheet()"><span class="ic">${I('shield')}</span>${t('privacy')}
      <span class="muted small" style="margin-left:auto">${me.privacyMsg === 'everyone' ? 'Everyone can message you' : 'Only friends can message you'}</span><span class="chev">${I('chev',18)}</span></div>
    <div class="menu-item"><span class="ic">${I(me.theme === 'light' ? 'sun' : 'moon')}</span>${t('appearance')} — ${me.theme === 'light' ? t('lightMode') : t('darkMode')}
      <span class="switch ${me.theme !== 'light' ? 'on' : ''}" title="Dark mode on/off" onclick="toggleTheme(this)"></span></div>
        <div class="menu-item" onclick="languageSheet()"><span class="ic">${I('globe')}</span>${t('language')}
      <span class="muted small" style="margin-left:auto">${esc(kcLangName(kcLang))}</span><span class="chev">${I('chev',18)}</span></div>
    <div class="menu-item" onclick="changePasswordSheet()"><span class="ic">${I('lock')}</span>${t('changePassword')}<span class="chev">${I('chev',18)}</span></div>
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
    : '<div class="empty">No language found.</div>';
};
window.setLanguage = async (code) => {
  applyLanguage(code);
  try { const d = await post('/api/settings', { language: code }); me = d.user; } catch (_) {}
  closeSheet(); toast(kcLangName(code)); showSettings();
};
window.privacySheet = () => sheet(`<h2 class="sec" style="margin-top:0">Privacy — who can message you?</h2>
  <div class="menu-item" onclick="setPrivacy('friends')"><span class="ic">${I('users')}</span>Friends only ${me.privacyMsg === 'friends' ? '<span class="lime" style="margin-left:auto">'+I('check',18)+'</span>' : ''}</div>
  <div class="menu-item" onclick="setPrivacy('everyone')"><span class="ic">${I('globe')}</span>Everyone ${me.privacyMsg === 'everyone' ? '<span class="lime" style="margin-left:auto">'+I('check',18)+'</span>' : ''}</div>`);
window.setPrivacy = async (v) => { const d = await post('/api/settings', { privacyMsg: v }); me = d.user; closeSheet(); toast('Privacy settings saved'); showSettings(); };
window.helpSheet = () => sheet(`<h2 class="sec" style="margin-top:0">${t('help')}</h2>
  <p class="muted" style="line-height:1.7">• To add a friend, search for their exact username.<br>
  • In a chat, tap the attachment button to send photos, videos, files, polls and your location.<br>
  • Tap a message to reply to it or delete it.<br>
  • Change your language and appearance anytime in Settings.</p>`);
window.aboutSheet = () => sheet(`<div class="center"><img src="/assets/logo.jpg" style="width:90px;height:90px;border-radius:24px;object-fit:cover">
  <h2 class="sec">KING Chat v1.3.0</h2><p class="muted">Connect • Chat • Share<br>A premium chat app for you and your friends.</p></div>`);
window.doLogout = async () => { await post('/api/auth/logout'); try { if (window.KingChat && KingChat.clearSession) KingChat.clearSession(); } catch (_) {} me = null; stopPolling(); showAuth(); toast('You have been logged out'); };
window.deleteAccount = () => sheet(`<h2 class="sec" style="margin-top:0;color:var(--red)">Delete Account?</h2>
  <p class="muted">This cannot be undone. Are you sure you want to delete your account?</p>
  <div style="height:16px"></div><button class="btn danger" onclick="confirmDelete()">Yes, delete my account</button>
  <div style="height:10px"></div><button class="btn ghost" onclick="closeSheet()">${t('cancel')}</button>`);
window.confirmDelete = async () => { await post('/api/account/delete'); closeSheet(); me = null; showAuth(); toast('Your account has been deleted.'); };


// ---------- Forgot / reset / change password ----------
function showForgot() {
  stopPolling();
  setScreen(`<div class="screen no-nav">
    <div class="topbar"><button class="icon-btn" onclick="showAuth()">${I('back')}</button><h1 class="title">${t('forgotPassword')}</h1></div>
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
