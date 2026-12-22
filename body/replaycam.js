/* =====================================================================
   MIYA'S PLAYBOOK: YOU IN THE REPLAY (the self-hosted copy only). Zach, Dec 21: "the clip should show when i replay and save it an option to show me in the corner,
   with lines over me", with what the camera is reading (Bullet, Pump fake, Juke...), Rushing, and the yards counting up live, "in the camera screen".
   While the camera is on, each play keeps small pictures of you, the tracker's points, every call the reader makes and the yards, all stamped with the play's own
   clock (S.t). A replay runs on that same clock, so slow motion, pausing and dragging the bar all line up by themselves.
   - The calls come from the reader itself: it already writes each thing it reads to BODY.did, and this file only listens to that. A throw from a click or a key is
     marked as one, so it never looks like your arm was read.
   - Nothing is sent anywhere. Pictures stay in memory and are gone when the page closes, unless you save the clip with the heart: then they go in this browser's
     own storage next to the clip, and are deleted once the clip is gone from the trash.
   - Tracking comes first: pictures are taken from the camera and squeezed in a worker, off the game's thread, and fewer are kept whenever the body is read slowly.
   Uses BODY.vid, BODY.lap, BODY.rel, BODY.did, BODY.perf. No sound is recorded.
   ===================================================================== */
(() => {
  const B = window.BODY; if (!B || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return;
  const ME = B.ME = { takes: new Map(), cur: null, on: true, max: 160e6, fps: 30, ms: 0 };
  const KEY = 'pocketreads.meCorner'; try { ME.on = localStorage.getItem(KEY) !== '0'; } catch (e) {}
  const wall = () => performance.timeOrigin + performance.now(), cl = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------------- the worker: camera frame -> small JPEG ---------------- */
  const SRC = `let on = false, gap = 0, last = 0, busy = 0, cv = null, g = null, run = 0; const W = 480;
    const take = (f, w, h, t) => { const H = Math.round(W * h / w) & ~1; if (!cv || cv.height !== H) { cv = new OffscreenCanvas(W, H); g = cv.getContext('2d', { alpha: false }); }
      const t0 = performance.now(); g.drawImage(f, 0, 0, W, H); f.close(); busy++; cv.convertToBlob({ type: 'image/jpeg', quality: 0.72 }).then(b => b.arrayBuffer()).then(b => postMessage({ t, b, ms: performance.now() - t0 }, [b])).catch(() => {}).finally(() => busy--); };
    const now = () => performance.timeOrigin + performance.now(), due = t => on && busy < 2 && t - last >= gap - 6;
    onmessage = async e => { const m = e.data; if (m.on != null) { on = m.on; gap = 1000 / m.fps; }
      if (m.bmp) { take(m.bmp, m.bmp.width, m.bmp.height, m.t); }
      if (m.stream) { const id = ++run, rd = m.stream.getReader(); for (;;) { let r; try { r = await rd.read(); } catch (x) { break; } if (r.done) break; const f = r.value, t = now(); if (id === run && due(t)) { last = t; take(f, f.displayWidth, f.displayHeight, t); } else f.close(); } } };`;
  let wk = null, src = null, track = null, rvfc = 0;
  function attach() { /* a copy of the camera's own track goes straight to the worker (Chrome); other browsers hand it one small picture at a time */
    const v = B.vid, st = v && v.srcObject; if (!st || !st.active) { detach(); return false; } if (src === st) return true; detach();
    if (!wk) { wk = new Worker(URL.createObjectURL(new Blob([SRC], { type: 'text/javascript' }))); wk.onmessage = got; } src = st;
    try { if (typeof MediaStreamTrackProcessor === 'undefined') throw 0; track = st.getVideoTracks()[0].clone(); const r = new MediaStreamTrackProcessor({ track }).readable; wk.postMessage({ stream: r }, [r]); }
    catch (e) { if (track) track.stop(); track = null; if (!v.requestVideoFrameCallback) return true; const id = ++rvfc; let last = 0; const f = () => { if (id !== rvfc) return; v.requestVideoFrameCallback(f); const t = wall(); if (!ME.cur || !ME.rec || t - last < 1000 / Math.min(ME.fps, 15) - 6) return; last = t; createImageBitmap(v).then(bmp => wk.postMessage({ bmp, t }, [bmp])).catch(() => {}); }; v.requestVideoFrameCallback(f); }
    return true; }
  function detach() { rvfc++; if (track) track.stop(); track = null; src = null; } /* the copy is stopped too, or the camera light would stay on */

  /* ---------------- while you play: one take per play ---------------- */
  const clock = []; /* [wall ms, play clock]: turns the moment a picture was taken into the play's own time */
  const playT = w => { let i = clock.length - 1; if (i < 0 || w < clock[0][0] - 50) return null; while (i > 0 && clock[i][0] > w) i--; const a = clock[i], b = clock[i + 1]; if (!b) return w - a[0] < 120 ? a[1] : null; return a[1] + (b[1] - a[1]) * cl((w - a[0]) / (b[0] - a[0] || 1), 0, 1); };
  function got(e) { const m = e.data, T = ME.cur || ME.tail; ME.ms += (m.ms - ME.ms) * 0.1; if (!T) return; const t = playT(m.t); if (t == null) return; const F = T.f, l = F[F.length - 1]; if (l && t <= l.t + 0.004) return; F.push({ t, b: m.b }); T.size += m.b.byteLength; }
  function begin() { if (!attach()) return; clock.length = 0; ME.tail = null; const id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); ME.cur = { id, rec: S.rec, f: [], p: [], c: [], y: [], size: 0, over: null }; ME.lap = null; ME.rel = null; ME.fpsT = 0; power(true); }
  function power(v) { if (ME.rec === v && !v) return; ME.rec = v; if (wk) wk.postMessage({ on: v, fps: ME.fps }); }
  function finish() { const T = ME.cur; ME.cur = null; power(false); if (!T) return; ME.tail = T; setTimeout(() => { if (ME.tail === T) ME.tail = null; }, 400); /* the last pictures are still on their way */
    if (T.f.length < 5 || !T.rec.meta) return; T.rec.meta.meId = T.id; delete T.rec; ME.takes.set(T.id, T);
    let sum = 0; const L = [...ME.takes.values()].reverse(); for (const q of L) { sum += q.size; if (sum > ME.max && q !== T) ME.takes.delete(q.id); } } /* the oldest plays let go of their pictures first */
  const call = (txt, by) => { const T = ME.cur; if (T && S.state === 'live') T.c.push({ t: S.t, txt, by: by || '' }); };
  /* what the reader says it read, in its own words */
  function heard(s) { let m; if ((m = /^Arm throw: (\w+)/.exec(s))) { ME.armT = performance.now(); return call(ttLabel(m[1])); } if (/^Pump fake/.test(s)) return call('Pump fake'); if ((m = /^Body move: (\w+)( left| right)?/.exec(s))) return call(m[1] + (m[2] || '')); if (/^Fist: bullet/.test(s)) return call('Fist: bullet'); if (/^Open hand: touch/.test(s)) return call('Open hand: touch'); }
  { let v = B.did; Object.defineProperty(B, 'did', { configurable: true, enumerable: true, get: () => v, set: s => { v = s; if (ME.cur) try { heard(String(s)); } catch (e) { console.error(e); } } }); }
  function step() { requestAnimationFrame(step); try {
      const live = S.state === 'live' && S.rec && !S.planning, T = ME.cur;
      if (!T) { if (live && B.vid && !B.couch && S.t < 0.5 && ME.seen !== S.rec) { ME.seen = S.rec; begin(); } else if (src && (!B.vid || B.vid.srcObject !== src)) detach(); return; }
      if (S.rec !== T.rec || !(S.state === 'live' || S.state === 'dead')) { finish(); return; } if (B.vid.srcObject !== src) { detach(); finish(); return; }
      if (S.paused) { if (ME.rec) power(false); return; }
      const now = wall(); clock.push([now, S.t]); if (clock.length > 400) clock.splice(0, 200);
      if (now - ME.fpsT > 700 || !ME.rec) { ME.fpsT = now; const n = B.perf().body, f = n && n < 14 ? 8 : n && n < 18 || ME.ms > 40 ? 15 : 30; if (f !== ME.fps || !ME.rec) { ME.fps = f; power(true); } }
      if (B.lap && B.lap !== ME.lap) { ME.lap = B.lap; const t = playT(performance.timeOrigin + B.lap.t), l = T.p[T.p.length - 1]; if (t != null && (!l || t > l.t)) { const a = new Float32Array(100); B.lap.L.forEach((q, k) => { a[k * 3] = q.x; a[k * 3 + 1] = q.y; a[k * 3 + 2] = q.visibility == null ? 1 : q.visibility; }); a[99] = B.cfg.head !== 'off' && B.face && B.rel != null ? B.rel : 999; T.p.push({ t, a }); } }
      if (S.state === 'live') { if (S.releaseT && S.releaseT !== ME.rel) { ME.rel = S.releaseT; if (!(performance.now() - ME.armT < 1500)) call(ttLabel(S.throwInfo && S.throwInfo.type || S.throwType), 'click'); }
        const c = S.carrier, rush = c === qbP && (S.crossed || S.rbCarry) || S.phase === 'pre' && S.scramble && c !== qbP, y = c && c.team === 'off' && (c !== qbP || S.crossed || S.rbCarry) ? Math.min(c.z, 100) - S.los : null, l = T.y[T.y.length - 1]; if (!l || S.t > l[0]) T.y.push([S.t, rush ? 1 : 0, y == null ? null : Math.round(y)]); }
      else if (T.over == null) T.over = S.t;
    } catch (e) { if (!ME.err) console.error(ME.err = e); } }
  requestAnimationFrame(step);

  /* ---------------- clips you save keep their pictures, in this browser only ---------------- */
  let dbP = null; const db = () => dbP = dbP || new Promise((ok, no) => { const r = indexedDB.open('pocketreads-me', 1); r.onupgradeneeded = () => r.result.createObjectStore('takes', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const run = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const tx = d.transaction('takes', mode), q = f(tx.objectStore('takes')); tx.oncomplete = () => ok(q.result); tx.onerror = tx.onabort = () => no(tx.error); }); };
  const idOf = e => e && e.rec && e.rec.meta && e.rec.meta.meId;
  { const was = toggleSaveClip; toggleSaveClip = function (e) { const r = was.apply(this, arguments); const T = r && ME.takes.get(idOf(e)); if (T) run('readwrite', s => s.put(T)).catch(() => toast('Clip saved, but there was no room for your camera video')); return r; }; }
  setTimeout(async () => { try { if (!CDB.ok) return; const list = await cdbGet('clips'); if (!list) return; const keep = new Set(list.concat(clipTrash).map(idOf)); const all = await run('readonly', s => s.getAllKeys()); for (const k of all) if (!keep.has(k) && !ME.takes.has(k)) await run('readwrite', s => s.delete(k)); } catch (e) {} }, 30000);
  function takeOf(e) { const id = idOf(e); if (!id) return null; const T = ME.takes.get(id); if (T) return T; if (ME.ask !== id) { ME.ask = id; run('readonly', s => s.get(id)).then(q => { if (q) ME.takes.set(id, q); }).catch(() => {}); } return null; }

  /* ---------------- the picture: you, the lines, and a strip under it that never covers your face or arm ---------------- */
  const W = 640, STRIP = 92, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = W; cv.height = 360 + STRIP; ME.cv = cv;
  const LINES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];
  const at = (A, t, k) => { let a = 0, b = A.length; while (a < b) { const m = (a + b) >> 1; if (k(A[m]) <= t) a = m + 1; else b = m; } return a - 1; }, tt = q => q.t;
  function pic(T, i) { const D = T.d = T.d || new Map(); for (let k = i; k < Math.min(T.f.length, i + 8); k++) if (!D.has(k)) { const o = { im: null }; D.set(k, o); createImageBitmap(new Blob([T.f[k].b], { type: 'image/jpeg' })).then(im => { if (D.get(k) === o) o.im = im; else im.close(); }).catch(() => {}); }
    for (const [k, o] of D) if (k < i - 3 || k > i + 10) { if (o.im) o.im.close(); D.delete(k); } for (let k = i; k >= i - 3; k--) { const o = D.get(k); if (o && o.im) return o.im; } return null; }
  function points(T, t) { const P = T.p, i = at(P, t, tt), a = P[i], b = P[i + 1]; if (!a) return b && b.t - t < 0.15 ? b.a : null; if (!b || b.t - a.t > 0.4) return t - a.t < 0.2 ? a.a : null; const u = (t - a.t) / (b.t - a.t), o = new Float32Array(100); for (let k = 0; k < 99; k++) o[k] = k % 3 === 2 ? Math.min(a.a[k], b.a[k]) : a.a[k] + (b.a[k] - a.a[k]) * u; o[99] = a.a[99] === 999 || b.a[99] === 999 ? a.a[99] : a.a[99] + (b.a[99] - a.a[99]) * u; return o; }
  /* what the strip says at a moment: a call pops for a second, then Rushing if you are running; the yards count up and end on the play's official number */
  function says(T, t, e) { const over = T.over != null && t >= T.over, C = T.c, ci = at(C, t, tt), c = C[ci], y = T.y[at(T.y, t, q => q[0])]; let l = '', by = '', age = 9, r = '';
    if (over && e) { l = e.result || ''; age = t - T.over; const n = e.yds || 0; r = n || /^(Complete|Touchdown|QB run|RB run|Sack)/.test(l) ? yd(n) : ''; }
    else { const rush = y && y[1]; if (c && (!rush || t - c.t < 1.2)) { l = c.txt; by = c.by; age = t - c.t; } else if (rush) l = 'Rushing'; if (y && y[2] != null) r = yd(y[2]); }
    return { l: l.toUpperCase(), by, age, r }; }
  ME.says = says;
  const yd = n => (n > 0 ? '+' : n < 0 ? '\u2212' : '') + Math.abs(n) + (Math.abs(n) === 1 ? ' YD' : ' YDS');
  function paint(T, t, e) { const i = Math.max(0, at(T.f, t, tt)), im = pic(T, i), o = says(T, t, e), key = [T.id, i, !!im, t.toFixed(3), o.l, o.r].join('|'); if (key === ME.key) return; ME.key = key;
    const H = im ? Math.round(W * im.height / im.width) : cv.height - STRIP; if (cv.height !== H + STRIP) cv.height = H + STRIP;
    if (im) { g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(im, 0, 0, W, H); g.restore(); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, W, H); const p = points(T, t); if (p) { g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); lines(p, H); g.restore(); } } else if (!ME.key0) { g.fillStyle = '#0a101e'; g.fillRect(0, 0, W, H); }
    g.fillStyle = '#0a101e'; g.fillRect(0, H, W, STRIP); g.fillStyle = '#ffc83d'; g.fillRect(0, H, W, 4);
    const F = ME.font = ME.font || (getComputedStyle(document.body).getPropertyValue('--display').trim() || 'Arial Narrow'), font = s => 'italic 800 ' + s + 'px ' + F + ', Arial Narrow, sans-serif', my = H + STRIP / 2 + 4; g.textBaseline = 'middle';
    let s = 64; const room = () => { g.font = font(s); return g.measureText(o.l).width + (o.r ? g.measureText(o.r).width + 34 : 0) + (o.by ? 144 : 0) + 36; }; while (s > 28 && room() > W) s -= 2;
    const pop = 1 + 0.16 * cl(1 - o.age / 0.18, 0, 1); g.save(); g.translate(18, my); g.scale(pop, pop); g.font = font(s); g.fillStyle = !o.l ? '#fff' : o.by ? 'rgba(255,255,255,.75)' : '#ffc83d'; g.textAlign = 'left'; g.fillText(o.l, 0, 0); const lw = g.measureText(o.l).width; if (o.by) { g.font = '600 20px Arial, sans-serif'; g.fillText('not your arm', lw + 14, 6); } g.restore();
    if (o.r) { g.font = font(s); g.fillStyle = '#fff'; g.textAlign = 'right'; g.fillText(o.r, W - 18, my); g.textAlign = 'left'; } }
  function lines(p, H) { const X = k => (1 - p[k * 3]) * W, Y = k => p[k * 3 + 1] * H, ok = k => p[k * 3 + 2] > 0.5; g.lineCap = 'round'; g.lineWidth = 6; g.strokeStyle = '#5fe08a'; g.beginPath(); LINES.forEach(([a, b]) => { if (ok(a) && ok(b)) { g.moveTo(X(a), Y(a)); g.lineTo(X(b), Y(b)); } }); g.stroke();
    g.fillStyle = '#5fd4ff'; [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach(k => { if (ok(k)) { g.beginPath(); g.arc(X(k), Y(k), 7, 0, 7); g.fill(); } });
    if (!ok(0)) return; const sw = Math.hypot(X(11) - X(12), Y(11) - Y(12)), R = Math.max(sw * 0.3, 16), cx = (X(7) + X(8)) / 2, cy = Y(0) - R * 0.12; g.lineWidth = 4; g.strokeStyle = '#ff9d5c'; g.beginPath(); g.ellipse(cx, cy, R * 0.85, R * 1.1, 0, 0, 7); g.stroke();
    const yaw = p[99]; if (yaw !== 999 && Math.abs(yaw) >= 8) { const d = Math.sign(yaw), x1 = cx + d * R * (0.9 + 1.5 * Math.sin(Math.min(Math.abs(yaw), 90) * Math.PI / 180)); g.lineWidth = 6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(x1, cy); g.moveTo(x1 - d * 12, cy - 11); g.lineTo(x1, cy); g.lineTo(x1 - d * 12, cy + 11); g.stroke(); } }

  /* ---------------- in the replay: the corner, and its on / off ---------------- */
  const css = document.createElement('style'); css.textContent = '#meCam{position:absolute;z-index:6;left:calc(46px + env(safe-area-inset-left,0px));bottom:calc(7vh + 88px);width:clamp(150px,25vw,340px);pointer-events:none}#meCam[hidden]{display:none}#meCam canvas{display:block;width:100%;height:auto;border:2px solid rgba(255,255,255,.8);box-sizing:border-box}#meCam button{pointer-events:auto;font-size:12px;padding:6px 11px;margin-bottom:6px}#app.exporting #meCam{display:none}#app.cine #meCam{bottom:calc(12vh + 70px)}#app.cine #meCam button{display:none}@media (max-width:760px),(max-height:520px){#meCam{left:calc(12px + env(safe-area-inset-left,0px));bottom:calc(72px + env(safe-area-inset-bottom,0px));width:min(44vw,220px)}#app:not(.cine):has(#replaybar:not(.mini)) #meCam{display:none}} /* a small screen: no room beside the controls, so it shows once they are tucked away */@media (max-height:520px){#meCam{bottom:calc(7vh + 78px);width:150px}}';
  document.head.appendChild(css); const el = document.createElement('div'); el.id = 'meCam'; el.hidden = true; const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn'; el.append(bt, cv); document.getElementById('app').appendChild(el);
  function set(v) { ME.on = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) {} sync(); }
  function sync() { cv.style.display = ME.on ? '' : 'none'; bt.textContent = ME.on ? 'Hide me' : 'Show me in the corner'; } sync(); ME.set = set;
  bt.onclick = ev => { ev.stopPropagation(); set(!ME.on); bt.blur(); };
  let shown = null; { const was = updateReplay; updateReplay = function () { const r = was.apply(this, arguments); try { const T = takeOf(RP.entry); if (T !== shown) { if (shown && shown.d) { shown.d.forEach(o => o.im && o.im.close()); shown.d = null; } shown = T; ME.key = ''; } el.hidden = !T; if (T && ME.on) paint(T, RP.t, RP.entry); } catch (e) { if (!ME.err) console.error(ME.err = e); } return r; }; }
  { const was = closeReplay; closeReplay = function () { const r = was.apply(this, arguments); if (S.state !== 'replay') el.hidden = true; return r; }; }
  /* saving the video: the same picture, bigger, drawn into it */
  { const was = exportTick; exportTick = function () { const r = was.apply(this, arguments); try { if (EXP.on && !(EXP.warm > 0) && ME.on && shown && shown === takeOf(EXP.entry)) { const c = EXP.ctx, w = 460, h = Math.round(w * cv.height / cv.width), x = 1280 - w - 26, y = 720 - h - 26; c.save(); c.globalAlpha = cl(EXP.wall / 0.35, 0, 1); c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(x - 3, y - 3, w + 6, h + 6); c.drawImage(cv, x, y, w, h); c.restore(); } } catch (e) { if (!ME.err) console.error(ME.err = e); } return r; }; }
  { const was = exportAsk; exportAsk = function (entry) { const r = was.apply(this, arguments), p = document.getElementById('expPanel'), row = p && p.querySelector('.ex-btns'); if (!row || !idOf(entry)) return r; takeOf(entry);
      const l = document.createElement('label'); l.style.cssText = 'display:flex;gap:8px;align-items:center;margin:10px 0;cursor:pointer;font-size:14px'; const c = document.createElement('input'); c.type = 'checkbox'; c.checked = ME.on; c.onchange = () => set(c.checked); l.append(c, 'Show me in the corner'); p.insertBefore(l, row); return r; }; }
  /* ---------------- the finished video's pop-up (Zach, Dec 21: "i cant make the saved recording pop up go away") ----------------
     The "Did I read that throw right?" bar sat on top of its Save and Close buttons. The bar now waits, buttons and Y / N keys both, until the replay and the
     pop-up are gone, then comes back on the result card. The pop-up also closes with an X, Esc, or a click anywhere outside it. */
  const ready = () => !EXP.on && document.getElementById('exClose'); /* only the finished one: naming and recording have their own Cancel */
  css.textContent += '.me-wait #afBox{display:none!important}#expPanel #exX{position:absolute;top:8px;right:8px;width:36px;height:36px;padding:0;display:grid;place-items:center;font-size:18px;line-height:1}#expPanel video{max-height:calc(100vh - 190px)}';
  { const was = exportPanel; exportPanel = function (stage) { const r = was.apply(this, arguments), p = document.getElementById('expPanel'); if (stage === 'done' && p) { const x = document.createElement('button'); x.id = 'exX'; x.type = 'button'; x.className = 'btn'; x.title = 'Close (Esc)'; x.setAttribute('aria-label', 'Close'); x.textContent = '\u2715'; x.onclick = exportClose; p.appendChild(x); } return r; }; }
  addEventListener('keydown', e => { if (e.key !== 'Escape' || !ready() || document.fullscreenElement) return; e.preventDefault(); e.stopImmediatePropagation(); exportClose(); }, true);
  addEventListener('click', e => { const t = e.target; if (!ready() || !t.closest || t.closest('#expPanel, a[download]')) return; /* (the download itself is a click on a link) */ if (EXP.opened) e.stopPropagation(); /* closing also leaves this replay, so the button under the click is gone */ exportClose(); }, true);
  setInterval(() => { const F = B.AF, w = S.state === 'replay' || !!document.getElementById('expPanel'); document.documentElement.classList.toggle('me-wait', w); if (!F) return;
    if (w) { if (F.open === 'ask') F.open = 'held'; } else if (F.open === 'held') { if (F.cur && S.state !== 'presnap') F.open = 'ask'; else { F.open = ''; const e = document.getElementById('afBox'); if (e) e.hidden = true; } } }, 40);
})();
