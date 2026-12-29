/* ===== EASY ON THE BATTERY (iPhone only). One separate file, loaded last. It does nothing unless phone.js is running, so a computer never sees any of it.
   The game draws a new picture 60 times a second whatever is on the screen. Here a screen where nothing moves gets fewer, and anything that moves gets all of them back at once:
   a play, a replay, a walk-out, the camera, a man in motion, a finger on the glass. Never slower than 20 a second while a clock runs, because the game counts at most 0.05 s a picture.
   A stronger setting (off, no switch for it yet) goes further on the still screens and draws plays a little less sharp. Plays keep 60. ===== */
(function () {
'use strict';
if (!window.PHONE || typeof frame !== 'function') return;
const KEY = (/\/try\//.test(location.pathname) ? 'pocketreads-try' : 'pocketreads') + '.phsave', $id = x => document.getElementById(x), SHARP = 1.2;
let on = false; try { on = localStorage.getItem(KEY) === '1'; } catch (e) {}

/* ---------- is anything moving? ---------- */
let down = 0, touched = 0; const touch = e => { touched = performance.now(); if (e.touches) down = e.touches.length; };
['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(k => addEventListener(k, touch, { capture: true, passive: true }));
['pointerdown', 'pointermove', 'wheel', 'keydown', 'scroll'].forEach(k => addEventListener(k, () => { touched = performance.now(); }, { capture: true, passive: true }));
const at = { x: 0, y: 0, z: 0, q: null, men: 0, yaw: 0, fov: 0 }; let moved = 0, was = '', since = 0;
function look(now) { /* after each picture: did the camera, a player or the room turn since the last one? */
  const p = camera.position, q = camera.quaternion, yaw = HLW.on ? (HLW.yaw || 0) + (HLW.pit || 0) : 0; let men = 0; if (!TW.on) for (const m of ALL) if (m.active !== false) men += Math.abs(m.x || 0) + Math.abs(m.z || 0) * 1.7;
  const turn = at.q ? 1 - Math.abs(q.x * at.q.x + q.y * at.q.y + q.z * at.q.z + q.w * at.q.w) : 1;
  if (TW.on ? Math.abs(yaw - at.yaw) > .02 : Math.abs(p.x - at.x) + Math.abs(p.y - at.y) + Math.abs(p.z - at.z) > .012 || turn > 1e-6 || Math.abs(camera.fov - at.fov) > .02 || Math.abs(men - at.men) > .01) moved = now;
  at.x = p.x; at.y = p.y; at.z = p.z; at.q = { x: q.x, y: q.y, z: q.z, w: q.w }; at.men = men; at.yaw = yaw; at.fov = camera.fov;
}
const FULL = 1000 / 60, HALF = 1000 / 30, SLOW = 50;
const scene = () => typeof WO !== 'undefined' && !!WO.on || typeof TCM !== 'undefined' && !!TCM.on || typeof TNL !== 'undefined' && !!TNL.on || !!(window.JRN && JRN.on); /* the walk-out, the touchdown camera, the tunnel walk: not in the game yet */
function gap(now) { /* how long until the next picture is worth drawing, in ms */
  const key = S.state + (PB.open ? PB.ctx : '') + (TW.on ? TW.ph : '') + (S.paused ? 'p' : ''); if (key !== was) { was = key; since = now; }
  if (S.paused && S.state === 'live' && window.PHONEPLAY && PHONEPLAY.held && now - since > 400 && !down) return 250; /* paused: the picture stands still */
  if (S.state === 'live' && !(TW.on || S.paused) || S.state === 'snapping' || S.state === 'dead' || S.state === 'replay' && (RP.playing || RP.cine) || CER.on || PG.on || FWK.on || WHIP.on || EXP.on || MEV.cine || scene()) return FULL;
  if (TW.on && TW.ph !== 'idle' && TW.ph !== 'room' && TW.ph !== 'page' || PHONE.PH.gyro) return FULL;
  if (down || now - touched < 900 || now - since < 1500 || now - moved < 250 && !(S.state === 'result' && now - since > 5000)) return FULL;
  if (TW.on) return on || TW.ph !== 'idle' ? SLOW : HALF; /* a room's page lies over the picture */
  return on || S.state === 'result' && now - since > 5000 ? SLOW : HALF;
}

/* ---------- the game's own loop, skipped when there is nothing to show ---------- */
let last = 0, prev = 0, n = 0, sum = 0, slowPhone = false; const frame0 = frame;
frame = function (now) {
  /* Low Power Mode holds the whole phone at 30 a second. Seen on a screen that costs nothing to draw, it is the phone's choice, not a slow phone: don't turn the graphics down for it */
  const raw = now - prev; prev = now; if (TW.on && TW.ph === 'idle' && raw < 120) { sum += raw; if (++n >= 90) { slowPhone = sum / n > 29 && sum / n < 38; n = sum = 0; } } else if (!TW.on || TW.ph !== 'idle') n = sum = 0;
  const g = gap(now); if (now - last < g - 6 && now >= last) { requestAnimationFrame(frame); return; }
  const a = perfAcc, k = perfN, thin = g > FULL || now - last > 1.6 * FULL && pg > FULL; last = now; pg = g; frame0(now);
  if (perfN > k) { if (thin) { perfAcc = a; perfN = k; } else if (slowPhone) perfAcc = a + (perfAcc - a) / 2; } /* the game judges its own speed by the time between pictures: only full speed ones count */
  look(now); ROOMS.tick(now);
};
let pg = FULL;
/* a room's page covers the locker room completely: after the walk in, the picture behind it isn't painted again until you walk out */
const draw0 = renderer.render; renderer.render = function (sc, cam) { if (TW.on && TW.ph === 'room' && sc === HLW.ps && performance.now() - since > 1500) return; return draw0.call(this, sc, cam); };
/* glows that pulse on cards nobody can see on a phone (the computer's play card, defense card, Snap button and guide button) kept the page repainting */
{ const st = document.createElement('style'); st.textContent = 'html.ph :is(#playCard,#defCard,#bSnap) :is(*,::before,::after),html.ph:not(.pp) #pbGuide{animation-play-state:paused!important}'; document.head.appendChild(st); }

/* ---------- the rooms' pictures leave the graphics memory while a game is on ----------
   About 170 MB of locker room pictures stayed there during every play. Three seconds after the rooms close they are let go, one a picture. When the rooms come back they are put back the way the page loads them the first time:
   the big round picture at once, the doorways one a picture. Nothing is downloaded again. */
const ROOMS = { gone: false, todo: [], back: [], off: 0,
  list() { const T = new Set(); if (HLW.ps) HLW.ps.traverse(o => { for (const m of [].concat(o.material || [])) { const add = t => { if (t && t.isTexture && t.image && t.image.src && t.image.width * t.image.height > 4e5) T.add(t); }; for (const k in m) add(m[k]); if (m.uniforms) for (const k in m.uniforms) add(m.uniforms[k].value); } }); return T; },
  tick(now) {
    if (TW.on) { ROOMS.off = 0; ROOMS.todo.length = 0; ROOMS.gone = false; const b = ROOMS.back.shift(); if (b) b(); return; }
    if (!ROOMS.off) ROOMS.off = now; const t = ROOMS.todo.pop(); if (t) return t(); if (ROOMS.gone || now - ROOMS.off < 3000) return; ROOMS.gone = true; const T = ROOMS.list();
    if (typeof HLK !== 'undefined') for (const k in HLK) { const K = HLK[k], M = K && K.g && K.g.children.find(o => o.material && o.material.uniforms && o.material.uniforms.k0), U = M && M.material.uniforms; if (!U || !K.n) continue; for (let i = 0; i < K.n; i++) { const u = U['k' + i], t = u && u.value; if (!t || !T.has(t) || !(K.got & 1 << i)) continue; T.delete(t);
      ROOMS.todo.push(() => { if (!ROOMS.none) { ROOMS.none = new THREE.DataTexture(new Uint8Array([12, 14, 20, 255]), 1, 1, THREE.RGBAFormat); ROOMS.none.needsUpdate = true; } u.value = ROOMS.none; K.got &= ~(1 << i); if (!i) K.g.visible = false; t.dispose(); const put = () => { try { renderer.initTexture(t); } catch (e) {} u.value = t; K.got |= 1 << i; if (!i) K.g.visible = true; }; if (i) ROOMS.back.push(put); else ROOMS.back.unshift(put); }); } }
    if (typeof fieldTexCache !== 'undefined') for (const k in fieldTexCache) { const t = fieldTexCache[k]; if (t && t.isTexture && t !== field.material.map) T.add(t); } /* and the painted fields of maps you are not on, 9 MB each */
    T.forEach(t => ROOMS.todo.push(() => t.dispose())); } };

/* ---------- Save battery ---------- */
const soft = () => { if (!on || curPR <= SHARP) return; perfCap = SHARP; curPR = SHARP; renderer.setPixelRatio(curPR); resize(); };
const gfx0 = applyGfx; applyGfx = function () { const r = gfx0.apply(this, arguments); soft(); return r; };
function set(v) { on = !!v; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {} applyGfx(); }
soft();
window.PHONESAVE = { ROOMS, get on() { return on; }, set, get gap() { return pg; }, get low() { return slowPhone; } };
})();
