/* CONTROLLER SUPPORT (rebuild list item 126), TEST COPY ONLY. An extra: the keyboard and mouse work exactly as before, and a controller joins in when you press any button on it.
   HOW: a button press is sent as the game's own key (Space, F, Q, V, E, Shift, P, Y...), so every rule about when something is allowed stays in one place, the game's key code. Only three things go in directly:
   the left stick (where you run and how fast, through moveInput and the same speed factor the camera uses), the right stick (S.yaw and S.pitch, like the mouse), and RT, which is the click (press and let go, so hold-to-throw works).
   While a controller is in use the mouse is not locked and its spot on the screen does not steer; touch the mouse or a key and it is the mouse again. Menus: the direction pad or left stick moves a gold ring, A picks, B goes back.
   Saves only its own two settings under a try key. For tests: PAD.live, PAD.buttons(), PAD.set(). */
(() => {
if (!/\/try\//.test(location.pathname) || typeof moveInput !== 'function' || !navigator.getGamepads) return;
const KEY = 'pocketreads-try.pad', q$ = s => document.querySelector(s), cl = (x, a, b) => Math.max(a, Math.min(b, x)), ROOT = document.documentElement;
const O = { look: 1, dead: 0.14 }; try { const v = JSON.parse(localStorage.getItem(KEY)) || {}; if (v.look >= 0.4 && v.look <= 2) O.look = v.look; } catch (e) {}
const LOOK = { yaw: 3.4, pitch: 1.9, pow: 1.9 }; /* radians a second with the stick all the way over; pow: small moves of the stick are finer */
const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, BACK = 8, START = 9, L3 = 10, R3 = 11, UP = 12, DN = 13, LF = 14, RG = 15;
const NAME = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '▲', '▼', '◀', '▶'], ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '▲', '▼', '◀', '▶'] };
let live = false, kind = 'xbox', prev = [], stick = null, held = {}, last = 0, seen = false, focusEl = null, rtDown = false, own = false;
const nm = i => NAME[kind][i], playing = () => S.state === 'live' && !S.paused, room = () => !!document.getElementById('hlRoom') || typeof TW !== 'undefined' && TW.on, SU = () => window.SETUPF || {};

/* ---------- reading it ---------- */
const down = (g, i) => { const b = g.buttons[i]; return !!b && (b.pressed || b.value > 0.45); };
function round(x, y) { const m = Math.hypot(x, y); if (m < O.dead) return null; const k = Math.min(1, (m - O.dead) / (0.95 - O.dead)); return { x: x / m, y: y / m, k }; } /* the middle is quiet, the edge is full */
function find() { const L = navigator.getGamepads() || []; let g0 = null; for (const g of L) if (g && g.connected !== false && g.buttons.length >= 10 && g.axes.length >= 4) { if (!g0 || g.timestamp > g0.timestamp) g0 = g; } return g0; }
function poll(now) {
  const dt = cl((now - last) / 1000, 0, 0.05); last = now; const g = find();
  if (!g) { if (seen) { seen = false; if (live) { if (playing()) showPause(); off(); toast('Controller lost. The keyboard and mouse still work.'); } } return; } seen = true;
  if (!document.hasFocus()) { if (live) letAll(); return; }
  const now1 = g.buttons.map((_, i) => down(g, i)), L = round(g.axes[0], g.axes[1]), R = round(g.axes[2], g.axes[3]); if (!live) { if (now1.some((d, i) => d && !prev[i]) || L && L.k > 0.5) { prev = now1; kind = /sony|dualsense|dualshock|playstation|054c/i.test(g.id) ? 'ps' : 'xbox'; on(); } else prev = now1; return; } /* the press that wakes it does nothing else */
  sticks(L, R, dt); now1.forEach((d, i) => { if (d && !prev[i]) { held[i] = now + 380; press(i); } else if (!d && prev[i]) { delete held[i]; release(i); } else if (d && i >= UP && held[i] && now > held[i]) { held[i] = now + 110; press(i, true); } }); prev = now1; }
function on() { live = true; ROOT.classList.add('pad'); if (document.pointerLockElement) { own = true; document.exitPointerLock(); own = false; if (S.state === 'live') { S.paused = false; q$('#pause').hidden = true; } } hints(); toast('Controller on. All its buttons are under Keys.'); }
function off() { live = false; letAll(); ROOT.classList.remove('pad'); ring(null); hints(); }
function letAll() { stick = null; KEYS.w = KEYS.a = KEYS.s = KEYS.d = false; if (rtDown) { rtDown = false; if (window.HOLDT && HOLDT.on) HOLDT.up(); } S.dragging = false; }
for (const ev of ['mousedown', 'keydown']) addEventListener(ev, e => { if (live && e.isTrusted) back(); }, true); let mv = 0;
addEventListener('mousemove', e => { if (!live || !e.isTrusted) return; mv += Math.abs(e.movementX) + Math.abs(e.movementY); if (mv > 60) back(); }, true);
function back() { off(); mv = 0; if (playing() && settings.aim === 'look' && !S.lockFailed && !document.pointerLockElement) showPause(); }

/* ---------- the sticks ---------- */
let rep = 0;
function sticks(L, R, dt) {
  mv = Math.max(0, mv - dt * 30); stick = L; const go = playing(); KEYS.w = go && !!L && L.y < -0.38; KEYS.s = go && !!L && L.y > 0.38; KEYS.a = go && !!L && L.x < -0.38; KEYS.d = go && !!L && L.x > 0.38; /* (the juke reads its side from these) */
  if (SU().shown && SU().pad) { SU().pad(L, R, dt); return; }
  if (R) { const v = Math.pow(R.k, LOOK.pow) * O.look * dt, dx = R.x * v * LOOK.yaw, dy = R.y * v * LOOK.pitch * (settings.invertY ? -1 : 1);
    if (go) { S.yaw = angDiff(S.yaw - dx, 0); S.pitch = cl(S.pitch - dy, -LOOK_MAX, LOOK_MAX); }
    else if (S.state === 'presnap' && !menu()) { if (S.presnapView === 'sky') { S.orbit.az = angDiff(S.orbit.az - dx, 0); S.orbit.el = cl(S.orbit.el + dy, 0.12, 1.55); } else { S.dragging = true; S.lookBack = true; S.yaw = angDiff(S.yaw - dx, 0); S.pitch = cl(S.pitch - dy, -LOOK_MAX, LOOK_MAX); } }
    else if (S.state === 'replay') { if (RP.free) { RP.free.yaw -= dx; RP.free.pitch = cl(RP.free.pitch - dy, -1.4, 1.4); } else { RP.lookYaw = RP.cam === 'behind' || RP.cam === 'ball' ? RP.lookYaw - dx : cl(RP.lookYaw - dx, -1.2, 1.2); RP.lookPitch = cl(RP.lookPitch - dy, -0.8, 0.8); } }
    else { const sc = scroller(); if (sc) sc.scrollTop += R.y * R.k * 900 * dt; } }
  else if (S.state === 'presnap' && S.dragging && live) S.dragging = false;
  if (!go && L && L.k > 0.5 && (S.state !== 'replay' || menuOver())) { rep -= dt; if (rep <= 0) { rep = 0.22; const h = Math.abs(L.x) > Math.abs(L.y); press(h ? (L.x > 0 ? RG : LF) : L.y > 0 ? DN : UP, true); } } else rep = 0; }
const mi0 = moveInput;
moveInput = function () { const r = mi0.apply(this, arguments); if (!live || !stick || PRE.stepping || S.planning || !playing() || S.phase === 'over' || S.flea && !S.flea.back) return r;
  return { f: Math.abs(stick.y) < 0.34 ? 0 : -stick.y, s: Math.abs(stick.x) < 0.12 ? 0 : stick.x }; }; /* nearly straight sideways is a slide, as with A and D */
if (window.BODY && BODY.runK) { const k0 = BODY.runK; BODY.runK = function () { return k0.apply(this, arguments) * (live && stick && playing() ? cl(0.25 + 0.75 * stick.k, 0.25, 1) : 1); }; } /* a light push walks, all the way over is his full speed, never more */

/* ---------- the mouse lock is not needed ---------- */
const rl0 = requestLock; requestLock = function () { if (!live) return rl0.apply(this, arguments); S.paused = false; q$('#pause').hidden = true; };
const bl0 = beginLive, sp0 = showPause; let begin = false;
beginLive = function () { begin = live; try { return bl0.apply(this, arguments); } finally { begin = false; } };
showPause = function () { if (begin || own) return; return sp0.apply(this, arguments); };
const uc0 = updateCamera; updateCamera = function () { if (!live) return uc0.apply(this, arguments); const a = settings.aim, f = S.lockFailed; settings.aim = 'look'; S.lockFailed = false; try { return uc0.apply(this, arguments); } finally { settings.aim = a; S.lockFailed = f; } };

/* ---------- the buttons ---------- */
const CODE = { ' ': 'Space', escape: 'Escape', enter: 'Enter', shift: 'ShiftLeft' };
function key(k) { const key1 = { escape: 'Escape', enter: 'Enter', shift: 'Shift', left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' }[k] || k, t = document.activeElement && document.activeElement !== document.body && k !== ' ' ? document.activeElement : (canvas || document.body); for (const ty of ['keydown', 'keyup']) t.dispatchEvent(new KeyboardEvent(ty, { key: key1, code: CODE[k] || '', bubbles: true, cancelable: true })); }
const PLAY = { [RB]: ' ', [LB]: 'f', [X]: 'q', [Y]: 'v', [B]: 'e', [LT]: 'shift', [UP]: '1', [DN]: '2', [START]: 'escape' };
const LINE = { [A]: ' ', [B]: 'v', [Y]: 'p', [X]: 'y', [LB]: '4', [RB]: 'l', [LT]: 'n', [RT]: '5', [UP]: '3', [DN]: 'r', [LF]: 'c', [RG]: 'x', [BACK]: 'h', [START]: 'm', [L3]: 't' };
function press(i, again) {
  if (SU().shown && SU().padKey && SU().padKey(i, again)) return;
  if (S.state === 'live' && !S.paused) { if (again) return; if (i === RT) { if (S.crossed) return; rtDown = true; if (window.HOLDT && HOLDT.mode !== 'off') HOLDT.press(); else throwNow('normal'); return; } if (i === A) { if (S.crossed) throwNow('normal'); return; } if (i === R3) { nlLock(); return; } if (PLAY[i]) key(PLAY[i]); return; }
  if (S.state === 'presnap' && !menu()) { if (!again && LINE[i]) key(LINE[i]); return; }
  /* a menu, a card or a room */
  if (i >= UP && i <= RG) { const d = [[0, -1], [0, 1], [-1, 0], [1, 0]][i - UP]; if (focusEl && focusEl.isConnected && tune(d)) return; if (room() && !(focusEl && focusEl.isConnected) && d[0] && !drawerKind) { key(d[0] > 0 ? 'right' : 'left'); return; } nav(d); return; }
  if (again) return;
  if (i === A) { if (focusEl && focusEl.isConnected && seenAt(focusEl)) pick(focusEl); else if (room()) key('enter'); else key(' '); return; }
  if (i === B) { ring(null); key('escape'); return; }
  if (i === START) { if (!q$('#pause').hidden) resume(); else key(' '); return; }
  if (S.state === 'result' && SU().on) { const k = { [X]: 'e', [Y]: 'h', [RB]: 'n' }[i]; if (k) key(k); return; }
  if (S.state === 'result') { if (i === X) key('r'); else if (i === Y) key('h'); return; }
  if (S.state === 'replay') { if (i === X) key('f'); else if (i === Y) key('v'); return; } if (i === Y && PB.open) key('o'); }
function release(i) { if (i === RT && rtDown) { rtDown = false; if (window.HOLDT && HOLDT.on) HOLDT.up(); } }
function pick(el) { if (el.tagName === 'SELECT') { el.selectedIndex = (el.selectedIndex + 1) % el.options.length; el.dispatchEvent(new Event('change', { bubbles: true })); return; } const c = el.matches('.pcard.sel') && PB.open; el.click(); if (c) { ring(null); callSelected(); } else requestAnimationFrame(() => { if (!el.isConnected || !seenAt(el)) { const id = el.id, tx = el.textContent, n = els().find(q => id ? q.id === id : q.textContent === tx); ring(n || null); } }); }
function tune(d) { const el = focusEl; if (el.tagName === 'INPUT' && el.type === 'range' && d[0]) { d[0] > 0 ? el.stepUp() : el.stepDown(); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; } return false; }

/* ---------- moving around menus: the nearest thing you can press in that direction, on whatever is on top ---------- */
const hid = s => { const e = q$(s); return !e || e.hidden; };
const menuOver = () => !hid('#pause') || !hid('#leaveDlg') || !!drawerKind || !hid('#gameDlg');
function menu() { return PB.open || menuOver() || S.state === 'result' || S.state === 'dead' || S.paused || room() || !hid('#recap') || !hid('#tmEnd') || typeof AUD !== 'undefined' && AUD.open || typeof MO !== 'undefined' && MO.open || typeof HE !== 'undefined' && HE.open || SU().shown || !!q$('#feelCard.on'); }
const SEL = 'button,a[href],select,input:not([type=hidden]),[role=button],[role=tab],[tabindex="0"]:not(canvas),.pcard,.clipcard,.acard';
function clip(el) { let r = el.getBoundingClientRect(); if (r.width < 6 || r.height < 6) return null; for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p); if (/auto|scroll/.test(o.overflowY + o.overflowX)) return { r, sc: p, box: p.getBoundingClientRect() }; } return { r, sc: null }; }
const top1 = (x, y, el) => { if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return false; const t = document.elementFromPoint(x, y); return !!t && (t === el || el.contains(t) || t.contains(el) && !!t.closest(SEL)); };
function seenAt(el) { const c = clip(el); if (!c || el.disabled || getComputedStyle(el).visibility === 'hidden') return false; const x = c.r.left + c.r.width / 2, y = c.r.top + c.r.height / 2; if (top1(x, y, el) || top1(c.r.left + 8, c.r.top + 8, el)) return true;
  if (c.sc && (y < c.box.top || y > c.box.bottom || x < c.box.left || x > c.box.right)) { const t = document.elementFromPoint(cl((c.box.left + c.box.right) / 2, 1, innerWidth - 2), cl((c.box.top + c.box.bottom) / 2, 1, innerHeight - 2)); return !!t && (c.sc === t || c.sc.contains(t)); } return false; } /* scrolled out of sight counts, if the list it is in is the one on top */
const els = () => [...document.querySelectorAll(SEL)].filter(e => !e.parentElement.closest('button,.pcard') && seenAt(e));
function nav(d) { const L = els(); if (!L.length) return; const cur = focusEl && focusEl.isConnected && L.includes(focusEl) ? focusEl.getBoundingClientRect() : null; if (!cur) { const first = L.find(e => e.matches('.primary,.on,.sel,.cur')) || L[0]; ring(first); return; }
  const cx = cur.left + cur.width / 2, cy = cur.top + cur.height / 2; let best = null, bs = 1e9; for (const e of L) { if (e === focusEl) continue; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const ahead = d[0] ? (d[0] > 0 ? r.left - cur.right : cur.left - r.right) : d[1] > 0 ? r.top - cur.bottom : cur.top - r.bottom, past = d[0] ? (x - cx) * d[0] : (y - cy) * d[1]; if (past < 4 || ahead < -Math.min(d[0] ? r.width : r.height, d[0] ? cur.width : cur.height) * 0.5) continue;
    const gap = d[0] ? Math.max(0, r.top - cur.bottom, cur.top - r.bottom) : Math.max(0, r.left - cur.right, cur.left - r.right), sk = d[0] ? Math.abs(y - cy) : Math.abs(x - cx), sc = Math.max(0, ahead) + gap * 3 + sk * 0.25; if (sc < bs) { bs = sc; best = e; } }
  if (best) ring(best); }
function ring(el) { if (focusEl) focusEl.classList.remove('padF'); focusEl = el || null; if (el) { el.classList.add('padF'); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); try { el.focus({ preventScroll: true }); } catch (e) {} } }
function scroller() { let e = focusEl || q$('#drawerBody'); for (; e && e !== document.body; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e; const d = q$('#drawerBody'); return drawerKind && d ? d : null; }

/* ---------- the names on the screen: the key labels show the button instead while a controller is in use ---------- */
const LAB = { throwToggle: { Click: RT, Space: RB, F: LB, Q: X }, runToggle: { Click: A, Q: X, Space: RB, V: Y, E: B, F: LB }, lineCtl: { P: Y, Y: X, N: LT, 4: LB, 5: RT }, actions: { M: START, R: DN, H: BACK }, bSnap: { Space: A }, result: { Space: A, R: X, H: Y }, sfCard: { Space: A, N: RB, E: X, H: Y, Esc: B }, sfEd: { Space: START, Esc: B } };
const ANY = { Space: A, Esc: B };
function hints() { document.querySelectorAll('kbd').forEach(k => { let i = null; if (live) { const box = k.closest('#throwToggle,#runToggle,#lineCtl,#actions,#bSnap,#result,#sfCard,#sfEd'), m = box ? LAB[box.id] : k.closest('#drawer') ? {} : ANY; i = m[k.textContent.trim()]; } if (i != null) { if (k.dataset.pad !== nm(i)) k.dataset.pad = nm(i); } else if (k.dataset.pad) delete k.dataset.pad; });
  const t = q$('#throwToggle .k'); if (t) { if (live) t.dataset.pad = nm(LT) + ': pump fake · ' + nm(Y) + ': jump pass'; else delete t.dataset.pad; } }
setInterval(() => { if (live) { hints(); if (focusEl && (!focusEl.isConnected || playing())) ring(null); } }, 250);
const LIST = () => [['grp', 'Controller: before the snap'], [nm(A), 'QB view, then snap'], [nm(Y), 'Plays'], [nm(X), 'Hot route'], [nm(LB), 'Read the defense'], [nm(RB), 'Audible'], [nm(LT), 'Motion'], [nm(RT), 'Hard count'], ['▲', 'Call the Mike'], ['▼', 'Redo the last play'], ['◀', 'New defense (practice)'], [nm(START), 'Main menu'],
  ['grp', 'Controller: in the pocket'], ['Left stick', 'Move. A light push walks'], ['Right stick', 'Look and aim'], [nm(RT), 'Throw (hold it if hold-to-throw is on)'], [nm(RB), 'Bullet'], [nm(LB), 'Touch pass'], [nm(X), 'Sidearm'], [nm(Y), 'Jump pass'], [nm(LT), 'Pump fake'], [nm(R3), 'No-look: lock your eyes'],
  ['grp', 'Controller: running'], [nm(A), 'Juke. The left stick picks the side'], [nm(X), 'Spin'], [nm(RB), 'Truck'], [nm(Y), 'Hurdle'], [nm(LB), 'Dive'], [nm(B), 'Slide'], ['▼', 'Front flip near the goal line'],
  ['grp', 'Controller: menus'], ['▲ ▼ ◀ ▶', 'Move the gold ring'], [nm(A), 'Pick'], [nm(B), 'Back'], [nm(START), 'Pause in a play, resume, next']];
const od0 = openDrawer; openDrawer = function (k) { const r = od0.apply(this, arguments); if (k === 'keys') { const b = q$('#drawerBody'), g = seen ? find() : null; if (g && !live) kind = /sony|dualsense|dualshock|playstation|054c/i.test(g.id) ? 'ps' : 'xbox'; const d = document.createElement('div'); d.className = 'keys padKeys'; d.innerHTML = '<div class="grp">Controller</div><div class="padL">' + (g ? 'Connected. Press any button on it to use it.' : 'Plug one in or pair it, then press any button on it.') + '</div><label class="padL">Right stick speed <input type="range" min="0.4" max="2" step="0.1" value="' + O.look + '"><b>' + O.look.toFixed(1) + '</b></label>' + LIST().map(([a, t]) => a === 'grp' ? '<div class="grp">' + esc(t) + '</div>' : '<span><kbd>' + esc(a) + '</kbd></span><span>' + esc(t) + '</span>').join('');
  b.appendChild(d); d.querySelector('input').oninput = e => { O.look = +e.target.value; e.target.nextElementSibling.textContent = O.look.toFixed(1); try { localStorage.setItem(KEY, JSON.stringify({ look: O.look })); } catch (e2) {} }; } return r; };
{ const s = document.createElement('style'); s.textContent = '.pad kbd[data-pad],.pad .k[data-pad]{font-size:0!important}.pad kbd[data-pad]::after{content:attr(data-pad);font-size:13px;font-weight:800}.pad .k[data-pad]::after{content:attr(data-pad);font-size:13px}.pad .padF{outline:3px solid var(--gold)!important;outline-offset:3px!important}.pad canvas{cursor:none!important}.padKeys .padL{grid-column:1/-1;display:flex;align-items:center;gap:12px;font-size:15px}.padKeys input{flex:1;accent-color:var(--gold)}.padKeys{margin-top:18px}'; document.head.appendChild(s); }
const f0 = frame; frame = function (now) { try { poll(now); } catch (e) { reportErr(e); } return f0.apply(this, arguments); }; for (const n of Object.keys(f0)) frame[n] = f0[n];
for (const n of ['ps', 'mc', 'sc']) Object.defineProperty(frame, n, { get: () => f0[n], set: v => { f0[n] = v; }, configurable: true });
window.PAD = { get live() { return live; }, get stick() { return stick; }, get ring() { return focusEl; }, names: () => NAME[kind].slice(), buttons: LIST, O, off };
})();
