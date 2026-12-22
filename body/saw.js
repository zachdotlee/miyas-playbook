/* =====================================================================
   MIYA'S PLAYBOOK: SAVE WHAT IT SAW (the self-hosted copy only). Loaded after rec.js.
   While the camera is on, this remembers the last 2 minutes of what the body reader saw: 33 body points a picture, their times, which way your face
   points, how many pictures the game drew, and what the game called (throw, type, yards, where it aimed, where the ball came down). It stays in this page's memory and
   is gone when you close it. No picture, no sound, nothing is sent. The button in the Camera window saves it as one file on this computer.
   It only listens: each body picture costs one copy of 231 numbers. The file is the throw recorder's kind (rec.js), so replay.js reads it too.
   ===================================================================== */
(function () {
  const B = window.BODY; if (!B) return;
  const KEEP = 120000, MAX = 6000, PTS = 231, now = () => performance.now(), r1 = v => v == null || !isFinite(v) ? null : Math.round(v * 10) / 10, D = 57.29578;
  let P = null, n = 0; const T = new Float64Array(MAX), DT = new Float32Array(MAX), F = new Uint8Array(MAX); /* a ring: the newest picture writes over the oldest */
  const EV = [], FACE = [], DRAW = []; /* what it called, the face, and the time of every picture the game drew */
  const trim = (a, t) => { while (a.length && t - a[0].t > KEEP) a.shift(); };
  const c = v => Math.max(-32767, Math.min(32767, Math.round(v * 1e4)));
  function keep(r, ft) { const L = r && r.landmarks && r.landmarks[0], W = r && r.worldLandmarks && r.worldLandmarks[0], ok = !!(L && W); if (!P) P = new Int16Array(MAX * PTS); const i = n % MAX; T[i] = ft; DT[i] = now() - ft; F[i] = (ok ? 1 : 0) | (B.RN && B.RN.on ? 2 : 0) | (B.phLive && B.phLive() ? 4 : 0); if (ok) for (let k = 0, j = i * PTS; k < 33; k++) { const p = L[k], w = W[k]; P[j++] = c(p.x); P[j++] = c(p.y); P[j++] = c(p.z || 0); P[j++] = p.visibility == null ? 10000 : c(p.visibility); P[j++] = c(w.x); P[j++] = c(w.y); P[j++] = c(w.z); } n++; }
  function face(r) { const M = r && r.facialTransformationMatrixes && r.facialTransformationMatrixes[0], d = M && (M.data || M); FACE.push({ t: now(), y: d ? r1(-Math.atan2(d[8], d[10]) * D) : null }); }
  /* listens at the trackers. The throw recorder takes its own wrapper off again when it ends, which also takes this one: then it is put back */
  const mine = new WeakMap(); function tap(o, f) { if (!o || window.THROWREC && THROWREC.on) return; const g = mine.get(o); if (g && o.detectForVideo === g) return; const h = o.detectForVideo, w = function () { const t = now(), r = h.apply(this, arguments); try { f(r, t); } catch (e) { console.error(e); } return r; }; mine.set(o, w); o.detectForVideo = w; }
  const say = (k, o) => EV.push(Object.assign({ t: now(), k }, o)), was = { miss: Date.now() };
  const look = () => ({ look: r1(S.yaw * D), pitch: r1(S.pitch * D), head: r1(B.yaw), turn: r1((B.Happ || 0) * D) });
  function watch() { requestAnimationFrame(watch); if (!B.vid || B.couch) return; const t = now(); DRAW.push({ t }); if (DRAW.length > 15000) DRAW.splice(0, 5000);
    if (S.state !== was.st) { was.st = S.state; say('state', { x: S.state, r: S.result && /^(dead|result)$/.test(S.state) ? S.result.kind : undefined }); }
    if (S.pending && S.pending !== was.pd) { const q = S.pending, I = B.TH && B.TH.info || {}, s = B.TH && B.TH.lastS; was.pd = q; say('throw', Object.assign({ type: q.type, arm: !!(B.TH && B.TH.pend), yd: r1(I.d), aim: r1(I.yaw), up: q.dir ? r1(Math.asin(Math.max(-1, Math.min(1, q.dir.y))) * D) : null, s: s ? ['ext', 'reach', 'peak', 'spd', 'arm', 'sh', 'loft', 'tl', 'hipV', 'up', 'relUp', 'eUp', 'est', 'gone', 'air'].reduce((o, k) => { if (s[k] != null) o[k] = typeof s[k] === 'number' ? Math.round(s[k] * 100) / 100 : s[k]; return o; }, {}) : null }, look())); }
    if (S.phase !== was.ph) { was.ph = S.phase; if (S.phase === 'air' && S.ball) { was.ball = S.ball; say('left', Object.assign({ up: r1(Math.atan2(S.ball.vy, Math.hypot(S.ball.vx, S.ball.vz)) * D), dir: r1(Math.atan2(S.ball.vx, S.ball.vz) * D), mph: r1(Math.hypot(S.ball.vx, S.ball.vy, S.ball.vz) * 2.045) }, look())); } }
    if (was.ball && (S.ball !== was.ball || was.ball.dead || S.phase !== 'air')) { const b = was.ball; was.ball = null; say('down', { yd: r1(Math.hypot(b.x - b.sx, b.z - b.sz)), high: r1(b.y) }); }
    if ((S.pumps || 0) > (was.pu || 0)) say('pump'); was.pu = S.pumps || 0;
    if (B.did !== was.did) { was.did = B.did; if (B.did) say('did', { x: String(B.did).slice(0, 80) }); }
    if (!!B.hold !== !!was.hold) { was.hold = !!B.hold; say('hold', { x: was.hold }); } }
  setInterval(() => { if (B.T) { tap(B.T.pose, keep); tap(B.T.face, face); } const t = now(); trim(EV, t); trim(FACE, t); let i = 0; while (i < DRAW.length && t - DRAW[i].t > KEEP) i++; if (i) DRAW.splice(0, i); if (B.misses) B.misses().forEach(m => { if (m.t > was.miss) { was.miss = m.t; say('miss', { x: m.why, m: m.x }); } });
    if (B.vid && !B.couch && t - (was.pf || 0) > 1000 && B.perf) { was.pf = t; say('perf', B.perf()); } place(); }, 500);
  requestAnimationFrame(watch);

  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  function file() { const t1 = now(), I = []; for (let k = Math.max(0, n - MAX); k < n; k++) if (t1 - T[k % MAX] <= KEEP) I.push(k % MAX); if (!I.length) return null; const t0 = T[I[0]], rel = t => Math.round((t - t0) * 100) / 100, ok = I.filter(i => F[i] & 1), A = new Int16Array(ok.length * PTS); ok.forEach((i, j) => A.set(P.subarray(i * PTS, i * PTS + PTS), j * PTS)); const v = B.vid || {}, C = JSON.parse(JSON.stringify(B.cfg)); ['words', 'spots', 'spot', 'know', 'af', 'thLog', 'thPrev', 'arm'].forEach(k => delete C[k]);
    const sec = (a, f) => { const h = []; a.forEach(x => { const s = Math.floor((f(x) - t0) / 1000); if (s >= 0) h[s] = (h[s] || 0) + 1; }); return Array.from(h, x => x || 0); };
    return { app: 'miya-throws', v: 1, kind: 'play', when: new Date(Date.now() - (t1 - t0)).toISOString(), camera: { w: v.videoWidth || 0, h: v.videoHeight || 0, fps: B.fps || 0 }, perf: B.perf ? B.perf() : null, pictures: I.length, seconds: Math.round((t1 - t0) / 1000), hand: B.cfg.hand, cfg: C, reps: [],
      rate: { body: sec(I, i => T[i]), face: sec(FACE, x => x.t), drawn: sec(DRAW, x => x.t) }, events: EV.filter(e => e.t >= t0).map(e => Object.assign({}, e, { t: rel(e.t) })), face: FACE.filter(e => e.t >= t0).map(e => [rel(e.t), e.y]),
      frames: { per: 7, t: I.map(i => rel(T[i])), d: I.map(i => r1(DT[i])), f: I.map(i => F[i]).join(''), pts: b64(new Uint8Array(A.buffer)) }, phone: null }; }
  function save() { const o = file(); if (!o) return ''; const d = new Date(), z = v => String(v).padStart(2, '0'), name = 'my-plays-' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + '.json', a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' })); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return name; }
  /* the button, in the Camera window's top row beside Start over. Shown once there is something to save */
  const css = document.createElement('style'); css.textContent = '.cw .hd .saw{min-height:32px;padding:0 13px;border:1px solid var(--edge-2);background:none;color:var(--ink);font:700 13px/1 var(--body);white-space:nowrap;cursor:pointer}.cw .hd .saw:hover{background:rgba(255,255,255,.08)}.cw .hd .saw:focus-visible{outline:3px solid #fff;outline-offset:2px}.cw .hd .saw[hidden]{display:none}'; document.head.appendChild(css);
  let b = null, back = 0; const WORDS = 'Save what it saw';
  function place() { const at = document.querySelector('.cw .hd .rs'); if (!at) return; if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'saw'; b.textContent = WORDS; b.title = 'Saves the dots of your body from the last 2 minutes of play, and what the game called. No video, no sound. The file stays on this computer.'; b.onclick = () => { const f = save(); b.blur(); b.textContent = f ? 'Saved to Downloads' : 'Nothing seen yet'; clearTimeout(back); back = setTimeout(() => { b.textContent = WORDS; }, 4000); }; } if (at.previousSibling !== b) at.before(b); b.hidden = !n || at.closest('.cw').offsetWidth < 500; }
  window.SAW = { file, save, get pictures() { return Math.min(n, MAX); } };
})();
