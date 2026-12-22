/* =====================================================================
   MIYA'S PLAYBOOK: TWO HAND SIGNS BETWEEN PLAYS (the self-hosted copy only). Zach, Dec 21: "a thumbs up motioning backwards like a get out of here or back to the
   line gesture should be redo play, or a spin of my finger up like replay that in nba games".
   - Thumb jerked back over your shoulder, twice, elbow down = the same thing the R key does (so a full game and the 2-minute drill still say no redos).
   - One finger up, three circles beside your head = Watch replay.
   He stands far back, where fingers read poorly, so both are read from the arm: where the hand goes, over and over, with the elbow and the body holding still.
   A throw moves the hand once and lifts the elbow; a ball held in two hands, a raised hand and pumping both arms are each ruled out below.
   They only listen on the result card (the thumb also in a replay, the drive recap and the play screen), never during a play, before a snap or on the practice field.
   Uses BODY.lap (the body tracker's points), nothing else from body.js. Lengths are in torso lengths (shoulder to hip, about half a meter).
   ===================================================================== */
(() => {
  const dist = Math.hypot, MAX = 2600;
  /* a zigzag: the turning points of a wobble bigger than h */
  const zig = h => ({ h, d: 0, hi: null, lo: null, e: [] });
  function zag(z, t, v) { if (!z.hi || v > z.hi.v) z.hi = { t, v }; if (!z.lo || v < z.lo.v) z.lo = { t, v };
    if (z.d >= 0 && z.hi.v - v > z.h) { z.e.push(z.hi); z.d = -1; z.lo = { t, v }; return 1; } if (z.d <= 0 && v - z.lo.v > z.h) { z.e.push(z.lo); z.d = 1; z.hi = { t, v }; return -1; } if (z.e.length > 14) z.e.shift(); return 0; }
  const span = (a, f) => { let lo = 1e9, hi = -1e9; for (const q of a) { const v = f(q); if (v < lo) lo = v; if (v > hi) hi = v; } return hi - lo; }, all = (a, f) => a.every(f);
  /* how many times the hand went round its own middle, in the plane (f, g) */
  function turns(a, f, g) { let cx = 0, cy = 0, s = 0, p = null; for (const q of a) { cx += f(q); cy += g(q); } cx /= a.length; cy /= a.length; for (const q of a) { const n = Math.atan2(g(q) - cy, f(q) - cx); if (p != null) { let d = n - p; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; s += d; } p = n; } return Math.abs(s) / (2 * Math.PI); }
  function reader(cb) { let H = null, u = 0, last = -1e9, tP = -1e9; const fresh = () => { H = [0, 1].map(() => ({ q: [], c: zig(0.06), b: zig(0.12) })); }; fresh();
    function feed(L, W, t, asp) { if (t - tP > 400) fresh(); tP = t; const ok = k => L[k] && (L[k].visibility == null || L[k].visibility > 0.5); if (!L || !W || !ok(11) || !ok(12)) { fresh(); return null; }
      const mx = (L[11].x + L[12].x) / 2 * asp, my = (L[11].y + L[12].y) / 2, tor = ok(23) && ok(24) ? dist((L[23].x + L[24].x) / 2 * asp - mx, (L[23].y + L[24].y) / 2 - my) : 0, sw = dist((L[11].x - L[12].x) * asp, L[11].y - L[12].y), n = Math.max(tor, sw * 1.2); if (!(n > 0.03)) return null; u = u && t - last < 1e9 ? u + (n - u) * (n > u ? 0.2 : 0.03) : n;
      for (const k of [0, 1]) { const S = L[11 + k], E = L[13 + k], P = L[15 + k], I = L[19 + k], h = H[k], out = k ? -1 : 1; /* the left arm is on the right of a camera picture */
        h.q.push({ t, ok: ok(13 + k) && ok(15 + k), x: (P.x - S.x) * asp / u * out, y: (S.y - P.y) / u, z: (W[15 + k].z - W[11 + k].z) / 0.5, ey: (S.y - E.y) / u, ex: (E.x - S.x) * asp / u * out, iy: (S.y - I.y) / u, ix: (I.x - S.x) * asp / u * out, mx: mx / u, my: my / u, wx: P.x * asp / u, wy: P.y / u }); while (h.q.length && t - h.q[0].t > MAX) h.q.shift(); }
      for (const k of [0, 1]) { const h = H[k], o = H[1 - k], q = h.q[h.q.length - 1]; if (zag(h.c, t, (q.x + q.ix) / 2) && t - last > 1500 && circle(h)) { last = t; fresh(); cb('replay', k); return 'replay'; } if (zag(h.b, t, q.z + q.y) === 1 && t - last > 1500 && thumb(h, o)) { last = t; fresh(); cb('redo', k); return 'redo'; } }
      return null; }
    const still = a => span(a, q => q.mx) < 0.22 && span(a, q => q.my) < 0.18;
    const near = (e, n, lo, hi, a, b) => { for (let i = e.length - n; i < e.length; i++) { const v = Math.abs(e[i].v - e[i - 1].v), d = e[i].t - e[i - 1].t; if (v < lo || v > hi || d < a || d > b) return false; } return true; };
    /* three circles: six swings side to side, about the same size and pace, with the forearm up and the elbow in place */
    function circle(h) { const e = h.c.e, n = 6; if (e.length < n + 1 || !near(e, n, 0.07, 0.8, 80, 560)) return false; const s = e.slice(-n - 1), A = h.q.filter(q => q.t >= s[0].t - 1), sz = s.slice(1).map((p, i) => Math.abs(p.v - s[i].v)); if (Math.max(...sz) > Math.min(...sz) * 3 || A.length < 10) return false;
      return all(A, q => q.ok && q.y - q.ey > 0.25 && q.y > -0.2 && q.iy > -0.05) && span(A, q => q.ey) < 0.35 && span(A, q => q.ex) < 0.45 && span(A, q => q.y) < 0.7 && still(A); }
    /* two jerks back over the shoulder: back, forward, back. The elbow stays low (a windup lifts it), the other hand is away and quiet (a held ball, pumping arms) */
    function thumb(h, o) { const e = h.b.e, n = 3; if (e.length < n + 1 || !near(e, n, 0.2, 1.8, 70, 650)) return false; const s = e.slice(-n - 1), t0 = s[0].t - 1, A = h.q.filter(q => q.t >= t0), O = o.q.filter(q => q.t >= t0); if (A.length < 7) return false;
      const top = [s[1], s[3]].map(p => A.find(q => q.t === p.t)); if (top.some(q => !q || q.y < -0.3 || q.z < -0.55 || q.x > 0.9 || q.x < -0.35) || Math.abs(s[1].v - s[3].v) > 0.35) return false;
      if (!all(A, q => q.ok && q.ey < -0.22 && q.y - q.ey > 0.12) || span(A, q => q.ey) > 0.35 || !still(A)) return false; if (span(O, q => q.wx) > 0.4 || span(O, q => q.wy) > 0.4 || A.some((q, i) => O[i] && dist(q.wx - O[i].wx, q.wy - O[i].wy) < 0.35)) return false;
      const x = span(A, q => q.x), b = Math.max(span(A, q => q.z), span(A, q => q.y)); return x < b * 0.6 || Math.max(turns(A, q => q.x, q => q.z), turns(A, q => q.x, q => q.y)) < 0.8; }
    return { feed, fresh, H: () => H }; }
  if (typeof module !== 'undefined') { module.exports = { reader }; return; }

  const B = window.BODY; if (!B) return; const HS = B.HSIGN = { last: '', reader };
  const cardUp = () => S.state === 'result' && !RC.open && !PB.open && !document.getElementById('result').hidden;
  /* where each sign means something right now */
  function can(k) { if (!B.cfg.hands || B.couch || B.off || B.hold || S.paused || drawerKind || B.bodyOn || window.SETUP && SETUP.on || B.RG && B.RG.on || EXP.on || LATE() || document.querySelector('#expPanel,#leaveDlg:not([hidden]),#gameDlg:not([hidden])')) return false;
    if (k === 'replay') return cardUp() && !!(S.lastEntry && S.lastEntry.rec); return cardUp() || S.state === 'replay' && !RP.cine && !RP.film || RC.open || PB.open && PB.ctx === 'call' && S.state === 'presnap'; }
  let since = 0, was = '', lap = null; const LATE = () => performance.now() - since < 700; /* the arm is still coming down from the play */
  const key = k => ['keydown', 'keyup'].forEach(n => document.body.dispatchEvent(new KeyboardEvent(n, { key: k, bubbles: true })));
  function note(txt) { let e = document.getElementById('signNote'); if (!e) { e = document.createElement('div'); e.id = 'signNote'; e.setAttribute('role', 'status'); e.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:100002;pointer-events:none;padding:10px 18px;background:rgba(10,12,18,.88);border-left:4px solid #ffd34d;color:#fff;font:italic 800 26px/1.1 "Barlow Condensed",Inter,sans-serif'; document.body.appendChild(e); } e.textContent = txt; e.style.display = ''; clearTimeout(note.t); note.t = setTimeout(() => { e.style.display = 'none'; }, 1800); }
  function act(k, hand) { if (!can(k)) return; if (B.HM && B.HM.on && B.HM.pw !== false && hand === (B.cfg.hand === 'L' ? 1 : 0)) return; /* that hand is the hand mouse right now */ HS.last = k; HS.at = performance.now(); note(k === 'redo' ? 'Thumb back: redo' : 'Finger circle: replay'); B.did = k === 'redo' ? 'Thumb back: redo' : 'Finger circle: replay';
    if (k === 'replay') { const b = document.getElementById('rReplay'); if (b) b.click(); else openReplay(S.lastEntry); } else if (S.state === 'replay') backADown(); else key('r'); }
  const R = HS.R = reader(act); HS.act = act; HS.can = can;
  (function step() { requestAnimationFrame(step); try { const st = S.state + (PB.open ? PB.ctx : '') + (RC.open ? 'r' : ''); if (st !== was) { was = st; since = performance.now(); R.fresh(); }
    const l = B.lap; if (!l || l === lap) return; lap = l; if (!can('redo') && !can('replay')) { R.fresh(); return; } const v = B.vid; R.feed(l.L, l.W, l.t, v && v.videoWidth ? v.videoWidth / v.videoHeight : 16 / 9); } catch (e) { if (!HS.err) console.error(HS.err = e); } })();
})();
