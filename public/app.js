'use strict';
/* KING Chat frontend — vanilla JS SPA */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let me = null, googleConfigured = false, pollTimer = null, currentConv = null, lastMsgId = 0, replyTo = null;
const EMOJIS = '😀 😂 🤣 😊 😍 🤩 😎 🔥 👑 💎 ❤️ 👍 👏 🙏 💯 🎉 🚀 ⭐ 🌙 🌸 🎮 ⛏️ 🕹️ 💻 😭 😡 🤔 👀 💪 🙌 ✨ ⚡ 🏆 🍕 ☕ 🌧️ ☀️ 🎵 📸 😴 🤯 🥳 😇 🤝 👌 ✌️ 🫡'.split(' ');
const CATEGORIES = ['All', 'Gaming', 'Minecraft', 'Anime', 'Tech', 'General', 'Study', 'Music', 'Sports'];
const CAT_ICON = { Gaming: '🎮', Minecraft: '⛏️', Anime: '🌸', Tech: '💻', General: '👑', Study: '📚', Music: '🎵', Sports: '⚽', All: '🌐' };

async function api(path, opts = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Kuch galat ho gaya');
  return data;
}
const post = (path, body) => api(path, { method: 'POST', body: body || {} });
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2800); }
function avatarHtml(u, cls = '') {
  if (!u) return `<div class="avatar ${cls}" style="background:#1a2236">👑</div>`;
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
  const item = (key, ic, label, fn) => `<div class="nav-item ${active === key ? 'active' : ''}" onclick="${fn}"><span class="ic">${ic}</span>${label}</div>`;
  return `<nav class="bottom-nav">
    ${item('home', '🏠', 'Home', 'showHome()')}
    ${item('friends', '👥', 'Friends', 'showFriends()')}
    <div class="nav-item"><button class="nav-plus" onclick="showPlusMenu()">+</button></div>
    ${item('discover', '🧭', 'Discover', 'showDiscover()')}
    ${item('profile', '👤', 'Profile', 'showProfile()')}
  </nav>`;
}
function setScreen(html, nav) { $('#app').innerHTML = html + (nav ? bottomNav(nav) : ''); window.scrollTo(0, 0); }

// ---------- Auth screens ----------
function showAuth(mode = 'login') {
  stopPolling();
  setScreen(`<div class="screen no-nav center">
    <img src="/assets/logo.jpg" style="width:84px;height:84px;border-radius:24px;object-fit:cover;box-shadow:0 0 44px rgba(0,229,255,.45);margin-top:14px">
    <h1 class="logo-text" style="font-size:44px">KING <span>Chat</span></h1>
    <p class="muted" style="margin-bottom:22px">Sign in to continue<br><span class="small">Connect • Chat • Share</span></p>
    <button class="btn white" onclick="googleLogin()"><span style="font-weight:900;color:#4285F4">G</span>&nbsp; Continue with Google</button>
    ${googleConfigured ? '' : '<p class="small muted" style="margin-top:8px">Pehli baar setup kar rahe ho? Upar wala Google button dabao — 2-minute setup screen khulegi 👑</p>'}
    <div class="divider">or</div>
    ${mode === 'register' ? '<label class="lbl" style="text-align:left">Display name</label><input id="auth-name" placeholder="Your Name"><label class="lbl" style="text-align:left">Gmail (optional — Google login isi account se link hoga)</label><input id="auth-email" type="email" placeholder="you@gmail.com" autocomplete="email">' : ''}
    <label class="lbl" style="text-align:left">Username</label>
    <input id="auth-user" placeholder="Enter Username" autocomplete="username">
    <label class="lbl" style="text-align:left">Password</label>
    <input id="auth-pass" type="password" placeholder="Password (min 6 characters)" autocomplete="current-password">
    <div style="height:18px"></div>
    <button class="btn" onclick="${mode === 'register' ? 'doRegister()' : 'doLogin()'}">${mode === 'register' ? 'Create Account 👑' : 'Sign In'}</button>
    <p style="margin-top:16px" class="muted">${mode === 'register'
      ? 'Already account hai? <a href="#" onclick="showAuth(\'login\');return false">Sign In</a>'
      : 'Don\'t have an account? <a href="#" onclick="showAuth(\'register\');return false">Sign Up</a>'}</p>
  </div>`);
}
window.showAuth = showAuth;
window.googleLogin = () => {
  // App ke andar: native Google Sign-In (account picker app me hi, browser nahi)
  if (window.KingChat && KingChat.googleSignIn) { toast('Google account choose karo 👑'); KingChat.googleSignIn(); return; }
  if (googleConfigured) location.href = '/auth/google';
  else showGoogleSetup();
};
// Android native sign-in ka result yahan aata hai
window.onNativeGoogleToken = async (idToken) => {
  try {
    const d = await post('/api/auth/google/native', { idToken });
    me = d.user; saveSessionToken(d.sessionToken); afterLogin();
    toast('Google se login ho gaya 🎉');
  } catch (e) { toast(e.message || 'Google login fail ho gaya'); }
};
window.onNativeGoogleError = (msg) => { toast(msg || 'Google login cancel ho gaya'); };

// ---------- Google setup screen (pehli baar, King khud keys paste karta hai) ----------
async function showGoogleSetup() {
  stopPolling();
  let redirectUri = location.origin + '/auth/google/callback';
  try { const cfg = await api('/api/config'); if (cfg.redirectUri) redirectUri = cfg.redirectUri; } catch (_) {}
  setScreen(`<div class="screen no-nav">
    <div class="topbar"><button class="icon-btn" onclick="showAuth()">←</button><h1 class="title">Google Login Setup 👑</h1></div>
    <p class="muted" style="line-height:1.65">King bhai, tumhari <b>Client ID pehle se bani hui hai</b> aur neeche bhari bhi hai 👑 Sirf <b>Client Secret</b> paste karna hai — 1 minute lagega:</p>
    <div class="card" style="margin:16px 0;line-height:1.85">
      <b>1.</b> <a href="https://console.cloud.google.com" target="_blank" rel="noopener">console.cloud.google.com</a> kholo → upar se project <b>KING Chat</b> select karo<br>
      <b>2.</b> APIs &amp; Services → <b>Credentials</b> → <b>KING Chat Web</b> par click karo<br>
      <b>3.</b> Wahan <b>Client Secret</b> dikhega — copy karke neeche paste kar do 👇<br>
      <b>4.</b> Redirect URI pehle se set hai:<br>
      <code style="display:block;background:#0d1322;border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:10px;margin:8px 0;word-break:break-all" id="gs-redirect-show">${esc(redirectUri)}</code>
      <button class="btn ghost sm" onclick="navigator.clipboard&&navigator.clipboard.writeText('${esc(redirectUri)}');toast('Redirect URI copy ho gayi 📋')">📋 Copy karo</button><br>
      <b>5.</b> Save dabao — Google login live 🎉<br><span class="small">Note: abhi Google app Testing mode me hai, isliye sirf tum (test user) login kar sakte ho. Doston ke liye baad me OAuth consent screen se Publish karna hoga ya unke email test users me add karne honge.</span>
    </div>
    <label class="lbl">Google Client ID</label>
    <input id="gs-id" value="656159139661-89m4cqclqafkhnp70v91d2cr2ti5r0vt.apps.googleusercontent.com" autocomplete="off">
    <label class="lbl">Google Client Secret</label>
    <input id="gs-secret" type="password" placeholder="GOCSPX-..." autocomplete="off">
    <label class="lbl">Redirect URI (upar wali hi rakho)</label>
    <input id="gs-redirect" value="${esc(redirectUri)}" autocomplete="off">
    <div style="height:20px"></div>
    <button class="btn" onclick="saveGoogleSetup()">Save karo aur Google se Login karo 🚀</button>
    <p class="small muted center" style="margin-top:14px">Keys sirf tumhare server par save hoti hain (data folder me), kisi ko dikhti nahi.<br>
    Abhi nahi karna? <a href="#" onclick="showAuth();return false">Username se login karo</a></p>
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
    toast('Google login set ho gaya 🎉');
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
function afterLogin() { if (me.theme) applyTheme(me.theme); if (!me.profileComplete) showProfileSetup(); else showHome(); }

// ---------- Profile setup / edit ----------
let setupAvatar = { emoji: '👑', color: '#168BFF', image: null };
function showProfileSetup(edit = false) {
  stopPolling();
  setupAvatar = { emoji: me.avatarEmoji || '👑', color: me.avatarColor || '#168BFF', image: null };
  setScreen(`<div class="screen no-nav">
    <div class="topbar">${edit ? '<button class="icon-btn" onclick="showProfile()">←</button>' : ''}<h1 class="title">${edit ? 'Edit Profile' : 'Set Your Profile'}</h1></div>
    <p class="muted">${edit ? 'Apni profile update karo' : 'Choose a username and profile photo'}</p>
    <div class="center" style="margin:22px 0">
      <div id="setup-avatar">${avatarHtml(me, 'lg')}</div>
      <div style="margin-top:12px" class="chips" >
        <span style="flex:1"></span>
        <button class="btn ghost sm" onclick="document.getElementById('avatar-file').click()">📷 Photo upload</button>
        <input type="file" id="avatar-file" accept="image/*" hidden onchange="pickAvatarFile(this)">
        <span style="flex:1"></span>
      </div>
      <div class="emoji-grid" style="margin-top:14px">${'👑 🎮 ⛏️ 🚀 ⭐ 🌙 🔥 💎 🦁 🐺 😎 🤖'.split(' ').map((e) => `<span onclick="pickEmoji('${e}')">${e}</span>`).join('')}</div>
      <div class="chips" style="justify-content:center;margin-top:10px">${['#168BFF', '#A5FF00', '#FFB800', '#FF5C8A', '#9B5CFF', '#00E5FF'].map((c) => `<span class="chip" style="background:${c};width:34px;height:34px;padding:0;border-radius:50%" onclick="pickColor('${c}')"></span>`).join('')}</div>
    </div>
    <label class="lbl">Full name</label><input id="pf-name" value="${esc(me.displayName || '')}" placeholder="Your Name">
    <label class="lbl">Username</label><input id="pf-user" value="${esc(me.username || '')}" placeholder="King_Chat" oninput="checkUsername(this.value)">
    <p id="pf-user-status" class="small" style="margin-top:6px"></p>
    <label class="lbl">Bio</label><input id="pf-bio" value="${esc(me.bio || '')}" placeholder="Kuch apne baare me... 👑">
    ${me.email ? `<label class="lbl">Email</label><input value="${esc(me.email)}" disabled>` : ''}
    <div style="height:20px"></div>
    <button class="btn" onclick="saveProfile(${edit})">${edit ? 'Save Changes' : 'Continue'}</button>
    ${edit ? '' : '<p class="muted small center" style="margin-top:12px">You can change this later</p>'}
  </div>`);
  checkUsername(me.username || '');
}
window.showProfileSetup = showProfileSetup;
window.pickEmoji = (e) => { setupAvatar.emoji = e; setupAvatar.image = null; me.avatarEmoji = e; me.avatarUrl = null; $('#setup-avatar').innerHTML = avatarHtml({ ...me, avatarEmoji: e, avatarColor: setupAvatar.color }, 'lg'); };
window.pickColor = (c) => { setupAvatar.color = c; $('#setup-avatar').innerHTML = avatarHtml({ ...me, avatarEmoji: setupAvatar.emoji, avatarColor: c, avatarUrl: setupAvatar.image ? me.avatarUrl : null }, 'lg'); };
window.pickAvatarFile = (input) => {
  const f = input.files[0]; if (!f) return;
  readFileB64(f).then((d) => { setupAvatar.image = d; $('#setup-avatar').innerHTML = `<img class="avatar lg" src="data:${d.mime};base64,${d.dataBase64}">`; });
};
let userCheckTimer;
window.checkUsername = (v) => {
  clearTimeout(userCheckTimer);
  userCheckTimer = setTimeout(async () => {
    const el = $('#pf-user-status'); if (!el) return;
    if (!v) { el.textContent = ''; return; }
    const d = await api('/api/auth/username-available?username=' + encodeURIComponent(v)).catch(() => null);
    if (!d) return;
    el.innerHTML = d.available ? '<span class="lime">✅ Username available hai</span>' : `<span style="color:var(--red)">❌ ${esc(d.reason || 'Ye username taken hai')}</span>`;
  }, 350);
};
window.saveProfile = async (edit) => {
  try {
    const d = await post('/api/profile', {
      username: $('#pf-user').value.trim(), displayName: $('#pf-name').value.trim(), bio: $('#pf-bio').value.trim(),
      avatarEmoji: setupAvatar.emoji, avatarColor: setupAvatar.color, avatarImage: setupAvatar.image,
    });
    me = d.user; toast('Profile save ho gayi 👑'); edit ? showProfile() : showHome();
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
  setScreen('<div class="screen"><div class="empty"><span class="big">👑</span>Loading...</div></div>', 'home');
  const [convs, stats] = await Promise.all([api('/api/conversations'), api('/api/stats')]);
  const recent = convs.conversations;
  setScreen(`<div class="screen">
    <div class="topbar">
      <img src="/assets/logo.jpg" style="width:42px;height:42px;border-radius:13px;object-fit:cover">
      <h1 class="title">KING <span class="lime" style="font-style:italic">Chat</span></h1>
      <div class="spacer"></div>
      <button class="icon-btn" onclick="showSearch()">🔍</button>
      <button class="icon-btn" onclick="showNotifications()">🔔${stats.unreadNotifs ? `<span class="badge">${stats.unreadNotifs}</span>` : ''}</button>
      <button class="icon-btn" onclick="showSettings()">⚙️</button>
    </div>
    <div class="banner"><div style="flex:1"><h2>Welcome Back, ${esc(me.displayName || me.username)}! 👑</h2>
      <p class="muted small" style="margin-top:5px">Chat with your friends anytime, anywhere!</p></div>
      <img src="/assets/logo.jpg"></div>
    <div class="tiles">
      <div class="tile" onclick="showChats()"><span class="ic">💬</span>Chats</div>
      <div class="tile" onclick="showFriends()"><span class="ic">👥</span>Friends${stats.pendingRequests ? ` <span class="unread">${stats.pendingRequests}</span>` : ''}</div>
      <div class="tile" onclick="showGroups()"><span class="ic">👨‍👩‍👧‍👦</span>Groups</div>
      <div class="tile" onclick="showDiscover()"><span class="ic">🧭</span>Discover</div>
    </div>
    <div style="display:flex;align-items:center"><h2 class="sec" style="flex:1;margin:6px 0">Recent Chats</h2>
      <a href="#" onclick="showChats();return false" class="small">See All ›</a></div>
    ${recent.length ? recent.slice(0, 12).map(convRow).join('') : `<div class="empty"><span class="big">👑</span>Welcome to KING Chat!<br>Abhi koi chat nahi hai — 🔍 se dost ka username search karke friend request bhejo, ya + dabakar apna pehla group banao.</div>`}
  </div>`, 'home');
}
window.showHome = showHome;
function convRow(c) {
  const last = c.lastMessage;
  const preview = !last ? 'Chat shuru karo 👋' : last.type === 'text' || last.type === 'system' ? last.text : `📎 ${last.type}`;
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
  setScreen(`<div class="screen"><div class="topbar"><button class="icon-btn" onclick="showHome()">←</button><h1 class="title">Chats 💬</h1></div>
    ${d.conversations.length ? d.conversations.map(convRow).join('') : '<div class="empty"><span class="big">💬</span>Abhi koi chat nahi hai.<br>Friends tab se dost banao, phir yahan chat dikhegi.</div>'}
  </div>`, 'home');
}
window.showChats = showChats;
function showPlusMenu() {
  sheet(`<h2 class="sec" style="margin-top:0">Kya karna hai? 👑</h2>
    <div class="menu-item" onclick="closeSheet();showSearch()"><span class="ic">🔍</span>Add Friend / New Chat<span class="chev">›</span></div>
    <div class="menu-item" onclick="closeSheet();showCreateGroup()"><span class="ic">👨‍👩‍👧‍👦</span>Create Group<span class="chev">›</span></div>
    <div class="menu-item" onclick="closeSheet();showGroups()"><span class="ic">🌐</span>Join Public Group<span class="chev">›</span></div>
    <div class="menu-item" onclick="closeSheet();showFriends('requests')"><span class="ic">📩</span>Friend Requests<span class="chev">›</span></div>`);
}
window.showPlusMenu = showPlusMenu;

// ---------- Search / people ----------
function relationBtn(u) {
  if (u.relation === 'friends') return `<button class="btn sm" onclick="startDirect(${u.id})">Chat</button>`;
  if (u.relation === 'sent') return `<button class="btn ghost sm" disabled>Requested ✓</button>`;
  if (u.relation === 'incoming') return `<button class="btn sm" onclick="showFriends('requests')">Respond</button>`;
  if (u.relation === 'blocked') return `<button class="btn ghost sm" onclick="unblockUser(${u.id})">Unblock</button>`;
  return `<button class="btn sm" onclick="sendRequest(${u.id},this)">+ Add</button>`;
}
function userRow(u, extra = '') {
  return `<div class="row" style="cursor:default">${avatarHtml(u)}
    <div class="grow"><b>${esc(u.displayName || u.username)}</b> ${u.online ? '<span class="lime small">● online</span>' : ''}
    <div class="muted small ellipsis">@${esc(u.username)}${u.bio ? ' • ' + esc(u.bio) : ''}</div></div>${extra || relationBtn(u)}</div>`;
}
function showSearch() {
  stopPolling();
  setScreen(`<div class="screen"><div class="topbar"><button class="icon-btn" onclick="showHome()">←</button><h1 class="title">Find Friends 🔍</h1></div>
    <input id="search-q" placeholder="Dost ka username search karo..." oninput="doSearch(this.value)">
    <div id="search-results" style="margin-top:12px"><div class="empty"><span class="big">👥</span>Username type karo, dost mil jayega</div></div>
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
    el.innerHTML = d.users.length ? d.users.map((u) => userRow(u)).join('') : '<div class="empty">Koi user nahi mila 😅</div>';
  }, 250);
};
window.sendRequest = async (id, btn) => {
  try { await post('/api/friends/request', { userId: id }); toast('Friend request bhej di 👑'); if (btn) { btn.textContent = 'Requested ✓'; btn.disabled = true; } }
  catch (e) { toast(e.message); }
};
window.unblockUser = async (id) => { await post('/api/friends/block', { userId: id, unblock: true }); toast('Unblock ho gaya'); showSearch(); };
window.startDirect = async (id) => {
  try { const d = await post('/api/conversations/direct', { userId: id }); openChat(d.conversation.id); }
  catch (e) { toast(e.message); }
};

// ---------- Friends ----------
async function showFriends(tab = 'all') {
  stopPolling();
  setScreen('<div class="screen"><div class="empty">Loading...</div></div>', 'friends');
  const [f, r] = await Promise.all([api('/api/friends'), api('/api/friends/requests')]);
  let body = '';
  if (tab === 'all' || tab === 'online') {
    const list = tab === 'online' ? f.friends.filter((u) => u.online) : f.friends;
    body = list.length ? list.map((u) => userRow(u, `<button class="btn sm" onclick="startDirect(${u.id})">Chat</button>
      <button class="icon-btn" onclick="friendMenu(${u.id},'${esc(u.username)}')">⋮</button>`)).join('')
      : `<div class="empty"><span class="big">👥</span>${tab === 'online' ? 'Abhi koi dost online nahi hai' : 'Abhi koi friend nahi hai.<br>Search karke dost banao!'}</div>`;
  } else if (tab === 'requests') {
    body = `<h2 class="sec">Incoming Requests (${r.incoming.length})</h2>` +
      (r.incoming.length ? r.incoming.map((x) => `<div class="card" style="margin-bottom:10px">${userRow(x.user, '')}
        <p class="muted small">Wants to be your friend</p>
        <div style="display:flex;gap:10px;margin-top:12px">
        <button class="btn sm" style="flex:1;background:var(--blue);color:#fff" onclick="reqAction(${x.requestId},'accept')">Accept</button>
        <button class="btn ghost sm" style="flex:1" onclick="reqAction(${x.requestId},'decline')">Decline</button></div></div>`).join('')
        : '<div class="empty">Koi nayi request nahi hai</div>') +
      `<h2 class="sec">Sent Requests (${r.sent.length})</h2>` +
      (r.sent.length ? r.sent.map((x) => userRow(x.user, `<button class="btn ghost sm" onclick="reqAction(${x.requestId},'cancel')">Cancel</button>`)).join('')
        : '<p class="muted small">Koi sent request pending nahi hai</p>');
  }
  setScreen(`<div class="screen">
    <div class="topbar"><h1 class="title" style="flex:1">Friends</h1>
      <button class="icon-btn" onclick="showSearch()">🔍</button>
      <button class="icon-btn" onclick="showSearch()">➕</button></div>
    <div class="tabs">
      <button class="tab ${tab === 'all' ? 'active' : ''}" onclick="showFriends('all')">All</button>
      <button class="tab ${tab === 'online' ? 'active' : ''}" onclick="showFriends('online')">Online</button>
      <button class="tab ${tab === 'requests' ? 'active' : ''}" onclick="showFriends('requests')">Requests (${r.incoming.length})</button>
    </div>${body}</div>`, 'friends');
}
window.showFriends = showFriends;
window.reqAction = async (id, action) => {
  try { await post(`/api/friends/request/${id}/${action}`); toast(action === 'accept' ? 'Friend ban gaya 🎉' : 'Done'); showFriends('requests'); }
  catch (e) { toast(e.message); }
};
window.friendMenu = (id, username) => {
  sheet(`<h2 class="sec" style="margin-top:0">@${esc(username)}</h2>
    <div class="menu-item" onclick="closeSheet();startDirect(${id})"><span class="ic">💬</span>Chat karo</div>
    <div class="menu-item" onclick="removeFriend(${id})"><span class="ic">👋</span>Remove friend</div>
    <div class="menu-item" onclick="blockUser(${id})"><span class="ic">🚫</span><span style="color:var(--red)">Block user</span></div>`);
};
window.removeFriend = async (id) => { await post('/api/friends/remove', { userId: id }); closeSheet(); toast('Friend remove ho gaya'); showFriends(); };
window.blockUser = async (id) => { await post('/api/friends/block', { userId: id }); closeSheet(); toast('User block ho gaya 🚫'); showFriends(); };

// ---------- Groups / Discover ----------
async function showGroups(tab = 'popular', cat = 'All') {
  stopPolling();
  setScreen('<div class="screen"><div class="empty">Loading...</div></div>', 'discover');
  let groups = [];
  if (tab === 'mine') {
    const d = await api('/api/conversations');
    groups = d.conversations.filter((c) => c.type === 'group').map((c) => ({ ...c, joined: true }));
  } else {
    const d = await api('/api/groups?category=' + encodeURIComponent(cat));
    groups = d.groups;
  }
  setScreen(`<div class="screen">
    <div class="topbar"><button class="icon-btn" onclick="showHome()">←</button><h1 class="title" style="flex:1">Groups</h1>
      <button class="icon-btn" onclick="showCreateGroup()">➕</button></div>
    <div class="tabs">
      <button class="tab ${tab === 'popular' ? 'active' : ''}" onclick="showGroups('popular')">Popular</button>
      <button class="tab ${tab === 'mine' ? 'active' : ''}" onclick="showGroups('mine')">My Groups</button>
    </div>
    ${tab === 'popular' ? `<div class="chips" style="margin-bottom:14px">${CATEGORIES.map((c) => `<span class="chip ${cat === c ? 'active' : ''}" onclick="showGroups('popular','${c}')">${CAT_ICON[c]} ${c}</span>`).join('')}</div>` : ''}
    ${groups.length ? groups.map((g) => `<div class="row" onclick="openChat(${g.id})">
      <span class="avatar" style="background:linear-gradient(135deg,#168BFF,#0a0f1e);display:grid">${esc(g.avatarEmoji)}</span>
      <div class="grow"><b class="ellipsis">${esc(g.title)}</b>
      <div class="muted small ellipsis">${esc(g.category)} • ${g.memberCount} members${g.description ? ' • ' + esc(g.description) : ''}</div></div>
      ${g.joined ? '<button class="btn ghost sm" onclick="event.stopPropagation();openChat(' + g.id + ')">Open</button>'
        : `<button class="btn sm" style="background:var(--blue);color:#fff" onclick="event.stopPropagation();joinGroup(${g.id})">Join</button>`}
      ${g.unread ? `<span class="unread">${g.unread}</span>` : ''}</div>`).join('')
      : '<div class="empty"><span class="big">👨‍👩‍👧‍👦</span>Koi group nahi mila. Pehla group tum banao!</div>'}
    <div style="height:16px"></div><button class="btn" onclick="showCreateGroup()">+ Create New Group</button>
  </div>`, 'discover');
}
window.showGroups = showGroups;
window.joinGroup = async (id) => {
  try { await post(`/api/groups/${id}/join`); toast('Group join ho gaya 🎉'); openChat(id); }
  catch (e) { toast(e.message); }
};
function showCreateGroup() {
  stopPolling();
  setScreen(`<div class="screen no-nav">
    <div class="topbar"><button class="icon-btn" onclick="showGroups()">←</button><h1 class="title">Create Group 👑</h1></div>
    <label class="lbl">Group name</label><input id="g-name" placeholder="Mera Group">
    <label class="lbl">Category</label>
    <div class="chips" id="g-cats">${CATEGORIES.slice(1).map((c, i) => `<span class="chip ${i === 4 ? 'active' : ''}" data-cat="${c}" onclick="pickChip(this,'g-cats')">${CAT_ICON[c]} ${c}</span>`).join('')}</div>
    <label class="lbl">Group icon</label>
    <div class="emoji-grid">${'👑 🎮 ⛏️ 🌸 💻 🚀 ⭐ 🔥 🏆 🎵'.split(' ').map((e) => `<span onclick="document.getElementById('g-emoji').value='${e}';toast('Icon: ${e}')">${e}</span>`).join('')}</div>
    <input id="g-emoji" value="👑" style="margin-top:8px">
    <label class="lbl">Description</label><input id="g-desc" placeholder="Group ke baare me...">
    <div class="menu-item"><span class="ic">🌐</span>Public group (sab join kar sakte hain)
      <span class="switch on" id="g-public" onclick="this.classList.toggle('on')"></span></div>
    <div style="height:18px"></div>
    <button class="btn" onclick="doCreateGroup()">Create Group 👑</button>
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
    toast('Group ban gaya 🎉'); openChat(d.conversation.id);
  } catch (e) { toast(e.message); }
};
async function showDiscover() {
  stopPolling();
  const [g, p] = await Promise.all([api('/api/groups'), api('/api/discover/people')]);
  setScreen(`<div class="screen">
    <div class="topbar"><h1 class="title">Discover 🧭</h1></div>
    <h2 class="sec" style="margin-top:4px">Categories</h2>
    <div class="tiles" style="grid-template-columns:repeat(4,1fr)">
      ${CATEGORIES.slice(1).map((c) => `<div class="tile" onclick="showGroups('popular','${c}')"><span class="ic">${CAT_ICON[c]}</span>${c}</div>`).join('')}
    </div>
    <h2 class="sec">Popular Groups 🔥</h2>
    ${g.groups.length ? g.groups.slice(0, 6).map((x) => `<div class="row" onclick="openChat(${x.id})">
      <span class="avatar" style="background:linear-gradient(135deg,#168BFF,#0a0f1e);display:grid">${esc(x.avatarEmoji)}</span>
      <div class="grow"><b>${esc(x.title)}</b><div class="muted small">${x.memberCount} members • ${esc(x.category)}</div></div>
      ${x.joined ? '<span class="lime small">Joined ✓</span>' : `<button class="btn sm" style="background:var(--blue);color:#fff" onclick="event.stopPropagation();joinGroup(${x.id})">Join</button>`}</div>`).join('')
      : '<div class="empty"><span class="big">👨‍👩‍👧‍👦</span>Abhi koi public group nahi hai.<br>Category chuno aur pehla group tum banao!</div>'}
    <h2 class="sec">Suggested People 👥</h2>
    ${p.users.slice(0, 8).map((u) => userRow(u)).join('') || '<div class="empty"><span class="big">👥</span>Abhi koi aur user nahi hai.<br>Doston ko app ka link bhejo, wo Google se join karenge!</div>'}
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
  const sub = conv.type === 'group' ? `${conv.memberCount} members • ${esc(conv.category)}`
    : (conv.other?.online ? '🟢 online' : 'last seen ' + (conv.other?.lastSeen ? fmtTime(conv.other.lastSeen) : '—'));
  const av = conv.type === 'direct' && conv.other ? avatarHtml(conv.other, 'sm')
    : `<span class="avatar sm" style="background:linear-gradient(135deg,#168BFF,#0a0f1e);display:grid">${esc(conv.avatarEmoji)}</span>`;
  setScreen(`
    <div class="chat-head">
      <button class="icon-btn" onclick="showHome()">←</button>${av}
      <div style="flex:1;min-width:0"><b class="ellipsis" style="display:block">${esc(conv.title)}</b>
      <span class="small muted">${sub}</span></div>
      ${conv.type === 'group' ? `<button class="icon-btn" onclick="groupInfo(${conv.id})">ℹ️</button>` : ''}
    </div>
    <div class="messages" id="messages"><div class="empty">Loading...</div></div>
    <div class="typing" id="typing"></div>
    <div id="reply-bar"></div>
    <div class="composer">
      <button class="round-btn" onclick="showAttachSheet()">📎</button>
      <input id="msg-input" placeholder="Type a message..." autocomplete="off"
        onkeydown="if(event.key==='Enter')sendText()" oninput="sendTyping()">
      <button class="round-btn gif-btn" onclick="showGifPicker()" title="GIF bhejo">GIF</button>
      <button class="round-btn" onclick="showEmojiPicker()">😊</button>
      <button class="round-btn" id="mic-btn" onclick="toggleVoice()">🎤</button>
      <button class="send-btn" onclick="sendText()">➤</button>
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
    if (first) box.innerHTML = d.messages.length ? '' : '<div class="empty"><span class="big">👋</span>Pehla message bhejo!</div>';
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
  if (m.deleted) inner += '<span>🚫 Ye message delete ho gaya</span>';
  else if (m.type === 'sticker') inner += `<div class="sticker-big">${esc(m.text)}</div>`;
  else if ((m.type === 'image' || m.type === 'gif') && m.attachment) inner += `<img src="${m.attachment.url}" loading="lazy">${m.text ? `<div>${esc(m.text)}</div>` : ''}`;
  else if (m.type === 'video' && m.attachment) inner += `<video src="${m.attachment.url}" controls playsinline></video>${m.text ? `<div>${esc(m.text)}</div>` : ''}`;
  else if (m.type === 'audio' && m.attachment) inner += `<div>🎤 Voice / Audio</div><audio src="${m.attachment.url}" controls></audio>`;
  else if (m.type === 'file' && m.attachment) inner += `<div class="file-card"><span style="font-size:26px">📄</span><div style="flex:1;min-width:0"><b class="ellipsis" style="display:block">${esc(m.attachment.filename)}</b><span class="small">${(m.attachment.size / 1024).toFixed(1)} KB</span></div><a href="${m.attachment.url}" download style="font-size:20px">⬇️</a></div>${m.text ? `<div>${esc(m.text)}</div>` : ''}`;
  else if (m.type === 'location') inner += `<div>📍 <b>${esc(m.meta.label || 'Location')}</b><br><a href="https://maps.google.com/?q=${m.meta.lat},${m.meta.lng}" target="_blank" rel="noopener">Google Maps me kholo ›</a></div>`;
  else if (m.type === 'contact') inner += `<div class="file-card"><span style="font-size:26px">👤</span><div><b>${esc(m.meta.name)}</b><br><a href="tel:${esc(m.meta.phone)}">${esc(m.meta.phone)}</a></div></div>`;
  else if (m.type === 'poll') {
    inner += `<div>📊 <b>${esc(m.text)}</b></div>` + m.meta.options.map((o, i) => {
      const pct = m.meta.totalVotes ? Math.round((m.meta.counts[i] / m.meta.totalVotes) * 100) : 0;
      return `<div class="poll-opt" onclick="votePoll(${m.id},${i})"><div class="poll-bar" style="width:${pct}%"></div><span>${m.meta.myVote === i ? '✅ ' : ''}${esc(o)} — ${pct}% (${m.meta.counts[i]})</span></div>`;
    }).join('') + `<div class="small" style="margin-top:6px">${m.meta.totalVotes} votes</div>`;
  } else inner += `<div>${esc(m.text).replace(/\n/g, '<br>')}</div>`;
  const ticks = mine ? (m.readers > 0 ? ' <span style="color:#0b5cad;font-weight:900">✓✓</span>' : ' ✓') : '';
  inner += `<div class="meta">${fmtTime(m.createdAt)}${ticks}</div>`;
  return `<div class="msg ${mine ? 'mine' : ''} ${m.deleted ? 'deleted' : ''}" id="msg-${m.id}" onclick="msgMenu(${m.id},${mine},'${esc((m.text || m.type)).replace(/'/g, '')}')">${inner}</div>`;
}
window.msgMenu = (id, mine, text) => {
  if (event.target.closest('a,video,audio,.poll-opt')) return;
  sheet(`<h2 class="sec" style="margin-top:0">Message</h2>
    <div class="menu-item" onclick="setReply(${id},'${esc(text).slice(0, 60)}')"><span class="ic">↩️</span>Reply</div>
    <div class="menu-item" onclick="navigator.clipboard&&navigator.clipboard.writeText('${esc(text)}');closeSheet();toast('Copy ho gaya')"><span class="ic">📋</span>Copy</div>
    ${mine ? `<div class="menu-item" onclick="deleteMsg(${id})"><span class="ic">🗑️</span><span style="color:var(--red)">Delete for everyone</span></div>` : ''}`);
};
window.setReply = (id, text) => {
  replyTo = id; closeSheet();
  $('#reply-bar').innerHTML = `<div class="reply-bar">↩️ <span style="flex:1" class="ellipsis">${esc(text)}</span><button class="icon-btn" onclick="cancelReply()">✕</button></div>`;
  $('#msg-input')?.focus();
};
window.cancelReply = () => { replyTo = null; $('#reply-bar').innerHTML = ''; };
window.deleteMsg = async (id) => {
  await post(`/api/messages/${id}/delete`); closeSheet();
  const el = $('#msg-' + id); if (el) el.outerHTML = `<div class="msg ${el.classList.contains('mine') ? 'mine' : ''} deleted" id="msg-${id}">🚫 Ye message delete ho gaya</div>`;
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
    ['🖼️', 'Gallery', "pickFile('image/*','image')"], ['📷', 'Camera', "pickFile('image/*','image',true)"],
    ['🎬', 'Video', "pickFile('video/*','video')"], ['📄', 'Document', "pickFile('*/*','file')"],
    ['🎵', 'Audio', "pickFile('audio/*','audio')"], ['📍', 'Location', 'sendLocation()'],
    ['📁', 'File', "pickFile('*/*','file')"], ['👤', 'Contact', 'showContactForm()'],
    ['📊', 'Poll', 'showPollForm()'], ['🎞️', 'GIF', 'showGifPicker()'],
    ['👑', 'Stickers', 'showStickers()'], ['🎤', 'Voice Note', 'closeSheet();toggleVoice()'],
  ];
  sheet(`<div style="display:flex;align-items:center"><h2 class="sec" style="flex:1;margin:0">Send Media</h2>
    <button class="icon-btn" onclick="closeSheet()">✕</button></div>
    <div class="media-grid">${items.map(([ic, label, fn]) => `<div class="media-item" onclick="${fn}"><span class="ic">${ic}</span>${label}</div>`).join('')}</div>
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
    if (f.size > 15 * 1024 * 1024) return toast('File 15MB se badi hai 😅');
    closeSheet(); toast('Upload ho raha hai... ⏳');
    try {
      const data = await readFileB64(f);
      let t = type;
      if (f.type.startsWith('image/') && f.type !== 'image/gif') t = 'image';
      else if (f.type === 'image/gif') t = 'gif';
      else if (f.type.startsWith('video/')) t = 'video';
      else if (f.type.startsWith('audio/')) t = 'audio';
      await sendPayload({ type: t, text: '', file: data });
      toast('Bhej diya ✅');
    } catch (e) { toast(e.message); }
  };
  input.click();
};
window.sendLocation = () => {
  closeSheet();
  if (!navigator.geolocation) return toast('Is device me location support nahi hai');
  toast('Location le raha hai... 📍');
  navigator.geolocation.getCurrentPosition(
    async (pos) => { try { await sendPayload({ type: 'location', text: '', meta: { lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'My Location' } }); } catch (e) { toast(e.message); } },
    () => toast('Location permission nahi mili 😅'));
};
window.showContactForm = () => sheet(`<h2 class="sec" style="margin-top:0">👤 Contact bhejo</h2>
  <label class="lbl">Name</label><input id="ct-name" placeholder="Dost ka naam">
  <label class="lbl">Phone number</label><input id="ct-phone" placeholder="+91 98765 43210" inputmode="tel">
  <div style="height:16px"></div><button class="btn" onclick="sendContact()">Send Contact</button>`);
window.sendContact = async () => {
  try { await sendPayload({ type: 'contact', text: '', meta: { name: $('#ct-name').value, phone: $('#ct-phone').value } }); closeSheet(); }
  catch (e) { toast(e.message); }
};
window.showPollForm = () => sheet(`<h2 class="sec" style="margin-top:0">📊 Poll banao</h2>
  <label class="lbl">Question</label><input id="poll-q" placeholder="Aaj game khelein?">
  <label class="lbl">Option 1</label><input id="poll-1" placeholder="Haan 🔥">
  <label class="lbl">Option 2</label><input id="poll-2" placeholder="Kal pakka">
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
  sheet(`<div style="display:flex;align-items:center"><h2 class="sec" style="flex:1;margin:0">🎞️ GIF bhejo</h2>
    <button class="icon-btn" onclick="closeSheet()">✕</button></div>
    <input id="gif-search" placeholder="GIF search karo... (king, fire, dil)" style="margin-top:12px" oninput="renderGifs()">
    <div class="chips" style="margin-top:12px" id="gif-cats">
      ${['All', 'Reactions', 'Love', 'Party', 'Gaming'].map((c) => `<span class="chip ${gifCat === c ? 'active' : ''}" data-cat="${c}" onclick="pickGifCat('${c}')">${c}</span>`).join('')}
    </div>
    <div class="gif-grid" id="gif-grid"></div>
    <div style="height:16px"></div>
    <button class="btn ghost" onclick="pickFile('image/gif','gif')">📁 Apna GIF upload karo</button>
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
    : '<div class="empty" style="grid-column:1/-1">Is naam ka GIF nahi mila 😅<br>Apna GIF upload kar sakte ho 👇</div>';
};
window.sendGif = async (file) => {
  closeSheet(); toast('GIF bhej raha hai... 🎞️');
  try {
    const res = await fetch('/assets/gifs/' + file + '.gif');
    const blob = await res.blob();
    const f = new File([blob], file + '.gif', { type: 'image/gif' });
    const data = await readFileB64(f);
    await sendPayload({ type: 'gif', text: '', file: data });
  } catch (e) { toast(e.message); }
};
window.showStickers = () => sheet(`<h2 class="sec" style="margin-top:0">👑 Stickers</h2>
  <div class="emoji-grid" style="font-size:44px">${'👑 🔥 💎 🎮 ⛏️ 🚀 🏆 😂 😍 🤩 👍 🙏'.split(' ').map((e) => `<span onclick="sendSticker('${e}')">${e}</span>`).join('')}</div>`);
window.sendSticker = async (e) => { closeSheet(); try { await sendPayload({ type: 'sticker', text: e }); } catch (err) { toast(err.message); } };
window.showEmojiPicker = () => sheet(`<h2 class="sec" style="margin-top:0">😊 Emoji</h2>
  <div class="emoji-grid">${EMOJIS.map((e) => `<span onclick="insertEmoji('${e}')">${e}</span>`).join('')}</div>`);
window.insertEmoji = (e) => { const i = $('#msg-input'); if (i) { i.value += e; i.focus(); } closeSheet(); };
// Voice note via MediaRecorder
let recorder = null, recChunks = [];
window.toggleVoice = async () => {
  const btn = $('#mic-btn');
  if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined')
    return toast('Voice recording is browser me support nahi — Audio file bhejo 🎵');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recorder = new MediaRecorder(stream); recChunks = [];
    recorder.ondataavailable = (e) => recChunks.push(e.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      if (btn) btn.textContent = '🎤';
      const blob = new Blob(recChunks, { type: recorder.mimeType || 'audio/webm' });
      const file = new File([blob], 'voice-note.webm', { type: blob.type });
      try { const data = await readFileB64(file); await sendPayload({ type: 'audio', text: '', file: data }); toast('Voice note bhej diya 🎤'); }
      catch (e) { toast(e.message); }
    };
    recorder.start();
    if (btn) btn.textContent = '⏹️';
    toast('Recording... 🎤 rokne ke liye phir tap karo');
  } catch (e) { toast('Mic permission nahi mili 😅'); }
};
async function groupInfo(id) {
  const d = await api(`/api/groups/${id}/members`);
  sheet(`<h2 class="sec" style="margin-top:0">${esc(currentConv.title)} — ${d.members.length} members</h2>
    ${d.members.map((u) => userRow(u, u.role === 'admin' ? '<span class="lime small">👑 Admin</span>' : '')).join('')}
    <div style="height:14px"></div>
    <button class="btn danger" onclick="leaveGroup(${id})">Leave Group</button>`);
}
window.groupInfo = groupInfo;
window.leaveGroup = async (id) => { await post(`/api/groups/${id}/leave`); closeSheet(); toast('Group chhod diya'); showHome(); };

// ---------- Notifications / Profile / Settings ----------
async function showNotifications() {
  stopPolling();
  const d = await api('/api/notifications');
  setScreen(`<div class="screen"><div class="topbar"><button class="icon-btn" onclick="showHome()">←</button>
    <h1 class="title" style="flex:1">Notifications 🔔</h1></div>
    ${d.notifications.length ? d.notifications.map((n) => `<div class="card" style="margin-bottom:10px;${n.isRead ? 'opacity:.65' : 'border-color:rgba(165,255,0,.45)'}">
      <b>${esc(n.title)}</b><div class="muted small" style="margin-top:3px">${esc(n.body)}</div>
      <div class="muted small" style="margin-top:5px">${fmtTime(n.createdAt)}</div></div>`).join('')
      : '<div class="empty"><span class="big">🔔</span>Koi notification nahi hai</div>'}
  </div>`, 'home');
  post('/api/notifications/read').catch(() => {});
}
window.showNotifications = showNotifications;
async function showProfile() {
  stopPolling();
  const [stats, f] = await Promise.all([api('/api/stats'), api('/api/friends')]);
  setScreen(`<div class="screen">
    <div class="topbar"><h1 class="title" style="flex:1">My profile</h1>
      <button class="icon-btn" onclick="showNotifications()">🔔${stats.unreadNotifs ? `<span class="badge">${stats.unreadNotifs}</span>` : ''}</button>
      <button class="icon-btn" onclick="showSettings()">⚙️</button></div>
    <div class="center" style="margin:10px 0 18px">
      <div style="display:flex;justify-content:center">${avatarHtml(me, 'lg')}</div>
      <h2 style="margin-top:12px">${esc(me.displayName || me.username)} <span class="lime">✔</span></h2>
      <p class="muted">@${esc(me.username)}${me.bio ? ' • ' + esc(me.bio) : ''}</p>
      <p style="margin-top:8px"><b>${stats.friends}</b> <span class="muted">friends</span> &nbsp;•&nbsp; <b>${stats.groups}</b> <span class="muted">groups</span> &nbsp;•&nbsp; <b>${stats.chats}</b> <span class="muted">chats</span></p>
      <div style="height:14px"></div>
      <button class="btn" style="max-width:280px;margin:0 auto" onclick="showProfileSetup(true)">✏️ Edit Profile</button>
    </div>
    <div class="tabs">
      <button class="tab active" onclick="showChats()">💬 Feed / Chats</button>
      <button class="tab" onclick="showFriends('requests')">📩 Requests (${stats.pendingRequests})</button>
      <button class="tab" onclick="showGroups('mine')">👑 My Groups</button>
    </div>
    <h2 class="sec">Mere Friends</h2>
    ${f.friends.length ? f.friends.map((u) => userRow(u, `<button class="btn sm" onclick="startDirect(${u.id})">Chat</button>`)).join('')
      : '<div class="empty"><span class="big">👥</span>Abhi friends nahi hain</div>'}
  </div>`, 'profile');
}
window.showProfile = showProfile;
async function showSettings() {
  stopPolling();
  const stats = await api('/api/stats');
  setScreen(`<div class="screen">
    <div class="topbar"><button class="icon-btn" onclick="showProfile()">←</button><h1 class="title">Settings</h1></div>
    <div class="row" onclick="showProfileSetup(true)">${avatarHtml(me)}
      <div class="grow"><b>${esc(me.displayName || me.username)}</b>
      <div class="muted small">@${esc(me.username)}${me.email ? ' • ' + esc(me.email) : ''}</div></div><span class="chev muted">›</span></div>
    <div style="height:10px"></div>
    <div class="menu-item"><span class="ic">🔔</span>Notifications
      <span class="switch ${me.notifEnabled ? 'on' : ''}" onclick="toggleSetting('notif',this)"></span></div>
    <div class="menu-item" onclick="privacySheet()"><span class="ic">🛡️</span>Privacy &amp; Security
      <span class="muted small" style="margin-left:auto">${me.privacyMsg === 'everyone' ? 'Everyone message kar sakta hai' : 'Sirf friends message kar sakte hain'}</span><span class="chev">›</span></div>
    <div class="menu-item"><span class="ic">💾</span>Data &amp; Storage
      <span class="muted small" style="margin-left:auto">Meri uploads: ${(stats.storageBytes / 1024 / 1024).toFixed(2)} MB</span></div>
    <div class="menu-item"><span class="ic">${me.theme === 'light' ? '☀️' : '🌙'}</span>Appearance — ${me.theme === 'light' ? 'Light Mode' : 'Dark Mode'}
      <span class="switch ${me.theme !== 'light' ? 'on' : ''}" title="Dark mode on/off" onclick="toggleTheme(this)"></span></div>
    <p class="small muted" style="margin:-6px 6px 10px">Switch ON = Dark Mode 🌙 &nbsp;•&nbsp; OFF = Light Mode ☀️ (preference save ho jati hai)</p>
    ${me.isAdmin ? '<div class="menu-item" onclick="location.href=\'/admin.html\'"><span class="ic">👑</span>Owner Panel<span class="muted small" style="margin-left:auto">Users, stats, permissions</span><span class="chev">›</span></div>' : ''}
    <div class="menu-item" onclick="helpSheet()"><span class="ic">❓</span>Help &amp; Support<span class="chev">›</span></div>
    <div class="menu-item" onclick="aboutSheet()"><span class="ic">ℹ️</span>About App<span class="chev">›</span></div>
    <div style="height:22px"></div>
    <button class="btn danger" onclick="doLogout()">Log Out ⎋</button>
    <div style="height:12px"></div>
    <button class="btn ghost" style="color:var(--red)" onclick="deleteAccount()">Delete Account</button>
  </div>`, 'profile');
}
window.showSettings = showSettings;
window.toggleSetting = async (key, el) => {
  el.classList.toggle('on');
  const on = el.classList.contains('on');
  const d = await post('/api/settings', { notifEnabled: on });
  me = d.user; toast(on ? 'Notifications ON 🔔' : 'Notifications OFF 🔕');
};
window.toggleTheme = async (el) => {
  const theme = el.classList.contains('on') ? 'light' : 'dark';
  applyTheme(theme); // turant poori app badal jayegi
  try {
    const d = await post('/api/settings', { theme });
    me = d.user;
    toast(theme === 'light' ? 'Light Mode ON ☀️' : 'Dark Mode ON 🌙');
    showSettings();
  } catch (e) { toast(e.message); }
};
window.privacySheet = () => sheet(`<h2 class="sec" style="margin-top:0">🛡️ Privacy — mujhe kaun message kar sakta hai?</h2>
  <div class="menu-item" onclick="setPrivacy('friends')"><span class="ic">👥</span>Sirf friends ${me.privacyMsg === 'friends' ? '<span class="lime" style="margin-left:auto">✓</span>' : ''}</div>
  <div class="menu-item" onclick="setPrivacy('everyone')"><span class="ic">🌐</span>Everyone ${me.privacyMsg === 'everyone' ? '<span class="lime" style="margin-left:auto">✓</span>' : ''}</div>`);
window.setPrivacy = async (v) => { const d = await post('/api/settings', { privacyMsg: v }); me = d.user; closeSheet(); toast('Privacy save ho gayi 🛡️'); showSettings(); };
window.helpSheet = () => sheet(`<h2 class="sec" style="margin-top:0">❓ Help</h2>
  <p class="muted" style="line-height:1.7">• Friend add karne ke liye 🔍 search me username type karo.<br>
  • Chat me 📎 se photo, video, file, poll, location sab bhej sakte ho.<br>
  • Message par tap karke reply / delete kar sakte ho.<br>
  • Google login set karna hai to log out karke "Continue with Google" dabao — setup screen khulegi.<br>
  • Dost ko add karne ke liye uska exact username chahiye.</p>`);
window.aboutSheet = () => sheet(`<div class="center"><img src="/assets/logo.jpg" style="width:90px;height:90px;border-radius:24px;object-fit:cover">
  <h2 class="sec">KING Chat v1.2.0 👑</h2><p class="muted">Connect • Chat • Share<br>Doston ke liye premium chat app.</p></div>`);
window.doLogout = async () => { await post('/api/auth/logout'); try { if (window.KingChat && KingChat.clearSession) KingChat.clearSession(); } catch (_) {} me = null; stopPolling(); showAuth(); toast('Log out ho gaya 👋'); };
window.deleteAccount = () => sheet(`<h2 class="sec" style="margin-top:0;color:var(--red)">Delete Account?</h2>
  <p class="muted">Ye wapas nahi aayega. Pakka delete karna hai?</p>
  <div style="height:16px"></div><button class="btn danger" onclick="confirmDelete()">Haan, delete karo</button>
  <div style="height:10px"></div><button class="btn ghost" onclick="closeSheet()">Cancel</button>`);
window.confirmDelete = async () => { await post('/api/account/delete'); closeSheet(); me = null; showAuth(); toast('Account delete ho gaya'); };

// ---------- Boot ----------
(async function boot() {
  const params = new URLSearchParams(location.search);
  try { const cfg = await Promise.race([api('/api/config'), new Promise((_,rj)=>setTimeout(rj,6000))]); googleConfigured = cfg.googleConfigured; } catch (_) {}
  try { const d = await Promise.race([api('/api/auth/me'), new Promise((_,rj)=>setTimeout(rj,6000))]); me = d.user; saveSessionToken(d.sessionToken); } catch (_) { me = null; }
  setTimeout(() => {
    const sp = $('#splash'); if (sp) sp.remove();
    $('#app').hidden = false;
    if (params.get('google_error')) toast('Google login fail: ' + params.get('google_error'));
    if (params.get('google_setup') && !me) showGoogleSetup(); else if (me) afterLogin(); else showAuth();
  }, 1100);
})();
