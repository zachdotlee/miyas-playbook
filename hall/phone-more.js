/* PHONE, THE REST OF THE MAC: everything a computer does with a key or the mouse that had no place on a phone. Loaded after phone-play.js and BEFORE phone-hud.js (so the extra buttons show up in Your buttons).
   1. Menu and Settings in the empty strip beside the Dynamic Island, above and below it, on whichever side it is. Either one pauses the play.
   2. Adjust, before the snap: audible, hot routes, motion, flip, read the defense, hard count, point at the Mike, a new look, the view from above. A tap on a man shows his ratings, two fingers zoom.
   3. After a play: break it down, and redo it.
   4. In a play: Griddy and Flip only while they can be done. Bullet, Touch, Sidearm, No-look and Jump pass wait in the tray of extra buttons, off until picked.
   Nothing here has rules of its own: every button ends in the function the key calls. A computer never runs any of it. */
(function () {
'use strict';
if (!window.PHONE || !window.PHONEPLAY) return;
const P = PHONEPLAY, root = document.documentElement, app = document.getElementById('app'), $q = s => document.querySelector(s), E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const vis = i => { const e = document.getElementById(i); return !!e && !e.hidden; }, drawer = () => typeof drawerKind !== 'undefined' && !!drawerKind, guard = f => { try { return f(); } catch (e) { console.error(e); } };
const I = d => '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="square" stroke-linejoin="miter">' + d + '</svg>';
const MENU = I('<path d="M9 13H39M9 24H39M9 35H39"/>'), GEAR = I('<path d="M8 14H25M39 14H40M8 34H12M26 34H40"/><circle cx="32" cy="14" r="5.5"/><circle cx="19" cy="34" r="5.5"/>');

/* ---------- extra buttons for a play, in the tray of Your buttons ---------- */
const X = {
  bullet: { n: 'Bullet', w: 78, h: 78, u: .84, v: .26, pass: 1, ic: I('<path d="M5 24H41"/><path d="M29 12L42 24L29 36"/><path d="M5 14H17M5 34H17" stroke-width="3.2"/>'), go: () => P.pass('bullet') },
  touch: { n: 'Touch', w: 78, h: 78, u: .72, v: .26, pass: 1, ic: I('<path d="M5 37C10 9 34 5 41 30"/><path d="M31 27L42 32L46 20"/>'), go: () => P.pass('touch') },
  side: { n: 'Sidearm', w: 78, h: 78, u: .72, v: .98, pass: 1, ic: I('<path d="M6 12C10 34 24 36 40 34"/><path d="M31 25L41 34L31 43"/>'), go: () => throwNow('side') },
  nolook: { n: 'No-look', w: 78, h: 78, u: .6, v: .98, pass: 1, ic: I('<path d="M4 24C13 10 35 10 44 24C35 38 13 38 4 24Z"/><path d="M8 42L40 6"/>'), go: () => nlLock() },
  jump: { n: 'Jump pass', w: 78, h: 78, u: .6, v: .62, pass: 1, ic: I('<path d="M8 41H40"/><path d="M24 33V15"/><path d="M16 22L24 13L32 22"/><path d="M16 6H32" stroke-width="3.6"/>'), go: () => qbJump() }
};
if (!P.ITEMS.bullet) {
  let old = null; try { old = JSON.parse(localStorage.getItem((/\/try\//.test(location.pathname) ? 'pocketreads-try' : 'pocketreads') + '.phoneHud') || 'null'); } catch (e) {} old = old && old.it || {};
  const n = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
  for (const k in X) { const d = P.ITEMS[k] = X[k], o = old[k] || {}; P.LAY.it[k] = { u: n(o.u, 0, 1, d.u), v: n(o.v, 0, 1, d.v), s: n(o.s, .6, 2, 1), o: n(o.o, .2, 1, 1), on: o.on === true, ab: false };
    const e = document.createElement('div'); e.className = 'it bt sm off'; e.dataset.k = k; e.style.width = d.w + 'px'; e.style.height = d.h + 'px'; e.innerHTML = d.ic; P.els[k] = e; $q('#ppHud').appendChild(e); }
  P.redraw();
  $q('#ppField').addEventListener('pointerdown', e => { /* the phone's own press knows only its own buttons, and does nothing for these */
    if (S.state !== 'live' || P.held || S.t < .5) return; for (const k in X) { const p = P.POS[k]; if (!p || !P.LAY.it[k].on || P.els[k].classList.contains('off')) continue; if (e.clientX >= p.x && e.clientX <= p.x + p.w && e.clientY >= p.y && e.clientY <= p.y + p.h) { guard(X[k].go); return; } } }, true);
}

const cut = n => 'clip-path:polygon(' + n + 'px 0,100% 0,100% calc(100% - ' + n + 'px),calc(100% - ' + n + 'px) 100%,0 100%,0 ' + n + 'px)';
const st = document.createElement('style'); st.textContent = `
:is(#pmStrip,#pmAdj,#pmSheet,#pmLive,#pmRes,#pmBar) button{all:unset;box-sizing:border-box;cursor:pointer;pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent;font:italic 800 24px/1 var(--display);text-transform:uppercase;text-align:center;color:#fff}
:is(#pmStrip,#pmAdj,#pmSheet,#pmLive,#pmRes,#pmBar) button:active{filter:brightness(1.35)}:is(#pmStrip,#pmAdj,#pmSheet,#pmLive,#pmRes,#pmBar)[hidden],#pmSheet [hidden],#pmStrip [hidden]{display:none!important}
#pmStrip{position:fixed;inset:0;z-index:70;pointer-events:none;user-select:none;-webkit-user-select:none}
#pmStrip button{position:absolute;left:0;top:0;width:50px;height:50px;border-radius:16px;background:rgba(8,12,20,.72);border:2px solid rgba(255,255,255,.82);box-shadow:0 0 0 1.5px rgba(8,12,20,.38);display:grid;place-items:center;touch-action:none}#pmStrip svg{width:28px;height:28px}
#pmAdj{position:fixed;left:var(--gl);bottom:calc(var(--gb) + 60px);z-index:59;user-select:none;-webkit-user-select:none}#pmAdj button{min-width:155px;height:50px;padding:0 20px;background:#0b0e15;display:grid;place-items:center;font-size:26px;${cut(12)}}
#pmBar{position:fixed;left:0;right:0;bottom:0;z-index:60;padding:0 var(--gr) var(--gb) var(--gl);display:flex;gap:7px;align-items:stretch;user-select:none;-webkit-user-select:none;pointer-events:none}
#pmBar .r{flex:1;min-width:0;display:flex;gap:7px;overflow-x:auto;scrollbar-width:none;touch-action:pan-x;pointer-events:auto}#pmBar .r::-webkit-scrollbar{display:none}
#pmBar button{flex:1 0 auto;min-width:64px;height:64px;padding:0 7px;background:#0b0e15;display:grid;place-content:center;gap:4px;font-size:20px;touch-action:pan-x;${cut(9)}}#pmBar button small{font:600 12.5px/1.1 var(--body);text-transform:none;font-style:normal;color:#cfd4df;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#pmBar button.on{background:#d9a941;color:#14110a}#pmBar button.on small{color:#14110a}#pmBar button.no{opacity:.4}#pmBar.wait .r{opacity:.45}
#pmBar .x{flex:none;min-width:64px;background:#d9a941;color:#14110a;touch-action:manipulation}
html.pmAdjOn #pp :is(#ppGo,#ppOther,#ppSit){visibility:hidden!important}
#pmLive{position:fixed;right:var(--gr);top:calc(var(--gt) + 62px);z-index:59;display:grid;gap:8px}#pmLive button{width:112px;height:52px;background:rgba(8,12,20,.6);border:2px solid #ffc94a;color:#ffc94a;display:grid;place-items:center;border-radius:14px;touch-action:none}#pmLive button.on{background:#ffc94a;color:#14110a}
#pmRes{position:fixed;right:var(--gr);bottom:calc(var(--gb) + 64px);z-index:59;display:grid;gap:8px;justify-items:end}#pmRes button{height:52px;padding:0 20px;background:#0b0e15;display:grid;place-items:center;${cut(12)}}
#pmSheet{position:fixed;inset:0;z-index:90;background:#07090f;color:#fff;font:600 17px/1.35 var(--body);padding:var(--gt) var(--gr) 0 var(--gl);display:grid;grid-template-rows:52px minmax(0,1fr);gap:10px;user-select:none;-webkit-user-select:none}
#pmSheet header{display:flex;align-items:center;gap:10px}#pmSheet header b{flex:1;font:italic 800 38px/1 var(--display);text-transform:uppercase;color:#ffc94a}#pmSheet header button{height:50px;padding:0 20px;background:#1d2331;display:grid;place-items:center;${cut(10)}}#pmSheet header button.g{background:#d9a941;color:#14110a}
#pmSheet .b{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding-bottom:calc(var(--gb) + 8px)}#pmSheet .b::-webkit-scrollbar{display:none}
#pmSheet .g4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}#pmSheet .g4 button{min-height:82px;padding:8px 12px;background:#161b28;display:grid;align-content:center;gap:6px;text-align:left;font-size:25px;touch-action:pan-y;${cut(12)}}#pmSheet .g4 button small{font:600 14.5px/1.2 var(--body);text-transform:none;font-style:normal;color:#cfd4df}#pmSheet .g4 button.end{background:#3a1d20}
#pmSheet input{all:unset;box-sizing:border-box;width:100%;height:50px;padding:0 16px;margin-bottom:9px;background:#1d2331;font:600 20px/1 var(--body);user-select:text;-webkit-user-select:text}#pmSheet .f button{min-height:62px;font-size:21px}#pp #pmFind{min-height:44px;width:48px;padding:0;flex:none}#pmFind svg{width:24px;height:24px}#pmSheet h3{font:italic 800 24px/1 var(--display);text-transform:uppercase;color:#ffc94a;margin:14px 0 8px}#pmSheet h3:first-child{margin-top:0}#pmSheet dl{display:grid;grid-template-columns:190px 1fr;gap:7px 16px;margin:0}#pmSheet dt{font:italic 800 21px/1.15 var(--display);text-transform:uppercase}#pmSheet dd{margin:0;color:#d5d9e3}
#pmSheet .ln{background:#141926;padding:10px 14px;margin-bottom:7px;border-left:4px solid #ffc94a}#pmSheet .ln b:first-child{color:#ffc94a;margin-right:4px}#pmSheet .ln kbd{display:none}#pmSheet .nums{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:9px}#pmSheet .nums span{background:#1d2331;padding:8px 13px}#pmSheet .acts{display:flex;gap:9px;margin-top:10px}#pmSheet .acts button{flex:1;height:56px;background:#1d2331;display:grid;place-items:center;${cut(10)}}
#pmTop{position:fixed;inset:0;z-index:59;pointer-events:none}html.phL #pmTop #readOv .rd-b{top:calc(var(--gt) + 2px)!important;border-radius:0;max-width:350px}html.phL #pmTop #readOv .rd-s{font-size:14px}html.phL #pmTop #readOv .rd-c span{font-size:14px;line-height:1.25}html.phL #pmTop #readOv .rd-c i{font-size:17px}html.phL #pmTop #readOv :is(.rd-c.l,.rd-c.r){top:calc(var(--gt) + 118px)!important;width:205px;border-radius:0}html.phL #pmTop #readOv .rd-c.l{left:calc(var(--gl) + 4px)!important}html.phL #pmTop #readOv .rd-c.r{right:calc(var(--gr) + 4px)!important}
#pmSay{position:absolute;left:50%;top:calc(var(--gt) + 58px);transform:translateX(-50%);max-width:62%;padding:9px 18px;background:#0b0e15;font:italic 800 24px/1.1 var(--display);text-transform:uppercase;text-align:center;color:#ffc94a;opacity:0;transition:opacity .15s}#pmSay.on{opacity:1}#pmSay.lng{font:600 17px/1.3 var(--body);text-transform:none;color:#fff}
/* hot routes: the whole screen, the field on the left, every route under the thumb on the right, the three buttons always in view */
html.phL #hotEd{z-index:90;background:#07090f;display:block}html.phL #hotEd .he-card{box-sizing:border-box;width:100%;height:100%;max-height:none;overflow:hidden;clip-path:none;border-radius:0;padding:var(--gt) var(--gr) var(--gb) var(--gl);animation:none}html.phL #hotEd :is(.he-top,.he-keys,.he-tip,.he-sub){display:none}html.phL #hotEd kbd{display:none}
html.phL #hotEd .he-body{height:100%;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:12px}html.phL #hotEd .he-fieldwrap{min-height:0;height:100%;display:grid;place-items:center}html.phL #hotEd .he-fieldwrap svg{width:100%;height:100%;border-radius:0}
html.phL #hotEd .he-side{display:grid;grid-template-rows:auto minmax(0,1fr) auto;min-height:0;height:100%;gap:7px}html.phL #hotEd .he-who{margin:0}html.phL #hotEd .he-who b{font-size:25px}html.phL #hotEd .he-who span{font-size:16px}html.phL #hotEd .he-tree{max-height:none;min-height:0;grid-template-columns:repeat(4,minmax(0,1fr));align-content:start;overscroll-behavior:contain;touch-action:pan-y}html.phL #hotEd .he-nums{display:none}
html.phL #hotEd .he-rt-b{font-size:13.5px;border-radius:0;min-height:62px;touch-action:pan-y}html.phL #hotEd .he-rt-b svg{height:32px}html.phL #hotEd .he-btns{margin:0;gap:7px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}html.phL #hotEd .he-btns .btn{height:48px;padding:0 4px;font-size:15px;justify-content:center;white-space:nowrap}html.phL #hotEd .he-btns input{grid-column:1/-1;font-size:17px;height:44px;box-sizing:border-box}html.phL #hotEd .he-link{grid-column:span 2;min-height:34px;font-size:14px;color:#cfd4df}
html.phL #app:has(>#hotEd:not([hidden]))>:not(#hotEd):not(canvas):not(#stage){visibility:hidden!important}html.phL:has(#hotEd:not([hidden])) #csTip,html.phL:has(#hotEd:not([hidden])) #csSw{display:none!important}
@media (max-width:620px){#pmRes button{padding:0 12px;font-size:19px}}html.pmSolo #pmS{display:none!important}html:not(.pmNo) #pmPick,html.ppGym #pmPick{display:none!important}#pp #pmPick{min-height:44px;width:48px;padding:0;flex:none}#pmPick svg{width:26px;height:26px}html.phL.pmNo #pmTop #readOv .rd-b{top:calc(var(--gt) + 60px)!important}
html.ph :is(#drawer,#recap,#coach,#gameDlg) kbd{display:none}html.phL #drawer.full{padding-left:calc(var(--gl) - 14px);box-sizing:border-box}
`; document.head.appendChild(st);
const box = (id, html, where) => { const e = document.createElement('div'); e.id = id; e.hidden = true; e.innerHTML = html; (where || document.body).appendChild(e); return e; };
const strip = box('pmStrip', '<button type="button" id="pmM" aria-label="Menu">' + MENU + '</button><button type="button" id="pmS" aria-label="Settings">' + GEAR + '</button>'), adj = box('pmAdj', '<button type="button">Adjust</button>'), bar = box('pmBar', '<div class="r"></div><button type="button" class="x">Done</button>'),
  live = box('pmLive', '<button type="button" data-k="g">Griddy</button><button type="button" data-k="f">Flip</button>'), res = box('pmRes', '<button type="button" data-k="redo">Redo it</button><button type="button" data-k="why">Break it down</button>'), sheet = box('pmSheet', '<header><b></b><button type="button" data-k="back" hidden>Back</button><button type="button" class="g" data-k="x"></button></header><div class="b"></div>');
const top_ = box('pmTop', '<div id="pmSay"></div>'); top_.hidden = false;
for (const e of [strip, adj, bar, live, res, sheet]) for (const t of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) e.addEventListener(t, v => v.stopPropagation()); /* nothing here ever reaches the field */

/* what the computer says in the middle of the screen (Hard count, Audible, They held) and in its small notes: on a phone both were hidden with the rest of the computer's cards */
let sayT = 0; const say = (t, long) => { const e = $q('#pmSay'); e.textContent = t; e.classList.toggle('lng', !!long); e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), long ? 2600 : 1500); };
let mineAt = -1e9; const doIt = f => { mineAt = performance.now(); return guard(f); }; { const f0 = flashPop, t0 = toast; flashPop = function (t) { const r = f0.apply(this, arguments); if (S.state === 'presnap' && !S.planning && P.screen() === 'set' && t) say(t); return r; }; toast = function (t) { const r = t0.apply(this, arguments); if (performance.now() - mineAt < 900 && root.classList.contains('pp') && typeof t === 'string') say(t.replace(/<[^>]+>/g, ''), true); return r; }; }
/* the read of the defense and the ratings over a man, lifted out of the hidden layer */
{ const r = $q('#readOv'); if (r) top_.appendChild(r); if (typeof SRG !== 'undefined' && !SRG.el) { const d = SRG.el = document.createElement('div'); d.id = 'statRing'; d.hidden = true; d.setAttribute('role', 'status'); top_.appendChild(d); } }

/* ---------- 1. beside the Dynamic Island ---------- */
const land = () => innerWidth > innerHeight, inset = document.createElement('div'); inset.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;left:0;top:0;width:env(safe-area-inset-left,0px);height:env(safe-area-inset-right,0px)'; document.body.appendChild(inset);
const clockUp = () => { const e = P.els.clock; return !!e && e.checkVisibility() && !e.classList.contains('off'); }; /* only a drill or a game has one */ let seat = ''; function place() { /* the island is in the middle of one short side: 90 = on the left. Safari's own bar pushes the page down, so the middle of the glass is not the middle of the page */
  const W = innerWidth, H = innerHeight, o = typeof window.orientation === 'number' ? window.orientation : screen.orientation ? screen.orientation.angle : 90, right = o === -90 || o === 270, l = inset.offsetWidth, r = inset.offsetHeight, w = right ? r : l, isl = w >= 54, sc = P.screen(), key = [W, H, right, w, isl ? '' : sc + (sc === 'set' || sc === 'live' ? Object.values(P.POS).map(p => p ? (p.x | 0) + '.' + (p.y | 0) : '').join() + clockUp() : '')].join(); if (key === seat) return; seat = key; root.classList.toggle('pmNo', !isl); if (isl) root.classList.remove('pmSolo'); const B = [$q('#pmM'), $q('#pmS')], z = 50;
  let x, y; if (isl) { const glass = Math.max(H, Math.min(screen.width, screen.height)), mid = glass / 2 - (glass - H), half = 66 + z / 2 + 6; x = right ? W - w + (w - z) / 2 + 2 : (w - z) / 2 - 2; const up = mid - half, dn = mid + half; y = up - z / 2 >= 6 ? [up, Math.min(dn, H - z / 2 - 6)] : [dn, dn + z + 8]; } /* no room above it under Safari's bar: both below */
  else { /* a phone without an island: side by side in the top row, in the first gap from the right that Pause, Camera, the score and the clock leave open. Moved buttons (Your buttons) count too. In the play menu the row is full, so there Menu sits beside the magnifier (#pmPick) */
    const p = $q('#ppStop').getBoundingClientRect(), play = sc === 'set' || sc === 'live', up = p.width > 0 && play, end = W - Math.max(14, r), t = up ? p.top + (p.height - z) / 2 : 9, R = up ? [{ x: p.left, y: p.top, w: p.width, h: p.height }] : [];
    if (up) for (const k in P.POS) { const q = P.POS[k], l = P.LAY.it[k]; if (q && l && l.on !== false && (k !== 'clock' || clockUp())) R.push(q); }
    const find = (w2, t) => { for (let x = end - w2; x >= Math.max(14, l); x -= 2) if (!R.some(q => x < q.x + q.w + 5 && x + w2 > q.x - 5 && t < q.y + q.h + 2 && t + z > q.y - 2)) return x; return null; };
    let ty = t, x0 = find(z * 2 + 8, t), solo = false; if (x0 === null) { x0 = find(z, t); solo = x0 !== null; } /* a very small phone: Menu alone, Settings is inside it */ if (x0 === null) { ty = t + 58; solo = true; x0 = end - z; } root.classList.toggle('pmSolo', solo);
    const one = !sc; B[0].style.transform = 'translate(' + (one ? end - z : x0).toFixed(1) + 'px,' + ty.toFixed(1) + 'px)'; B[1].style.transform = 'translate(' + (x0 + z + 8).toFixed(1) + 'px,' + ty.toFixed(1) + 'px)'; if (play && !up) seat = ''; /* Pause is not up yet: look again */ return; }
  B.forEach((b, i) => { b.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (y[i] - z / 2).toFixed(1) + 'px)'; }); }
addEventListener('orientationchange', () => { for (const t of [60, 350, 900]) setTimeout(place, t); });
/* a tap: down and up on the same button without wandering off it. A thumb that slides through on its way to the joystick is not one */
function tapOn(b, f) { let d = null; b.addEventListener('pointerdown', e => { e.preventDefault(); d = { id: e.pointerId, x: e.clientX, y: e.clientY }; }); b.addEventListener('pointerup', e => { const a = d; d = null; if (a && a.id === e.pointerId && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 16) f(e); }); b.addEventListener('pointercancel', () => { d = null; }); for (const t of ['touchstart', 'touchend']) b.addEventListener(t, e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); }
const pause = () => { if (!P.held && /^(live|set)$/.test(P.screen()) && (S.state === 'live' || S.state === 'presnap')) $q('#ppStop').click(); return P.held; };
const goOn = () => { if (P.held) $q('#ppOn').click(); };
tapOn($q('#pmM'), () => { closeBar(); pause(); menu(); });
let fromStrip = false; tapOn($q('#pmS'), () => { closeBar(); if (S.state === 'dead' || S.state === 'snapping') { wantSet = performance.now(); return; } fromStrip = pause(); doIt(() => openDrawer('settings')); if (!drawer()) fromStrip = false; }); let wantSet = 0; /* the blink after a whistle: Settings opens as soon as the play is over */

/* ---------- the menu ---------- */
let page = ''; const body = sheet.querySelector('.b'), hd = (t, x, back) => { sheet.querySelector('header b').textContent = t; sheet.querySelector('[data-k=x]').textContent = x; sheet.querySelector('[data-k=back]').hidden = !back; body.scrollTop = 0; };
const canRedo = () => !(typeof LOCK !== 'undefined' && LOCK) && !S.tm && !S.game && !(S.mode === 'training') && S.state !== 'live' && (S.state === 'result' || (typeof backStack !== 'undefined' && backStack.length > 0)), kicks = () => S.state === 'presnap' || S.state === 'result';
const LIST = [
  ['play', 'Change the play', 'All plays', () => P.screen() === 'set' && isPlayMode(), () => openPlaybook('call')],
  ['redo', 'Redo the play', 'Same call, same defense', canRedo, () => backADown()],
  ['find', 'Find a play', 'Search every play by name', () => P.screen() === 'pick' && !!P.enlarge, () => find()],
  ['lock', 'Practice this snap', 'Same play, same defense, nothing counts', () => S.state === 'result' && typeof LOCK !== 'undefined' && !LOCK && lockOK() && !!S.lastEntry && backStack.length > 0, () => lockStart()],
  ['unlock', 'Stop practicing', 'Back to your drive', () => typeof LOCK !== 'undefined' && !!LOCK, () => lockExit()],
  ['set', 'Settings', 'Difficulty, scenery, quarterback', () => true, () => { fromStrip = P.held; openDrawer('settings'); }],
  ['btn', 'Your buttons', 'Move, size, add more', () => !!window.PHONEHUD, () => PHONEHUD.show()],
  ['hist', 'Plays and replays', 'Everything you threw', () => true, () => { fromStrip = P.held; openDrawer('history'); }],
  ['chart', 'Drive chart', 'Every throw of this drive', () => S.mode === 'drive' && kicks(), () => openDriveChart()],
  ['scout', 'Scouting report', 'What this team likes to do', () => !!(S.game && S.game.season && S.game.opp) && kicks(), () => openDrawer('scout')],
  ['mem', 'Clear their memory', 'They forget what you called', () => S.mode === 'drive' && kicks(), () => $q('#bMem').click()],
  ['coach', 'Ask the coach', 'About this play', () => typeof sampleFn !== 'undefined' && !!sampleFn && S.state !== 'live', () => openCoach()],
  ['how', 'How to play', 'Every button and swipe', () => true, () => how()],
  ['out', 'Main menu', 'Leave this one', () => true, () => { if (P.held) $q('#ppQuit').click(); else { const c = $q('#cerSkip'); if (c) c.click(); leaveToMenu(); } }]
];
const bdM = () => !P.screen() && boardUp(); function menu() { page = 'menu'; hd('Menu', P.held || S.state === 'live' || bdM() ? 'Keep playing' : 'Close'); body.innerHTML = '<div class="g4">' + LIST.filter(l => bdM() ? l[0] === 'how' || l[0] === 'out' : guard(l[3])).map(l => '<button type="button" data-m="' + l[0] + '"' + (l[0] === 'out' ? ' class="end"' : '') + '>' + l[1] + '<small>' + l[2] + '</small></button>').join('') + '</div>'; sheet.hidden = false; }
function shut(on) { sheet.hidden = true; page = ''; if (on) goOn(); }
sheet.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; if (b.dataset.f) { const p = PLAYS.find(x => x.id === b.dataset.f); shut(); if (p) guard(() => P.enlarge(p)); return; } if (k === 'x') { shut(true); return; } if (k === 'back') { menu(); return; } if (b.dataset.w) { why2(b.dataset.w); return; }
  const l = LIST.find(x => x[0] === b.dataset.m); if (!l) return; if (l[0] === 'how' || l[0] === 'find') { l[4](); return; } const stay = ['set', 'btn', 'hist', 'out'].includes(l[0]); sheet.hidden = true; page = ''; if (!stay && P.held) $q('#ppOn').click(); doIt(l[4]); });
const HOW = [['Before the snap', [['Drag', 'Look around. Two fingers zoom from above'], ['QB view, then Hike', 'Down into his eyes, then the snap'], ['Other play', 'Pick a different one'], ['Adjust', 'Audible, hot routes, motion, flip, read the defense, hard count, point at the Mike'], ['Tap a man', 'His ratings']]],
  ['Throwing', [['Drag on the right', 'Look and aim the ring, a little ahead of your man'], ['Tap twice, or the left ball button', 'Throw to the lit number. The height is picked for you'], ['Extra buttons', 'Fake, Throw away, Bullet, Touch, Sidearm, No-look and Jump pass: Menu, Your buttons, Extra buttons']]],
  ['Running', [['Joystick', 'Move. Leave the pocket and he scrambles'], ['Drag it far up, let go', 'He keeps running and your thumb is free'], ['Swipe left or right', 'Juke'], ['Swipe up', 'Hurdle'], ['Swipe up and to the side', 'Plant and cut'], ['Swipe in a curve', 'Spin'], ['Swipe down', 'Slide: down safe'], ['Hand button', 'Stiff arm. Hold it to keep the arm out'], ['Griddy, Flip', 'They show up near the end zone when you can']]],
  ['Any time', [['Menu and Settings', 'Beside the camera cutout, or at the top on a phone without the island. The play waits for you'], ['Camera button', 'Your eyes, or from behind you'], ['After a play', 'Break it down, Redo it, Watch it again']]]];
function how() { page = 'how'; hd('How to play', P.held ? 'Keep playing' : 'Close', true); body.innerHTML = HOW.map(([t, L]) => '<h3>' + t + '</h3><dl>' + L.map(([a, b]) => '<dt>' + a + '</dt><dd>' + b + '</dd>').join('') + '</dl>').join(''); }

/* find a play by name: the picker's own search, opened from a magnifier beside its tabs. A tap on a name shows the play in the bar on the right, like a tap on its box */
function find() { page = 'find'; hd('Find a play', 'Close'); body.innerHTML = '<input type="text" inputmode="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Name, route or coverage"><div class="g4 f"></div>'; sheet.hidden = false; const i = body.querySelector('input'), g = body.querySelector('.f'); const go = () => { const v = i.value.trim(), A = v ? guard(() => searchPlays(v)) || [] : []; g.innerHTML = A.slice(0, 24).map(x => { const p = x.p || x; return '<button type="button" data-f="' + E(p.id) + '">' + E(p.name) + '<small>' + E(p.run ? 'Run' : p.type || '') + '</small></button>'; }).join('') || (v ? '<p>Nothing by that name.</p>' : ''); }; i.addEventListener('input', go); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }); i.focus(); }
{ const w = $q('#ppWhere'); if (w && P.enlarge) { const b = document.createElement('button'); b.type = 'button'; b.className = 'dk cut'; b.id = 'pmFind'; b.setAttribute('aria-label', 'Find a play'); b.innerHTML = I('<circle cx="20" cy="20" r="12"/><path d="M30 30L42 42"/>'); b.addEventListener('click', e => { e.stopPropagation(); find(); }); w.before(b);
  const m = document.createElement('button'); m.type = 'button'; m.className = 'dk cut'; m.id = 'pmPick'; m.setAttribute('aria-label', 'Menu'); m.innerHTML = MENU; m.addEventListener('click', e => { e.stopPropagation(); menu(); }); w.before(m); } }

/* ---------- 3. after the play ---------- */
function why() { const c = $q('#resultCard'); if (!c) return; page = 'why'; const L = [...c.querySelectorAll('.why-l,.miss-line,.su-line:not(.r-runtip),.gd,.dp,.dm')].map(e => { const d = e.cloneNode(true); d.querySelectorAll('button,kbd').forEach(x => x.remove()); return d.innerHTML.trim(); }).filter(Boolean), N = [...c.querySelectorAll('.r-chips>*')].map(e => [...e.childNodes].map(n => n.textContent.trim()).filter(Boolean).join(' ')).filter(Boolean), t = e => { const x = c.querySelector(e); return x ? x.textContent.trim() : ''; };
  hd(t('.r-gr b') && !/no throw/i.test(t('.r-gr b')) ? 'Throw grade ' + t('.r-gr b') : 'The play', 'Close'); body.innerHTML = (t('.verdict') ? '<div class="ln"><b>What happened</b> ' + E(t('.verdict')) + '</div>' : '') + L.map(x => '<div class="ln">' + x + '</div>').join('') + (N.length ? '<div class="nums">' + N.map(x => '<span>' + E(x) + '</span>').join('') + '</div>' : '') + (c.querySelector('#rShow') ? '<div class="acts"><button type="button" data-w="rShow">Show me what I missed</button></div>' : ''); sheet.hidden = false; }
function why2(id) { shut(); const b = document.getElementById(id); if (b) doIt(() => b.click()); }
res.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.dataset.k === 'why' ? why() : doIt(() => backADown()); });

/* ---------- 4. in a play: the end zone celebrations, only while the game would take them ---------- */
const canFlip = () => { const c = S.carrier; return S.state === 'live' && !!c && c.team === 'off' && !!S.ball && !!S.ball.carried && S.phase === 'yac' && !S.griddy && !S.flipCel && (c.z >= CONFIG.jump.flip.from || !!S.griddyOffer) && !(c === qbP ? !S.crossed || S.qbDive || S.qbSlide || S.fin : S.tdDive || c.cDive); }, canG = () => S.state === 'live' && !!S.griddyOffer && !S.griddy && !!S.carrier;
live.querySelectorAll('button').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); if (P.held) return; guard(b.dataset.k === 'f' ? flipKey : () => { if (!canG()) return; S.griddy = { t0: S.t, x0: S.carrier.x }; S.griddyOffer = false; const g = $q('#griddyTip'); if (g) g.hidden = true; if (S.rec) S.rec.meta.griddy = { i: ALL.indexOf(S.carrier), t0: S.t }; }); tick(); }); });

/* ---------- 2. changes at the line ---------- */
let open = false, sub = ''; const row = bar.querySelector('.r'), run = () => !!(curPlay() || {}).run, drv = () => S.mode === 'drive' || S.mode === 'practice';
const ADJ = [
  ['aud', () => 'Audible', () => 'new play', () => isPlayMode()],
  ['hot', () => 'Hot route', () => 'new route', () => isPlayMode() && !run()],
  ['mo', () => 'Motion', () => 'send a man', () => isPlayMode() && !run()],
  ['flip', () => 'Flip', () => S.flip ? 'flipped' : 'mirror it', () => isPlayMode() && !run()],
  ['read', () => 'Read them', () => 'safeties', () => isPlayMode()],
  ['hc', () => 'Hard count', () => S.hcUsed ? 'used' : 'bait them', () => !!$q('#bHc') && HC.on && isPlayMode() && drv() && !S.lockRep],
  ['mike', () => 'Mike', () => S.mikeD ? 'No. ' + (S.mikeD.num || '') : 'point', () => mikeOn()],
  ['view', () => S.presnapView === 'sky' ? 'QB view' : 'From above', () => S.presnapView === 'sky' ? 'his eyes' : 'see it all', () => true],
  ['look', () => 'New look', () => 'other defense', () => isPlayMode() && !S.game && !S.tm]
];
const isOn = k => k === 'flip' ? !!S.flip : k === 'read' ? typeof RD !== 'undefined' && RD.on : k === 'mike' ? !!S.mikeD : false;
function draw() { let h = '';
  if (sub === 'aud') h = AUD.list.map((x, i) => '<button type="button" data-v="' + i + '">' + E(x.p.name) + '<small>' + E(x.why) + '</small></button>').join('');
  else if (sub === 'mo') h = order().map(r => '<button type="button" data-v="' + r.role + '">' + E(posName(r) || r.role) + '<small>' + (r.role === 'RB' ? 'out wide' : 'across') + '</small></button>').join('');
  else h = ADJ.filter(a => guard(a[3])).map(a => '<button type="button" data-v="' + a[0] + '" class="' + (isOn(a[0]) ? 'on' : a[0] === 'hc' && S.hcUsed ? 'no' : '') + '">' + a[1]() + '<small>' + E(a[2]()) + '</small></button>').join('');
  if (row._h !== h) { const k = row.scrollLeft, same = row._s === sub; row.innerHTML = row._h = h; row._s = sub; row.scrollLeft = same ? k : 0; } const x = bar.querySelector('.x'), t = sub ? 'Back' : 'Done'; if (x.textContent !== t) x.textContent = t; }
function leaveSub() { if (sub === 'aud' && AUD.open) toggleAudible(); if (sub === 'mo' && MO.open) toggleMotionBar(); sub = ''; }
function closeBar() { if (!open) return; guard(leaveSub); open = false; bar.hidden = true; root.classList.remove('pmAdjOn'); }
adj.querySelector('button').addEventListener('click', () => { if (P.held) return; open = true; sub = ''; draw(); bar.hidden = false; adj.hidden = true; root.classList.add('pmAdjOn'); });
bar.querySelector('.x').addEventListener('click', () => { if (sub) { guard(leaveSub); draw(); } else closeBar(); });
row.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || S.state !== 'presnap' || S.hotSeq) return; const v = b.dataset.v;
  if (sub === 'aud') { sub = ''; doIt(() => doAudible(+v)); closeBar(); return; } if (sub === 'mo') { sub = ''; doIt(() => startMotion(v)); closeBar(); return; }
  if (v === 'aud') { doIt(toggleAudible); if (AUD.open) sub = 'aud'; } else if (v === 'mo') { doIt(toggleMotionBar); if (MO.open) sub = 'mo'; } else if (v === 'hot') { closeBar(); doIt(openHot); return; } else if (v === 'flip') doIt(() => $q('#bFlip').click()); else if (v === 'read') { doIt(rdToggle); if (typeof RD !== 'undefined' && RD.on) closeBar(); } else if (v === 'hc') { doIt(hardCount); updateHud(); } else if (v === 'mike') doIt(mikeCycle); else if (v === 'look') doIt(() => { newDefenseCall(); setupSnap(); updateHud(); say('New defense'); });
  else if (v === 'view') doIt(() => { S.presnapView = S.presnapView === 'sky' ? 'eye' : 'sky'; if (S.presnapView === 'eye') { S.yaw = 0; S.pitch = -.04; } else Object.assign(S.orbit, { az: 0, el: .78, r: CONFIG.camera.presnapRadius }); const p = presnapPose(); S.camT = { from: camera.position.clone(), fromQ: camera.quaternion.clone(), to: p.pos, toQ: p.quat, t: 0, dur: .4, done: null }; app.classList.toggle('pov', S.presnapView === 'eye'); updateHud(); });
  draw(); });
/* two fingers zoom the view from above; a still tap on a man shows his ratings */
const F = new Map(); let pin = 0; const fld = $q('#ppField'), pre = () => S.state === 'presnap' && !P.held; fld.addEventListener('pointerdown', e => { if (!pre()) return; F.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, two: F.size > 0 }); if (F.size === 2) for (const f of F.values()) f.two = true; pin = 0; }, true);
fld.addEventListener('pointermove', e => { const f = F.get(e.pointerId); if (!f) return; f.x = e.clientX; f.y = e.clientY; if (F.size < 2 || !pre()) return; e.stopImmediatePropagation(); const [a, b] = [...F.values()], d = Math.max(30, Math.hypot(a.x - b.x, a.y - b.y)); if (pin && S.presnapView === 'sky') S.orbit.r = clamp(S.orbit.r * pin / d, 12, 70); pin = d; }, true);
const lift = e => { const f = F.get(e.pointerId); F.delete(e.pointerId); pin = 0; if (!f || f.two || e.type !== 'pointerup' || !pre() || e.timeStamp - f.t > 350 || Math.hypot(e.clientX - f.x0, e.clientY - f.y0) > 10) return; guard(() => srgShow(srgPick(e.clientX, e.clientY), true)); }; fld.addEventListener('pointerup', lift, true); fld.addEventListener('pointercancel', lift, true);

/* ---------- what is on the screen ---------- */
/* the screens of a full game with no field under the thumb: the stadium opening, the coin toss, their drive, halftime. Menu shows there too, with the way out (the final has its own). Not while a card is counting or the coin is in the air: its buttons are off then */
const boardUp = () => !!S.game && !S.game.over && !TW.on && !(PB.open && PB.ctx === 'menu') && !P.held && (!!$q('#cerSkip') || vis('gameDlg') && !$q('#gameDlg button:disabled'));
$q('#ldGo').addEventListener('click', () => { if (S.game && vis('gameDlg')) guard(closeGameDlg); }, true); /* the card must not stay on top of the menu */
let L = ''; function tick() {
  const s = P.screen(), busy = drawer() || vis('leaveDlg') || HE.open || (window.PHONEHUD && PHONEHUD.open) || app.classList.contains('cerem') || (typeof JRN !== 'undefined' && !!JRN && JRN.on), up = !sheet.hidden, on = !!s && s !== 'gym' && land() && !busy && !up && !TW.on, bd = !on && !up && land() && !drawer() && !vis('leaveDlg') && boardUp();
  if (up && page !== 'why' && TW.on || up && page === 'why' && S.state !== 'result' || up && page === 'find' && !/^(pick|gym)$/.test(s)) shut(); if (F.size && S.state !== 'presnap') F.clear();
  if (wantSet && !['dead', 'snapping', 'live'].includes(S.state)) { if (performance.now() - wantSet < 6000 && on) { wantSet = 0; doIt(() => openDrawer('settings')); return; } wantSet = 0; }
  if (fromStrip && !drawer() && !vis('leaveDlg') && !HE.open) { fromStrip = false; if (P.held && S.state !== 'replay') goOn(); } /* back from Settings: the count of three, then the play goes on */
  const set = on && s === 'set' && S.state === 'presnap' && !P.held; if (open && !(s === 'set' && S.state === 'presnap' && !busy && !P.held)) closeBar(); if (open) { bar.classList.toggle('wait', !!S.hotSeq); draw(); }
  const g = on && s === 'live' && !P.held && canG(), f = on && s === 'live' && !P.held && canFlip(), key = [on, set && !open && isPlayMode(), g, f, !!S.flipQ, on && s === 'res', canRedoNow(s), bd].join();
  if (on || bd) place(); if (key === L) return; L = key; strip.hidden = !(on || bd) || s === 'pick' && root.classList.contains('pmNo'); $q('#pmS').hidden = bd; adj.hidden = !(set && !open && isPlayMode()); live.hidden = !(g || f); live.children[0].hidden = !g; live.children[1].hidden = !f; live.children[1].classList.toggle('on', !!S.flipQ); live.children[0].style.display = g ? '' : 'none'; live.children[1].style.display = f ? '' : 'none'; res.hidden = !(on && s === 'res'); res.children[0].style.display = canRedoNow(s) ? '' : 'none';
}
const canRedoNow = s => s === 'res' && !!guard(canRedo); setInterval(tick, 90);
new MutationObserver(() => { for (const e of document.querySelectorAll('#drawer *')) if (!e.children.length && e.textContent.startsWith('Point at a setting')) e.textContent = 'Tap a setting to see what it does.'; }).observe($q('#drawer'), { childList: true, subtree: true });
/* the route list stays where it was scrolled to when a route is picked */
{ const he = $q('#hotEd'); let y = 0; if (he) { he.addEventListener('scroll', e => { if (e.target.scrollTop !== undefined && e.target.querySelector('.he-rt-b')) y = e.target.scrollTop; }, true);
  new MutationObserver(() => { if (he.hidden) { y = 0; return; } let b = he.querySelector('.he-rt-b'); while (y && b && b !== he) { if (b.scrollHeight > b.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(b).overflowY)) { b.scrollTop = y; break; } b = b.parentElement; } }).observe(he, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); } }
window.PHONEMORE = { menu, how, why, shut, tick, place, get open() { return open; } };
})();
