/* HOLD TO THROW, TRY PAGE ONLY. The left button is the throwing arm: look where you want it, hold for how hard, let go to throw.
   WHERE = the spot today's normal throw would reach for this aim (the ring on the grass), read when you let go. HOW = how long you held: the same spot, on a softer or a flatter path.
   Two versions to compare, and today's click: 'safe' (a quick click is today's normal throw, holding adds speed up to a bullet), 'his' (a quick click is a soft high ball, about 1/4 s is normal, a full hold is a bullet).
   Space, F, Q, V, right click, voice calls and the arm reader never come through here, and past the line a click is still a juke on the press.
   Nothing about the flight, the accuracy rules, the rush or the catch is changed: a throw still leaves through requestThrow, S.pending and releaseBall. */
(() => {
const TRY = /\/try\//.test(location.pathname); if (!TRY && !/\/phone\//.test(location.pathname) || typeof requestThrow !== 'function' || typeof releaseBall !== 'function') return;
const KEY = 'pocketreads-try.hold', NAMES = { off: 'Today', safe: 'Safe', his: 'Like his' }, ORDER = ['off', 'safe', 'his'];
const C = { tap: 0.15, tapHis: 0.1, full: 0.36, lift: 14 * DEG, liftMax: 46 * DEG, whip: 0.05, hop: 0.8, carry: 0.55 }; /* seconds held: a quick click ends at tap, full power at full. lift = how much higher the softest ball goes than a normal one. whip = arm coming forward after a throw that was held past the normal release. carry = top speed with the ball up (the same as today's wind-up) */
let mode = 'safe', H = null, B = null, MB = { down: false, want: 0 }, draw = null, hopT = -9;
if (!TRY) mode = 'off'; else try { const v = localStorage.getItem(KEY); if (NAMES[v]) mode = v; } catch (e) {}

/* ---------- how hard: -1 = the soft high ball, 0 = today's normal, 1 = the bullet ---------- */
function power(held) {
  if (mode === 'his') { const s = 2 * clamp((held - C.tapHis) / (C.full - C.tapHis), 0, 1) - 1; return Math.sign(s) * Math.pow(Math.abs(s), 1.4); } /* (a little flat in the middle, so a normal throw is easy to hit) */
  return clamp((held - C.tap) / (C.full - C.tap), 0, 1);
}
/* ---------- the same spot on another path ---------- */
const lv0 = launchVel, OFF = { r: { active: false }, m: 0 }, INH = () => CONFIG.qbMove.inherit;
function fly(hp, v) { /* where and when the ball comes down through chest height, to the inch (the game's own flight step) */
  const b = { x: hp.x, y: hp.y, z: hp.z, vx: v.vx, vy: v.vy, vz: v.vz }, h = 1 / 90, Y = CONFIG.players.chest; let t = 0;
  while (t < 6) { const x = b.x, y = b.y, z = b.z; ballStep(b, h); if (b.vy < 0 && b.y <= Y) { const k = y > Y ? (y - Y) / (y - b.y) : 0; return { x: x + (b.x - x) * k, z: z + (b.z - z) * k, t: t + h * k }; } t += h; }
  return { x: b.x, z: b.z, t }; }
const vec = (yaw, el, v) => ({ vx: v * Math.cos(el) * Math.sin(yaw) + qbP.vx * INH(), vy: v * Math.sin(el), vz: v * Math.cos(el) * Math.cos(yaw) + qbP.vz * INH() });
const own = v => { const x = v.vx - qbP.vx * INH(), z = v.vz - qbP.vz * INH(), n = Math.hypot(x, v.vy, z) || 1; return { n, el: Math.asin(clamp(v.vy / n, -1, 1)), yaw: Math.atan2(x, z) }; }; /* the arm's part of a velocity, without what the run adds */
const look = (yaw, p) => ({ x: Math.sin(yaw) * Math.cos(p), y: Math.sin(p), z: Math.cos(yaw) * Math.cos(p) });
function plan(dir, pick, s, o2) { /* o2, from the phone: mv = how fast the man he leads is moving, all = work out the normal throw too */
  const base = lv0(dir, 'normal', false, pick), hot = launchVel.hot, hp = handPos(), at = fly(hp, base), o = own(base), r = hot && hot.w > 0 ? hot.r : null;
  const mv = o2 && o2.mv; if (Math.abs(s) < 0.02 && !(o2 && o2.all)) return null; /* today's normal throw, untouched */
  const to = t => mv ? { x: at.x + mv.x * (t - at.t), z: at.z + mv.z * (t - at.t) } : r ? { x: at.x + r.vx * hot.w * (t - at.t), z: at.z + r.vz * hot.w * (t - at.t) } : at; /* a man close by whom the game already leads: a harder ball meets him sooner, a softer one later */
  let yaw = o.yaw, el = o.el, v = o.n, c = at;
  const bull = s > 0 ? own(lv0(look(o.yaw, 5 * DEG), 'bullet', false, OFF)).n : 0;
  if (s > 0) v = lerp(o.n, Math.max(o.n, bull), s); else el = lerp(o.el, Math.max(o.el, Math.min(o.el + C.lift, C.liftMax)), -s);
  let lo = s > 0 ? -0.6 : 5, hi = s > 0 ? Math.max(o.el, -0.55) + 0.12 : Math.max(o.n, bull) + 6, q = s > 0 ? el : v, ql = null, dl = 0; /* s > 0: the speed is set, find the angle. s < 0: the angle is set, find the speed */
  for (let i = 0; i < 14; i++) {
    c = fly(hp, s > 0 ? vec(yaw, q, v) : vec(yaw, el, q)); const T = to(c.t), D = Math.hypot(T.x - hp.x, T.z - hp.z), d = Math.hypot(c.x - hp.x, c.z - hp.z), e = d - D;
    yaw += angDiff(Math.atan2(T.x - hp.x, T.z - hp.z), Math.atan2(c.x - hp.x, c.z - hp.z)); if (Math.abs(e) < 0.03 && i > 1) break;
    if (e < 0) lo = q; else hi = q; let n = ql != null && Math.abs(e - dl) > 1e-4 ? q - e * (q - ql) / (e - dl) : NaN; ql = q; dl = e; q = n > lo && n < hi ? n : (lo + hi) / 2;
  }
  if (s > 0) el = q; else v = q;
  const type = s > 0.5 && el < 10.5 * DEG ? 'bullet' : s < -0.4 && Math.hypot(at.x - hp.x, at.z - hp.z) < 35 ? 'touch' : 'normal'; /* the name on the card, the trail and the accuracy oval: the nearest of the throws he knows */
  /* the game's own launchVel has to come out at that angle and speed, so its accuracy rules run on this throw like on any other */
  let p = el - CONFIG.throwTypes[type].loft * DEG, w = yaw, g = null; for (let i = 0; i < 4; i++) { g = own(lv0(look(w, p), type, false, OFF)); p += el - g.el; w += angDiff(yaw, g.yaw); }
  g = own(lv0(look(w, p), type, false, OFF)); const d3 = look(w, p);
  return { s, type, dir: d3, k: v / g.n, v: vec(yaw, el, v), spot: { x: c.x, z: c.z }, t: c.t, hot, off: type === 'normal' && s > 0 ? 1 + 0.1 * s : 1, el: el / DEG, spd: v }; /* off: a full-effort ball too long to be called a bullet misses a bullet's 10% more */
}
launchVel = function (dir, type, spread, pick) {
  const P = pick && pick.hold ? pick.hold : draw && pick === undefined && spread !== true ? draw : null; if (!P) return lv0.apply(this, arguments);
  const v = lv0(P.dir, P.type, spread, OFF), I = INH(), ix = qbP.vx * I, iz = qbP.vz * I; launchVel.hot = P.hot;
  v.vx = ix + (v.vx - ix) * P.k; v.vy *= P.k; v.vz = iz + (v.vz - iz) * P.k;
  if (spread && P.off !== 1) { if (launchVel.sig) { launchVel.sig.lat *= P.off; launchVel.sig.lon *= P.off; } if (spread === true) { const c = lv0(P.dir, P.type, false, OFF); launchVel.hot = P.hot; const cx = ix + (c.vx - ix) * P.k, cy = c.vy * P.k, cz = iz + (c.vz - iz) * P.k; v.vx = cx + (v.vx - cx) * P.off; v.vy = cy + (v.vy - cy) * P.off; v.vz = cz + (v.vz - cz) * P.off; } }
  return v;
};
for (const k of ['hot', 'bal', 'sig', 'rv']) Object.defineProperty(launchVel, k, { get: () => lv0[k], set: x => { lv0[k] = x; }, configurable: true }); /* the game reads these off its own name */

/* ---------- press, hold, let go ---------- */
const now = () => S.t, ready = () => S.state === 'live' && S.phase === 'pre' && !S.crossed && !S.paused && !S.fall && !S.qbSlide && !S.qbDive;
function press() { /* every rule about when you can throw is requestThrow's own */
  const was = S.pending; requestThrow(); const p = S.pending; if (!p || p === was) return; S.pending = null; H = { t0: now(), rel: p.at - now(), p }; if (!MB.down) letGo(); }
function letGo() {
  const h = H; H = null; if (!h || !ready() || S.pending) return; const held = now() - h.t0, s = power(held), d = aimDir(), p = h.p;
  p.dir = { x: d.x, y: d.y, z: d.z }; p.hot = quickPick(d); p.type = 'normal'; p.at = Math.max(h.t0 + h.rel, S.plantLock > S.t ? S.plantLock + h.rel : 0, held > h.rel ? now() + C.whip : 0); p.hold = { s, t0: h.t0, up: now(), rel: h.rel }; S.pending = p;
  if (s > C.hop && Math.hypot(qbP.vx, qbP.vz) < 1.5) hopT = now(); }
function drop() { if (H && H.ph) B = { u: load(), at: now(), rel: H.rel }; H = null; MB.want = 0; } /* on the phone the ball comes back down instead of jumping */
const tn0 = throwNow;
throwNow = function (type) {
  const mine = MB.want && performance.now() - MB.want < 1300; if (type !== 'normal' || !mine || mode === 'off' || S.state !== 'live' || S.crossed || S.paused || S.nl && S.nl.on || document.documentElement.classList.contains('ph')) { if (S.state === 'live') MB.want = 0; if (type !== 'normal' && H) H = null; return tn0.apply(this, arguments); }
  MB.want = 0; press(); };
window.addEventListener('mousedown', e => { if (e.button !== 0) return; MB.down = true; if (S.state === 'live' || S.state === 'snapping') MB.want = performance.now(); if (S.state === 'snapping' && mode !== 'off' && e.target === canvas && !document.documentElement.classList.contains('ph')) tn0('normal'); /* pressed while the ball is being snapped: the game keeps it and starts it the moment the play is live */ }, true);
window.addEventListener('mouseup', e => { if (e.button !== 0) return; MB.down = false; if (H && !H.ph) letGo(); }, true);
window.addEventListener('blur', () => { MB.down = false; drop(); });
const pf0 = pumpFake; pumpFake = function () { if (H) H = null; return pf0.apply(this, arguments); }; /* Shift with the ball up: it comes down as a pump fake */
const rb0 = releaseBall;
releaseBall = function () {
  const p = S.pending, h = p && p.hold; if (h && h.re) { const n = h.re(); if (n) { p.dir = n.dir; p.hot = n.hot; h.mv = n.mv; } } if (h && h.s) { const P = plan(p.dir, p.hot, h.s, { mv: h.mv }); if (P) { p.dir = P.dir; p.type = P.type; p.hot = Object.assign({ hold: P }, OFF); } } /* worked out as the ball leaves, so a man close by is met where he is going now */
  const r = rb0.apply(this, arguments); if (h && S.rec && S.rec.meta.aim) S.rec.meta.aim.hold = { t0: h.t0, up: h.up, rel: h.rel }; return r; };
const sc0 = stripChance; stripChance = function (d, w) { return sc0.call(this, d, w || !!H); }; /* the ball is up by his ear, not tucked: it comes out as easily as in a wind-up */
if (window.BODY && BODY.runK) { const k0 = BODY.runK; BODY.runK = function () { return k0.apply(this, arguments) * (H ? C.carry : 1); }; } /* planting to throw, as in today's wind-up */

/* ---------- what you see ---------- */
const mix = (() => { const c = ['touch', 'normal', 'bullet'].map(k => new THREE.Color(CONFIG.throwTypes[k].color)), o = new THREE.Color(); return (s, lin) => { const f = x => lin ? x.convertSRGBToLinear() : x; f(o.copy(s < 0 ? c[0] : c[1]).lerp(s < 0 ? c[1] : c[2], s < 0 ? s + 1 : s)); return o; }; })();
const st = document.createElement('style'); st.textContent = '#holdArc{position:absolute;left:50%;top:50%;width:76px;height:76px;margin:-38px 0 0 -38px;pointer-events:none;opacity:0;transition:opacity .12s;transform:rotate(-90deg);overflow:visible}#holdArc.on{opacity:1;transition:none}#holdArc circle{fill:none;stroke-width:4;stroke-linecap:round}#holdArc .b{stroke:rgba(0,0,0,.35);stroke-width:6}#holdArc.full .a{stroke-width:6}#app.chase #holdArc{opacity:0}'
 + '#holdSw{position:absolute;left:50%;bottom:72px;transform:translateX(-50%);white-space:nowrap;display:none;align-items:center;gap:2px;padding:4px;border-radius:9px;background:rgba(10,14,22,.82);border:1px solid rgba(255,255,255,.14);font:600 14px var(--body,Barlow,sans-serif);color:#cfd6e2;z-index:6}#holdSw.on{display:flex}#holdSw span{padding:0 8px 0 6px;color:#9aa5b5}#holdSw button{all:unset;cursor:pointer;padding:5px 11px;border-radius:6px;white-space:nowrap}#holdSw button:hover{background:rgba(255,255,255,.08)}#holdSw button.on{background:var(--gold,#ffc83d);color:#14181f}#holdSw button:focus-visible{outline:2px solid #fff}#holdSw kbd{margin:0 6px 0 4px;font:600 12px var(--body,Barlow,sans-serif);color:#9aa5b5;border:1px solid rgba(255,255,255,.22);border-radius:4px;padding:1px 6px}';
document.head.appendChild(st);
const ch = document.getElementById('crosshair'), arc = (() => { const d = document.createElement('div'); d.innerHTML = '<svg id="holdArc" viewBox="0 0 76 76" aria-hidden="true"><circle class="b" cx="38" cy="38" r="33" pathLength="100" stroke-dasharray="0 200"/><circle class="a" cx="38" cy="38" r="33" pathLength="100" stroke-dasharray="0 200"/></svg>'; return d.firstChild; })(); ch.after(arc);
function arcDraw() { if (H && H.ph) { arc.classList.remove('on'); return; } const held = H ? now() - H.t0 : 0, t0 = mode === 'his' ? 0 : C.tap, f = H ? clamp((held - t0) / (C.full - t0), 0, 1) : 0, on = f > 0.01; arc.classList.toggle('on', on); if (!on) return; arc.classList.toggle('full', f >= 1); const d = (f * 100).toFixed(1) + ' 200'; for (const c of arc.children) c.setAttribute('stroke-dasharray', d); arc.lastChild.style.stroke = '#' + mix(power(held)).getHexString(); }
/* while the button is down the picture shows the arm loading: the game's own throwing motion, stopped with the ball at his ear. Only the drawing sees this stand-in, never the play */
const load = () => Math.min(0.5, (now() - H.t0) / H.rel);
const back = () => { if (B && (H || S.pending || S.state !== 'live' || now() - B.at >= 0.2 || now() < B.at)) B = null; return B ? B.u * (1 - smooth((now() - B.at) / 0.2)) : 0; };
function asIf(f, self, args) { const bk = back(); if (!H && !B || S.pending || S.state !== 'live') return f.apply(self, args); const u = H ? load() : bk, rel = (H || B).rel, d = aimDir(), p = { t0: S.t - u * rel, at: S.t + (1 - u) * rel, dir: d, type: 'normal', hot: H ? H.pick : undefined }; S.pending = p; try { return f.apply(self, args); } finally { if (S.pending === p) S.pending = null; } }
const uv0 = updateVisuals;
/* ---------- the phone: hall/phone-play.js owns the thumb, the aim and the bar, this owns the arm ----------
   start(aim, pw): the arm comes up. aim() = the phone's own throw for where he looks ({dir, hot, mv}), pw(held) = how hard right now, or null while it is still a tap */
function phDraw(self, args) {
  const s = H.pw(now() - H.t0), a = s == null ? null : H.aim(); if (!a) { H.P = null; return asIf(uv0, self, args); }
  H.pick = a.hot; const P = plan(a.dir, a.hot, s, { mv: a.mv, all: true }), was = S.throwType, t0 = settings.trajectory, l0 = settings.leadHint; H.P = P; draw = P; S.throwType = P.type; settings.trajectory = settings.leadHint = true; uv0.key = updateVisuals.key = '';
  try { return asIf(uv0, self, args); } finally { draw = null; S.throwType = was; settings.trajectory = t0; settings.leadHint = l0; const c = mix(s, true); if (trajDots.visible) trajDots.material.color.copy(c); if (hintRing.visible) { hintRing.material.color.copy(c); hintDot.material.color.copy(c); hintRing.position.set(P.spot.x, 0.04, P.spot.z); hintDot.position.set(P.spot.x, CONFIG.players.chest, P.spot.z); } uv0.key = updateVisuals.key = ''; } }
const PH = {
  start(aim, pw) { if (H || !ready() || S.pending) return false; requestThrow(); const p = S.pending; if (!p) return false; S.pending = null; B = null; H = { t0: now(), rel: p.at - now(), p, ph: true, aim, pw }; return true; },
  cancel() { if (H && H.ph) drop(); }, take() { const h = H && H.ph && ready() ? H : null; if (h) H = null; return h; }, held: () => H && H.ph ? now() - H.t0 : -1, get P() { return H && H.P || null; },
  go(h, s, re) { /* S.pending is the phone's throw: give it the time the arm has already had, and how hard */
    const p = S.pending; if (!p) return; const held = now() - h.t0; p.t0 = h.t0; p.at = Math.max(h.t0 + h.rel, S.plantLock > S.t ? S.plantLock + h.rel : 0, held > h.rel ? now() + C.whip : 0);
    { p.hold = { s, t0: h.t0, up: now(), rel: h.rel, re }; if (s > C.hop && Math.hypot(qbP.vx, qbP.vz) < 1.5) hopT = now(); } } };
updateVisuals = function () {
  if (H && !ready()) drop(); arcDraw(); if (!H) return B ? asIf(uv0, this, arguments) : uv0.apply(this, arguments);
  if (H.ph) return phDraw(this, arguments);
  const s = power(now() - H.t0), d = aimDir(); H.pick = quickPick(d); const P = plan(d, H.pick, s), was = S.throwType; draw = P; if (P) S.throwType = P.type; uv0.key = updateVisuals.key = '';
  try { return asIf(uv0, this, arguments); } finally { draw = null; S.throwType = was; if (P) { const c = mix(s, true); if (trajDots.visible) trajDots.material.color.copy(c); if (hintRing.visible) { hintRing.material.color.copy(c); hintDot.material.color.copy(c); hintRing.position.set(P.spot.x, 0.04, P.spot.z); hintDot.position.set(P.spot.x, CONFIG.players.chest, P.spot.z); } } uv0.key = updateVisuals.key = ''; } };
for (const k of ['key', 'wasHeld', 'held', 'off', 'offT']) Object.defineProperty(updateVisuals, k, { get: () => uv0[k], set: x => { uv0[k] = x; }, configurable: true }); /* it keeps notes on its own name */
const uc0 = updateCamera;
updateCamera = function () {
  const r = asIf(uc0, this, arguments), h = S.pending && S.pending.hold; if (S.state !== 'live' || !app.classList.contains('pov') || S.fall) return r;
  if ((H || h || B) && handBall.parent === camera && (S.t - S.pumpT) / 0.38 >= 1) { const u = H ? load() : B ? back() : h ? lerp(Math.min(0.5, (h.up - h.t0) / h.rel), 1, clamp((S.t - h.up) / Math.max(0.02, S.pending.at - h.up), 0, 1)) : 0, a = smooth(clamp(u / 0.5, 0, 1)), b = smooth(clamp((u - 0.5) / 0.5, 0, 1));
    handBall.position.set(lerp(lerp(0.5, 0.66, a), 0.3, b), lerp(lerp(-0.52, -0.2, a), 0.06, b), lerp(lerp(-1, -0.94, a), -1.35, b)); handBall.rotation.set(lerp(0.5, -0.25, a), -0.5, 0.3); }
  { const k = (S.t - hopT) / 0.22; if (k >= 0 && k < 1 && S.phase !== 'yac') camera.position.y += 0.055 * Math.sin(Math.PI * k); } /* the hop into a hard throw */
  return r; };
const qk0 = qbThrowK, ql0 = qbLiveT; /* the replay and the outside cameras: the ball waits at his ear for as long as you held it */
qbThrowK = function (t, A) { const r = qk0.apply(this, arguments), h = A && A.hold; if (h && A.releaseT != null && t <= A.releaseT) { const u0 = Math.min(0.5, (h.up - h.t0) / h.rel); r.u = t < h.up ? Math.min(0.5, (t - h.t0) / h.rel) : lerp(u0, 1, clamp((t - h.up) / Math.max(0.02, A.releaseT - h.up), 0, 1)); } return r; };
qbLiveT = function () { const r = ql0.apply(this, arguments), h = S.pending && S.pending.hold; if (h && QL.T) QL.T.hold = h; return r; };

/* ---------- the switch: Today, Safe, Like his ---------- */
const sw = document.createElement('div'); sw.id = 'holdSw'; sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Throwing test'); sw.innerHTML = '<span>Throwing</span>' + ORDER.map(k => '<button type="button" data-k="' + k + '">' + NAMES[k] + '</button>').join('') + '<kbd>6</kbd>'; app.appendChild(sw);
const SAY = { off: 'Today: a click throws right away.', safe: 'Safe: a quick click is your normal throw. Hold for a faster, flatter ball.', his: 'Like his: a quick click is a soft, high ball. A short hold is normal. A full hold is a bullet.' };
function set(k, quiet) { if (!TRY) return; mode = k; drop(); try { localStorage.setItem(KEY, k); } catch (e) {} sw.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.k === k); b.setAttribute('aria-pressed', b.dataset.k === k); }); if (!quiet) toast(SAY[k]); }
sw.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { set(b.dataset.k); b.blur(); } });
window.addEventListener('keydown', e => { if (e.key !== '6' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || /^(input|textarea|select)$/i.test(e.target.tagName || '') || !sw.classList.contains('on')) return; e.preventDefault(); set(ORDER[(ORDER.indexOf(mode) + 1) % 3]); });
setInterval(() => { const on = TRY && !document.documentElement.classList.contains('ph') && (S.state === 'presnap' || S.state === 'result') && !PB.open && !drawerKind && !(typeof TW !== 'undefined' && TW.on) && !app.classList.contains('cine'); sw.classList.toggle('on', on); }, 200);
set(mode, true);
window.HOLDT = { ph: PH, color: s => '#' + mix(s).getHexString(), power, plan, set, C, get mode() { return mode; }, get on() { return !!H; }, press: () => { MB.down = true; MB.want = performance.now(); throwNow('normal'); }, up: () => { MB.down = false; if (H) letGo(); } }; /* for the tests */
})();
