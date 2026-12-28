/* ===== MOVE YOUR BUTTONS (phone only), loaded after phone-play.js. Opened from Settings or from the pause screen.
   Drag any button, the score or the clock; pinch or use the slider to size it; a second slider for how see-through it is; extra buttons in a tray; undo and reset. The buttons on this screen are
   copies at the exact size and place they have in a play. Nothing can end up off the edge, under the cutout or on top of something else: a drop on a taken spot slides to the nearest free one, and
   a button stops growing when it has no more room. Saved on this phone after every change. ===== */
(function () {
'use strict';
if (!window.PHONEPLAY) return;
const P = PHONEPLAY, { ITEMS, LAY } = P, clamp01 = v => Math.min(1, Math.max(0, v)), KS = Object.keys(ITEMS), SPLIT = /\/try\//.test(location.pathname); /* try pages: one speed for looking side to side, one for up and down */
const st = document.createElement('style'); st.textContent = `
#phud{position:fixed;inset:0;z-index:2000;color:#fff;font:600 17px/1.2 var(--body);user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;overflow:hidden;background:#1f5b2b repeating-linear-gradient(90deg,#1f5b2b 0 11.8%,#e9f2ea55 11.8% 12%,#226330 12% 23.8%,#e9f2ea55 23.8% 24%);background-size:cover;background-position:center}
#phud[hidden],#phud [hidden]{display:none!important}
#phud button{all:unset;box-sizing:border-box;-webkit-tap-highlight-color:transparent;cursor:pointer;text-align:center;font:italic 800 21px/1 var(--display);text-transform:uppercase;touch-action:manipulation}#phud button:active{filter:brightness(1.3)}
#phud .safe{position:absolute;left:var(--gl);right:var(--gr);top:var(--gt);bottom:var(--gb);outline:2px dashed rgba(255,255,255,.28);pointer-events:none}
#phud .it.glide{transition:transform .2s cubic-bezier(.2,.8,.3,1)}#phud .mark{position:absolute;left:0;top:0;border-radius:18px;box-shadow:0 0 0 3px #ffc94a;pointer-events:none}#phud .mark.bad{box-shadow:0 0 0 3px #ff5c4d}#phud .mark.glide{transition:transform .2s cubic-bezier(.2,.8,.3,1)}
#phud .fix{position:absolute;right:var(--gr);top:var(--gt);width:52px;height:52px;background:rgba(8,12,20,.4);border-radius:16px;opacity:.7;display:grid;place-items:center;pointer-events:none}#phud .fix::before{content:'';width:18px;height:20px;border:solid #fff;border-width:0 6px;box-sizing:border-box}
#phud .pan{position:absolute;left:0;top:0;width:396px;background:#0b0e15;padding:12px 14px 14px;display:grid;grid-template-columns:minmax(0,1fr);gap:10px;transition:transform .22s cubic-bezier(.2,.8,.3,1),opacity .12s;clip-path:polygon(14px 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%,0 14px)}#phud .pan.away{opacity:0;pointer-events:none}
#phud .top{display:flex;align-items:center;gap:8px}#phud .top b{flex:1;font:italic 800 29px/1 var(--display);text-transform:uppercase;white-space:nowrap}
#phud .b{height:44px;padding:0 13px;background:#1d2230;display:grid;place-items:center;clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)}#phud .b.g{background:#d9a941;color:#14110a}#phud .b.off{opacity:.35}
#phud .sl{display:grid;grid-template-columns:104px 1fr 56px;align-items:center;gap:8px;height:42px}#phud .sl em{font-style:normal;text-align:right;font:italic 800 21px/1 var(--display)}#phud .tr{position:relative;height:42px;touch-action:none}#phud .tr::before{content:'';position:absolute;left:0;right:0;top:18px;height:6px;background:#39415a}#phud .tr i{position:absolute;left:0;top:18px;height:6px;background:#d9a941}#phud .tr u{position:absolute;top:5px;width:22px;height:32px;margin-left:-11px;background:#fff;clip-path:polygon(6px 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%,0 6px)}
#phud .bot{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:8px}#phud .bot .b{padding:0 6px;font-size:19px}
#phud .tray{display:flex;gap:9px;overflow-x:auto;touch-action:pan-x;scrollbar-width:none;margin:0 -14px;padding:0 14px}#phud .tray::-webkit-scrollbar{display:none}#phud .tray button{flex:none;width:88px;height:92px;background:#1d2230;display:grid;align-content:center;justify-items:center;gap:6px;touch-action:pan-x;font-size:18px}#phud .tray svg{width:36px;height:36px}#phud .tray .nm{white-space:nowrap}
#phud .two{display:grid;margin:-6px 0 -6px}#phud .two .sl{grid-template-columns:112px 1fr 56px;height:40px}#drawer .set.phoff{display:none!important}
#phud .say{color:#cfd4df;min-height:20px}
#drawer .setnav #sPhud{all:unset;box-sizing:border-box;cursor:pointer;flex:none;margin:0 12px 8px;padding:10px 12px;background:#d9a941;color:#14110a;font:italic 800 21px/1.05 var(--display);text-transform:uppercase;clip-path:polygon(9px 0,100% 0,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%,0 9px)}
`; document.head.appendChild(st);

const el = document.createElement('div'); el.id = 'phud'; el.hidden = true;
el.innerHTML = '<div class="safe"></div><div class="fix"></div><div class="stage"></div><div class="mark" hidden></div><div class="pan"><div class="top"><b></b><button type="button" class="b" data-a="undo">Undo</button><button type="button" class="b g" data-a="done">Done</button></div><div class="body"></div><div class="bot"></div></div>';
document.body.appendChild(el);
const q = s => el.querySelector(s), stage = q('.stage'), mark = q('.mark'), pan = q('.pan'); let sel = null, BX = null, R = {}, C = {}, undo = [], tray = false, open = false;

const saveAll = () => { if (!P.save()) say('This phone is not letting the game save. The layout stays until you close it.'); };
const snap = () => { undo.push(JSON.stringify(LAY)); if (undo.length > 40) undo.shift(); };
const say = t => { const s = q('.say'); if (s) s.textContent = t; };
const W = k => ITEMS[k].w * LAY.it[k].s, H = k => ITEMS[k].h * LAY.it[k].s;
const busy = k => [{ x: BX.r - 52, y: BX.t, w: 52, h: 52 }, ...KS.filter(o => o !== k && LAY.it[o].on).map(o => R[o])], hit = (r, k) => busy(k).some(o => P.hits(r, o));
const inside = r => ({ x: Math.min(BX.r - r.w, Math.max(BX.l, r.x)), y: Math.min(BX.b - r.h, Math.max(BX.t, r.y)), w: r.w, h: r.h });
function put(k, r, glide) { /* exactly where the finger says, to the pixel */
  R[k] = r; const e = C[k], t = 'translate(' + r.x.toFixed(2) + 'px,' + r.y.toFixed(2) + 'px)'; e.classList.toggle('glide', !!glide); e.style.transform = t + ' scale(' + LAY.it[k].s.toFixed(4) + ')'; e.style.opacity = LAY.it[k].o;
  if (k === sel) { mark.hidden = false; mark.classList.toggle('glide', !!glide); mark.style.transform = t; mark.style.width = r.w.toFixed(1) + 'px'; mark.style.height = r.h.toFixed(1) + 'px'; }
}
function keep(k) { if (LAY.it.pl.ab) { LAY.it.pl.ab = false; if (k !== 'pl' && R.pl) keep('pl'); } /* once anything is moved, the left pass stays where it is instead of following the joystick */ const r = R[k], a = BX.r - BX.l - r.w, b = BX.b - BX.t - r.h; LAY.it[k].u = a > 0 ? clamp01((r.x - BX.l) / a) : 0; LAY.it[k].v = b > 0 ? clamp01((r.y - BX.t) / b) : 0; }
function draw() { /* everything from the saved layout */
  P.layout(); BX = P.box(); stage.textContent = ''; R = {}; C = {};
  for (const k of KS) { if (!LAY.it[k].on) continue; const e = P.els[k].cloneNode(true); e.classList.remove('off', 'cool', 'hit', 'aside', 'lk'); e.style.pointerEvents = 'none'; if (k === 'score') e.innerHTML = '<em>3rd &amp; 6</em><small>Own 42</small><span>7 pts</span>'; else if (k === 'clock') e.innerHTML = '<span>1:42</span>'; else if (k === 'stick') e.firstChild.style.transform = ''; else if (ITEMS[k].both) { e.classList.remove('run'); e.innerHTML = P.icons.BALL; } C[k] = e; stage.appendChild(e); const p = P.POS[k]; put(k, { x: p.x, y: p.y, w: p.w, h: p.h }); }
  if (sel && !LAY.it[sel].on) sel = null; pick(sel);
}

/* ---------- the little panel: it steps aside for whatever you are holding ---------- */
const pct = v => Math.round(v * 100) + '%';
const spd = v => v.toFixed(2) + '×';
const slider = (id, name, v, a, b, txt) => '<div class="sl" data-s="' + id + '" data-a="' + a + '" data-b="' + b + '"><span>' + name + '</span><div class="tr"><i style="width:' + (v - a) / (b - a) * 100 + '%"></i><u style="left:' + (v - a) / (b - a) * 100 + '%"></u></div><em>' + txt + '</em></div>';
function panel() {
  const L = sel && LAY.it[sel]; q('.top b').textContent = tray ? 'Extra buttons' : sel ? ITEMS[sel].n : 'Your buttons'; q('[data-a=undo]').classList.toggle('off', !undo.length); let h = '', f = '';
  if (tray) { const X = KS.filter(k => !LAY.it[k].on); h = '<div class="tray">' + (X.map(k => '<button type="button" data-k="' + k + '">' + (ITEMS[k].ic || (ITEMS[k].info ? '' : P.icons.BALL)) + '<span class="nm">' + ITEMS[k].n + '</span></button>').join('') || '<div class="say">Every button is on the screen.</div>') + '</div>'; f = '<button type="button" class="b" data-a="back">Back</button>'; }
  else if (sel) { h = slider('s', 'Size', L.s, .6, 2, pct(L.s)) + slider('o', 'See-through', 1 - L.o, 0, .8, pct(1 - L.o)); f = '<button type="button" class="b" data-a="tray">Extra buttons</button>' + (sel === 'stick' ? '' : '<button type="button" class="b" data-a="drop">Take off</button>'); }
  else { h = '<div class="say">Drag anything. Pinch to size it.</div>' + (SPLIT ? '<div class="two">' + slider('aim', 'Look left/right', LAY.aim, .3, 2.5, spd(LAY.aim)) + slider('aimv', 'Look up/down', LAY.aimv, .3, 2.5, spd(LAY.aimv)) + '</div>' : slider('aim', 'Aim speed', LAY.aim, .5, 2, pct(LAY.aim))); f = '<button type="button" class="b" data-a="tray">Extra buttons</button><button type="button" class="b" data-a="swipe">Swipes ' + (LAY.swipe ? 'on' : 'off') + '</button><button type="button" class="b" data-a="reset">Reset</button>'; }
  q('.body').innerHTML = h; q('.bot').innerHTML = f; seat();
}
function seat() { /* the spot where it covers the least, and never what is picked */
  const w = pan.offsetWidth, h = pan.offsetHeight, cx = (BX.l + BX.r - w) / 2, over = (a, b) => Math.max(0, Math.min(a.x + w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + h, b.y + b.h) - Math.max(a.y, b.y)); let best = null, bs = 1e12;
  for (const x of [cx, BX.l, BX.r - w, BX.l + 150, BX.r - w - 120]) for (const y of [(BX.t + BX.b - h) / 2, BX.b - h, BX.t, BX.t + 56]) { const p = { x, y }; let c = Math.abs(x - cx) * .5; for (const k in R) c += over(p, R[k]) * (k === sel ? 60 : 1); if (c < bs) { bs = c; best = p; } } pan.style.transform = 'translate(' + best.x + 'px,' + best.y + 'px)';
}
function pick(k) { sel = k; if (k) put(k, R[k]); else mark.hidden = true; mark.classList.remove('bad'); panel(); }

/* ---------- fingers ---------- */
const F = new Map(); let drag = null, pinch = null;
const at = (x, y) => { let b = null, bd = 1e9; for (const k in R) { const r = R[k]; if (x < r.x - 8 || x > r.x + r.w + 8 || y < r.y - 8 || y > r.y + r.h + 8) continue; const d = Math.hypot(x - r.x - r.w / 2, y - r.y - r.h / 2); if (d < bd) { bd = d; b = k; } } return b; };
function sizeTo(k, s, c) { /* around its own middle; pushed off an edge or a neighbour as it grows; stops when there is no more room */
  const try_ = v => { const w = ITEMS[k].w * v, h = ITEMS[k].h * v; if (w > BX.r - BX.l || h > BX.b - BX.t) return null; const r = inside({ x: c.x - w / 2, y: c.y - h / 2, w, h }); if (!hit(r, k)) return r; const o = P.open(k, r, busy(k)); return o && Math.hypot(o.x - r.x, o.y - r.y) < 70 ? o : null; };
  s = Math.min(2, Math.max(.6, s)); let r = try_(s); if (!r) { let lo = LAY.it[k].s, hi = s; if (!try_(lo)) return; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (try_(m)) lo = m; else hi = m; } s = lo; r = try_(s); } LAY.it[k].s = s; put(k, r);
}
const mid = k => ({ x: R[k].x + R[k].w / 2, y: R[k].y + R[k].h / 2 });
el.addEventListener('pointerdown', e => {
  if (e.target.closest('.pan')) { const t = e.target.closest('.tr'); if (t) { e.preventDefault(); slide(e, t); } return; } e.preventDefault(); if (!open) return; F.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { el.setPointerCapture(e.pointerId); } catch (x) {}
  if (F.size === 2 && sel) { const [a, b] = [...F.values()]; if (!drag) snap(); else { settle(); } pinch = { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), s: LAY.it[sel].s, c: mid(sel) }; pan.classList.add('away'); return; } if (F.size > 1) return;
  const k = at(e.clientX, e.clientY); tray = false; pick(k); if (k) grab(e.pointerId, k, e.clientX, e.clientY);
});
function grab(id, k, x, y) { snap(); drag = { id, k, dx: x - R[k].x, dy: y - R[k].y, x0: R[k].x, y0: R[k].y, mv: false }; }
el.addEventListener('pointermove', e => {
  const f = F.get(e.pointerId); if (!f) return; f.x = e.clientX; f.y = e.clientY;
  if (pinch) { if (F.size > 1) { const [a, b] = [...F.values()]; sizeTo(sel, pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, pinch.c); } return; }
  if (!drag || drag.id !== e.pointerId) return; const r = { x: e.clientX - drag.dx, y: e.clientY - drag.dy, w: R[drag.k].w, h: R[drag.k].h }; if (!drag.mv && Math.hypot(r.x - drag.x0, r.y - drag.y0) < 3) return; if (!drag.mv) { drag.mv = true; pan.classList.add('away'); } const i = inside(r); put(drag.k, i); mark.classList.toggle('bad', hit(i, drag.k));
});
function settle() { /* let go: stay put if the spot is free, else slide to the nearest free one */
  const d = drag; drag = null; if (!d) return; if (!d.mv) { undo.pop(); return; } const k = d.k; if (hit(R[k], k)) { const r = P.open(k, R[k], busy(k)); put(k, r || { x: d.x0, y: d.y0, w: R[k].w, h: R[k].h }, true); } mark.classList.remove('bad'); keep(k); saveAll();
}
function lift(e) {
  if (!F.delete(e.pointerId)) return; if (pinch) { if (F.size < 2) { pinch = null; keep(sel); saveAll(); F.clear(); pan.classList.remove('away'); panel(); } return; }
  if (drag && drag.id === e.pointerId) { settle(); pan.classList.remove('away'); panel(); }
}
el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
['touchstart', 'touchmove'].forEach(t => el.addEventListener(t, e => { if (e.cancelable && !(e.target.closest && e.target.closest('.pan button,.tray'))) e.preventDefault(); }, { passive: false }));
['gesturestart', 'gesturechange'].forEach(t => el.addEventListener(t, e => e.preventDefault()));

function slide(e, t) { /* the thumb of a slider follows the finger from where it is, so a touch never makes the button jump */
  const row = t.parentNode, id = row.dataset.s, a = +row.dataset.a, b = +row.dataset.b, w = t.clientWidth, x0 = e.clientX, get = () => id === 'aim' || id === 'aimv' ? LAY[id] : id === 's' ? LAY.it[sel].s : 1 - LAY.it[sel].o, v0 = get(), c = sel && mid(sel); snap(); try { t.setPointerCapture(e.pointerId); } catch (x) {}
  const mv = ev => { if (ev.pointerId !== e.pointerId) return; const v = Math.min(b, Math.max(a, v0 + (ev.clientX - x0) / w * (b - a))); if (id === 'aim' || id === 'aimv') LAY[id] = v; else if (id === 's') sizeTo(sel, v, c); else { LAY.it[sel].o = 1 - v; put(sel, R[sel]); } const n = get(), p = (n - a) / (b - a) * 100 + '%'; t.querySelector('i').style.width = t.querySelector('u').style.left = p; row.querySelector('em').textContent = SPLIT && /^aim/.test(id) ? spd(n) : pct(n); };
  const end = ev => { if (ev.pointerId !== e.pointerId) return; t.removeEventListener('pointermove', mv); t.removeEventListener('pointerup', end); t.removeEventListener('pointercancel', end); if (get() === v0) undo.pop(); else { if (sel) keep(sel); saveAll(); } q('[data-a=undo]').classList.toggle('off', !undo.length); };
  t.addEventListener('pointermove', mv); t.addEventListener('pointerup', end); t.addEventListener('pointercancel', end);
}
function add(k) { /* from the tray: its usual spot, or the nearest free one; smaller if it has to be */
  const L = LAY.it[k], d = ITEMS[k]; for (const s of [L.s, 1, .85, .7, .6]) { const w = d.w * s, h = d.h * s, r = P.open(k, { x: BX.l + (BX.r - BX.l - w) * L.u, y: BX.t + (BX.b - BX.t - h) * L.v, w, h }, busy(k)); if (!r) continue; snap(); L.on = true; L.s = s; R[k] = r; keep(k); saveAll(); sel = k; tray = false; draw(); return; } say('No room left. Make something smaller first.');
}
pan.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a; if (b.dataset.k) { add(b.dataset.k); return; }
  if (a === 'done') hide(); else if (a === 'tray') { tray = true; panel(); } else if (a === 'back') { tray = false; panel(); }
  else if (a === 'drop') { snap(); LAY.it[sel].on = false; sel = null; saveAll(); draw(); } else if (a === 'swipe') { snap(); LAY.swipe = !LAY.swipe; saveAll(); panel(); }
  else if (a === 'reset') { snap(); set(P.fresh()); sel = null; saveAll(); draw(); } else if (a === 'undo' && undo.length) { set(JSON.parse(undo.pop())); saveAll(); draw(); }
});
function set(o) { LAY.swipe = o.swipe; LAY.aim = o.aim; LAY.aimv = o.aimv; for (const k in LAY.it) Object.assign(LAY.it[k], o.it[k]); }
function show() { /* over a play that is on hold, the play itself is the background */
  el.style.backgroundImage = ''; if (!TW.on && S.state !== 'result') try { renderer.render(scene, camera); const u = renderer.domElement.toDataURL('image/jpeg', .7); if (u.length > 2000) el.style.backgroundImage = 'url(' + u + ')'; } catch (e) {}
  open = true; el.hidden = false; undo = []; sel = null; tray = false; draw();
}
function hide() { open = false; el.hidden = true; F.clear(); drag = pinch = null; stage.textContent = ''; el.style.backgroundImage = ''; P.redraw(); }
addEventListener('resize', () => { if (open) setTimeout(() => { if (open && innerWidth > innerHeight) { F.clear(); drag = pinch = null; draw(); } }, 60); });

/* the way in: the first line of the list in Settings */
const door = () => { const n = document.querySelector('#drawer .setnav'); if (!n || document.getElementById('sPhud')) return; const d = document.createElement('button'); d.type = 'button'; d.id = 'sPhud'; d.textContent = 'Your buttons'; d.addEventListener('click', e => { e.stopPropagation(); show(); }); n.prepend(d); };
/* Settings: the game's own Look sensitivity is for the mouse and did nothing on a phone. Two sliders take its place, the same two as above */
const speeds = () => { if (!SPLIT) return; const m = document.querySelector('#drawer .set[data-set=sSens]'); if (!m || m.classList.contains('phoff')) return; m.classList.add('phoff');
  for (const [k, id, nm, help] of [['aimv', 'sPhV', 'Look up/down', 'How far the view tilts when you drag your thumb up or down.'], ['aim', 'sPhH', 'Look left/right', 'How far the view turns when you drag your thumb left or right.']]) { const x = () => LAY[k].toFixed(2) + '×', d = document.createElement('div'); d.className = m.className.replace('phoff', '').trim(); Object.assign(d.dataset, { set: id, nm, help, find: nm.toLowerCase() + ' sensitivity speed aim ', deep: nm.toLowerCase() + ' sensitivity speed aim vertical horizontal ' + help.toLowerCase() });
    d.innerHTML = '<label for="' + id + '">' + nm + '</label><span class="set-v">' + x() + '</span>' + rangeT(id, .3, 2.5, .05, LAY[k], [[.3, '0.3×'], [1, '1×'], [2.5, '2.5×']]); const i = d.querySelector('input'); i.addEventListener('input', () => { LAY[k] = +i.value; d.querySelector('.set-v').textContent = x(); P.save(); }); m.after(d); } };
[['renderSettings', f => { renderSettings = f; }, renderSettings], ['openDrawer', f => { openDrawer = f; }, openDrawer]].forEach(([, set_, f0]) => set_(function () { const r = f0.apply(this, arguments); for (const f of [door, speeds]) { setTimeout(f); setTimeout(f, 250); } return r; }));
window.PHONEHUD = { show, hide, get open() { return open; }, get sel() { return sel; }, get R() { return R; } };
})();
