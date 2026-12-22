/* =====================================================================
   MIYA'S PLAYBOOK: THE CAMERA READER (self-hosted copy only). One reader and one drawing for both screens: the Body check on the computer
   (body.js) and the phone page (camera.html).
   The pose tracker finds the whole body in every picture. The head and the hands are small when you stand back far enough to throw, so each is cut
   out around where the pose tracker says it is, blown up, and read on its own. One of the three (right hand, left hand, head) per picture, in turn, so
   the cost stays at two reads a picture. Nothing is saved or sent.
   Picture points are 0..1. Head turn: degrees, + = turned to your own right.
   ===================================================================== */
(function () {
  const D2R = Math.PI / 180, cl = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), vis = p => p && (p.visibility == null || p.visibility > 0.45);
  /* hand shape from the 21 points: a finger is out when its tip is farther from the wrist than its middle joint */
  function shape(L) { const w = L[0], ext = (t, p) => dist(L[t], w) > dist(L[p], w) * 1.12; const i = ext(8, 6), m = ext(12, 10), r = ext(16, 14), p = ext(20, 18), n = [i, m, r, p].filter(Boolean).length;
    const thumbOut = dist(L[4], L[9]) > dist(L[0], L[9]) * 0.6; /* a thumbs-up is not a grab (checked on real photos: fist 0.14, thumbs-up 1.14) */
    return n === 0 ? (thumbOut ? 'other' : 'fist') : i && !m && !r ? 'point' : n >= 3 ? 'open' : 'other'; }
  const NAME = { fist: 'fist (grab)', point: 'point', open: 'open hand', other: 'no gesture' };
  const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];
  const FINGERS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
  const faceYaw = M => { const d = M.data || M; return -Math.atan2(d[8], d[10]) / D2R; };
  /* the head from the pose points alone (nose against the middle of the ears): rougher, for when the face is not readable */
  function poseYaw(Wd) { const n = Wd[0], a = Wd[7], b = Wd[8]; if (!n || !a || !b) return null; const x = n.x - (a.x + b.x) / 2, z = n.z - (a.z + b.z) / 2; return Math.hypot(x, z) < 0.01 ? null : Math.atan2(-x, -z) / D2R; }

  const st = { t: 0, turn: 0, hand: { R: null, L: null }, head: null };
  let trk = null, loading = null, cv = null;
  function load(V, fsr, base) { if (loading) return loading;
    const mk = (C, file, extra) => { const o = gpu => Object.assign({ baseOptions: { modelAssetPath: new URL('./models/' + file, base).href, delegate: gpu ? 'GPU' : 'CPU' }, runningMode: 'IMAGE' }, extra); return C.createFromOptions(fsr, o(true)).catch(() => C.createFromOptions(fsr, o(false))); };
    return loading = Promise.all([mk(V.HandLandmarker, 'hand_landmarker.task', { numHands: 2 }), mk(V.FaceLandmarker, 'face_landmarker.task', { numFaces: 1, outputFacialTransformationMatrixes: true })]).then(([hand, face]) => (trk = { hand, face })).catch(e => { loading = null; throw e; }); }
  /* cut a square (centre and side in pixels) out of the picture into a 256 px tile */
  function cut(src, cx, cy, side) { if (!cv) { cv = document.createElement('canvas'); cv.width = cv.height = 256; } const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); const k = 256 / side; g.imageSmoothingQuality = 'high';
    g.setTransform(k, 0, 0, k, -(cx - side / 2) * k, -(cy - side / 2) * k); g.drawImage(src, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); return cv; }
  function readHand(src, L, who, w, h, now) { const e = L[who === 'R' ? 14 : 13], p = L[who === 'R' ? 16 : 15], k = L[who === 'R' ? 20 : 19]; const px = q => ({ x: q.x * w, y: q.y * h });
    const old = st.hand[who], miss = () => { if (old && now - old.t > 600) st.hand[who] = null; };
    if (!vis(p) || p.x < -0.02 || p.x > 1.02 || p.y < -0.02 || p.y > 1.02) { st.hand[who] = null; return; }
    const E = px(e), P = px(p), K = px(k || p), torso = Math.max(dist(px(L[11]), px(L[23])), dist(px(L[12]), px(L[24])), dist(px(L[11]), px(L[12])) * 1.2), side = Math.max(torso * 0.7, dist(E, P) * 1.3, 48);
    const cx = P.x + (K.x - P.x) * 0.8, cy = P.y + (K.y - P.y) * 0.8; let r = null; try { r = trk.hand.detect(cut(src, cx, cy, side)); } catch (er) { return; }
    const all = (r && r.landmarks || []).map(H => ({ H, d: Math.hypot((H[0].x - 0.5) * side + cx - P.x, (H[0].y - 0.5) * side + cy - P.y) })).filter(o => o.d < side * 0.3).sort((a, b) => a.d - b.d); if (!all.length) { miss(); return; }
    const H = all[0].H, raw = shape(H), pts = H.map(q => ({ x: (cx + (q.x - 0.5) * side) / w, y: (cy + (q.y - 0.5) * side) / h }));
    st.hand[who] = { t: now, pts, d: all[0].d / side, raw, st: !old || old.raw === raw ? raw : old.st }; /* a new shape has to hold for two reads */
    const o = st.hand[who === 'R' ? 'L' : 'R'], me = st.hand[who]; if (o && dist(px(o.pts[0]), px(me.pts[0])) < side * 0.08) { if (o.d < me.d) st.hand[who] = null; else st.hand[who === 'R' ? 'L' : 'R'] = null; } } /* hands together: one hand is not read twice */
  /* one hand only, for the hand mouse: how many of the four fingers are out (0 = closed), or null when it could not be read */
  function handOf(src, L, who, w, h) { if (!trk || !L) return null; const t = performance.now(); readHand(src, L, who, w, h, t); const o = st.hand[who]; if (!o || o.t !== t) return null; const q = o.pts.map(a => ({ x: a.x * w, y: a.y * h })), out = (a, b) => dist(q[a], q[0]) > dist(q[b], q[0]) * 1.12; return { n: [out(8, 6), out(12, 10), out(16, 14), out(20, 18)].filter(Boolean).length }; }
  function readHead(src, L, Wd, w, h, now) { const a = L[7], b = L[8], n = L[0], sw = Math.hypot((L[11].x - L[12].x) * w, (L[11].y - L[12].y) * h), torso = dist({ x: L[11].x * w, y: L[11].y * h }, { x: L[23].x * w, y: L[23].y * h });
    const cx = ((a ? (a.x + b.x) / 2 : n.x) + n.x) / 2 * w, cy = n.y * h, side = Math.max(sw * 1.1, torso * 0.8, 48); let yaw = null; try { const r = trk.face.detect(cut(src, cx, cy, side)), M = r && r.facialTransformationMatrixes && r.facialTransformationMatrixes[0]; if (M) yaw = faceYaw(M); } catch (e) {}
    const from = yaw == null ? 'pose' : 'face'; if (yaw == null) { yaw = vis(n) ? poseYaw(Wd) : null; if (yaw != null && Math.abs(yaw) > 100) yaw = null; } if (yaw == null) { st.head = null; return; }
    const o = st.head; st.head = { t: now, from, yaw: o && now - o.t < 700 ? o.yaw + (yaw - o.yaw) * 0.6 : yaw }; }
  /* one call per picture. src = the video, r = the pose tracker's result */
  function read(src, w, h, r, now) { const L = r && r.landmarks && r.landmarks[0], Wd = r && r.worldLandmarks && r.worldLandmarks[0]; if (!L || !Wd) { if (now - st.t > 600) { st.hand.R = st.hand.L = st.head = null; } return st; }
    st.t = now; if (!trk) return st; const k = st.turn = (st.turn + 1) % 3; if (k === 0) readHead(src, L, Wd, w, h, now); else readHand(src, L, k === 1 ? 'R' : 'L', w, h, now); return st; }

  const headWords = y => Math.abs(y) < 8 ? 'straight ahead' : Math.round(Math.abs(y)) + '\u00b0 to your ' + (y > 0 ? 'right' : 'left');
  /* o = { mirror, head: degrees (instead of the reader's own), shade } */
  function draw(g, W, H, src, r, o) { o = o || {}; const L = r && r.landmarks && r.landmarks[0], X = x => (o.mirror ? 1 - x : x) * W, u = Math.min(W, H) / 480;
    g.save(); if (o.mirror) { g.translate(W, 0); g.scale(-1, 1); } g.drawImage(src, 0, 0, W, H); g.restore(); g.fillStyle = 'rgba(0,0,0,' + (o.shade == null ? 0.35 : o.shade) + ')'; g.fillRect(0, 0, W, H); if (!L) return;
    const P = p => [X(p.x), p.y * H], line = (a, b) => { g.beginPath(); g.moveTo(...P(a)); g.lineTo(...P(b)); g.stroke(); }, dot = (p, s) => { g.beginPath(); g.arc(...P(p), s, 0, 7); g.fill(); };
    const PT = o.parts; g.lineCap = 'round'; g.strokeStyle = '#ffd34d'; g.lineWidth = 4 * u; BONES.forEach(([a, b]) => { if (PT) { const k = partOf(a, b), good = PT.ok[k]; g.strokeStyle = good ? OK : PT.need.includes(k) ? NO : 'rgba(255,255,255,.35)'; g.setLineDash(good ? [] : [8 * u, 8 * u]); line(L[a], L[b]); } else if (vis(L[a]) && vis(L[b])) line(L[a], L[b]); }); g.setLineDash([]); /* a red part is drawn dashed, where it is guessed to be */
    g.fillStyle = '#5fd4ff'; [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach(k => { if (vis(L[k])) dot(L[k], 5 * u); });
    const used = [], tag = (t, x, y, col) => { const fs = 14 * u; g.font = '700 ' + fs + 'px Inter,system-ui,sans-serif'; const w = g.measureText(t).width + 14 * u, h = fs + 9 * u; x = cl(x - w / 2, 4, W - w - 4); y = cl(y - h / 2, 4, H - h - 4);
      for (let k = 0; k < 4; k++) { const c = used.find(q => x < q.x + q.w && q.x < x + w && y < q.y + q.h && q.y < y + h); if (!c) break; y = c.y + c.h + 3 * u + h < H ? c.y + c.h + 3 * u : c.y - h - 3 * u; }
      used.push({ x, y, w, h }); g.fillStyle = 'rgba(8,14,24,.85)'; g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, 6 * u); else g.rect(x, y, w, h); g.fill(); g.fillStyle = col; g.textBaseline = 'middle'; g.fillText(t, x + 7 * u, y + h / 2 + u * 0.5); };
    /* the head: a ring around it and an arrow the way the nose points */
    const yaw = o.head != null ? o.head : st.head ? st.head.yaw : null; if (yaw != null && vis(L[0])) { const a = L[7], b = L[8], sw = Math.hypot((L[11].x - L[12].x) * W, (L[11].y - L[12].y) * H), tor = Math.hypot((L[11].x - L[23].x) * W, (L[11].y - L[23].y) * H), R = Math.max(sw * 0.3, tor * 0.22, 12 * u);
      const cx = a && b ? X((a.x + b.x) / 2) : X(L[0].x), cy = L[0].y * H - R * 0.12, dir = (o.mirror ? 1 : -1) * Math.sign(yaw), k = Math.sin(Math.min(Math.abs(yaw), 90) * D2R); g.strokeStyle = PT ? PT.ok.head ? OK : NO : '#ff9d5c'; g.fillStyle = '#ff9d5c'; g.lineWidth = 3 * u; g.beginPath(); g.ellipse(cx, cy, R * 0.85, R * 1.1, 0, 0, 7); g.stroke(); g.strokeStyle = '#ff9d5c';
      if (Math.abs(yaw) < 8) { g.beginPath(); g.arc(cx, cy, 5 * u, 0, 7); g.fill(); }
      else { const x1 = cx + dir * R * (0.9 + 1.5 * k), s = 9 * u; g.lineWidth = 5 * u; g.beginPath(); g.moveTo(cx, cy); g.lineTo(x1 - dir * s, cy); g.stroke(); g.beginPath(); g.moveTo(x1 + dir * s * 0.6, cy); g.lineTo(x1 - dir * s, cy - s); g.lineTo(x1 - dir * s, cy + s); g.fill(); }
      tag('Head ' + headWords(yaw), cx, cy - R * 1.1 - 16 * u, '#ff9d5c'); }
    /* an X beside each part that is not read, kept inside the picture */
    if (PT) PT.need.filter(k => !PT.ok[k] && k !== 'head').forEach(k => { const q = PARTS[k], mx = q.reduce((a, i) => a + L[i].x, 0) / q.length, my = q.reduce((a, i) => a + L[i].y, 0) / q.length; tag('\u2717 ' + partName(k, o.hand), X(cl(mx, 0, 1)), cl(my, 0, 1) * H, '#ff9a90'); });
    /* the hands: every finger, and the shape being read */
    ['R', 'L'].forEach(k => { const q = st.hand[k]; if (!q) return; const p = q.pts; g.strokeStyle = '#8fe3a8'; g.lineWidth = 2.5 * u; FINGERS.forEach(([a, b]) => line(p[a], p[b])); g.fillStyle = '#fff'; p.forEach(z => dot(z, 2.2 * u));
      const top = Math.min(...p.map(z => z.y)) * H, mx = p.reduce((a, z) => a + z.x, 0) / 21; tag((k === 'R' ? 'Right: ' : 'Left: ') + NAME[q.st], X(mx), top - 16 * u, '#8fe3a8'); });
  }
  /* which parts of you are read well (Zach, Dec 21: green when it is, red when it is not). A part counts when every joint in it is seen and inside the picture;
     it has to hold for about a third of a second either way, so nothing flickers. m = the caller's own memory, o = { hand, seated, side: the phone's view, phone } */
  const PARTS = { head: [0], body: [11, 12], hips: [23, 24], R: [12, 14, 16], L: [11, 13, 15], legs: [25, 26, 27, 28] }, PORD = ['head', 'body', 'R', 'L', 'hips', 'legs'];
  const partName = (k, hand) => k === 'head' ? 'Head' : k === 'body' ? 'Shoulders' : k === 'hips' ? 'Hips' : k === 'legs' ? 'Legs and feet' : k === (hand === 'L' ? 'L' : 'R') ? 'Throwing arm' : 'Other arm';
  function parts(m, L, now, o) { o = o || {}; const dt = m.t ? Math.min(0.5, (now - m.t) / 1000) : 0.5, a = 1 - Math.exp(-dt / 0.2); m.t = now; m.v = m.v || {}; m.ok = m.ok || {}; const T = o.hand === 'L' ? 'L' : 'R'; m.need = ['head', 'body', T].concat(o.phone ? ['hips'] : []).concat(o.phone && !o.side ? [T === 'R' ? 'L' : 'R'] : []); /* what a throw needs. The hips, legs and other arm only add moves (Zach, Dec 22: as close as possible, sitting at his Mac) */
    const sw = L ? Math.hypot(L[11].x - L[12].x, L[11].y - L[12].y) : 0; m.arm = m.arm || {};
    PORD.forEach(k => { const g = !!L && PARTS[k].every(i => (L[i].visibility == null || L[i].visibility > 0.5) && L[i].x > 0 && L[i].x < 1 && L[i].y > (i === 0 ? 0.02 : 0) && L[i].y < 1) || k.length === 1 && L && armKept(m, k, L, sw); if (g && k.length === 1 && L[k === 'R' ? 16 : 15].y < 1) m.arm[k] = Math.max(sw, (m.arm[k] || 0) * 0.999); m.v[k] = (m.v[k] || 0) + ((g ? 1 : 0) - (m.v[k] || 0)) * a; m.ok[k] = m.v[k] > (m.ok[k] ? 0.4 : 0.6); }); m.seen = !!L; m.all = m.need.every(k => m.ok[k]); m.tip = m.all ? '' : partTip(m, L, o); return m; }
  /* up close a hand that hangs down is under the picture. That is fine once the arm has been seen from this spot: it comes back up to throw. Coming a lot closer, or the shoulder leaving, asks again */
  function armKept(m, k, L, sw) { const a = m.arm[k], p = L[k === 'R' ? 12 : 11]; if (!a) return false; if (sw > a * 1.35 || p.x <= 0 || p.x >= 1 || p.y >= 1) { m.arm[k] = 0; return false; } return true; } /* your other hand over it on the ball, or the hand up over the top of the picture, is still an arm I know (Zach, Dec 22) */
  /* the one thing to do next about a red part */
  function partTip(m, L, o) { const bad = k => m.need.includes(k) && !m.ok[k], ph = o.phone, who = ph ? 'Move the phone back' : 'Step back'; if (!L) return ph ? 'I can\u2019t see you. Get your body in the picture, head to hips.' : 'I can\u2019t see you. Step into the picture.';
    const x = (L[11].x + L[12].x) / 2; if (!m.ok.body && (x < 0.12 || x > 0.88)) return ph ? 'Aim the phone a little to your ' + (x > 0.5 ? 'left' : 'right') : 'Move to your ' + (x > 0.5 ? 'right' : 'left');
    if (bad('legs') && bad('head')) return who + ' so I can see all of you'; if (bad('legs')) return who + ' so I can see your feet'; if (bad('head')) return ph ? 'Tilt the phone up so I can see your head' : 'Tilt the screen back so I can see your head'; if (bad('body')) return ph ? who + ' and face the camera' : 'Move back a little and face the camera';
    const T = o.hand === 'L' ? 'L' : 'R'; if (bad(T)) return ph ? 'I can\u2019t see your throwing arm. Stand the phone on that side' : 'Lift your throwing hand so I can see it'; return 'Keep both arms in the picture'; }
  const OK = '#4be08a', NO = '#ff5a4d', chips = (ok, need, hand) => PORD.map(k => { const n = need.includes(k), g = ok[k]; return '<span class="pchip ' + (g ? 'ok' : n ? 'no' : 'na') + '">' + (g ? '\u2713' : n ? '\u2717' : '\u2013') + ' ' + partName(k, hand) + '</span>'; }).join('');
  const partOf = (a, b) => a >= 25 || b >= 25 ? 'legs' : a === 12 && b === 14 || a === 14 ? 'R' : a === 11 && b === 13 || a === 13 ? 'L' : 'body';

  /* the field after a throw, seen from behind you: where the ball was read to go, and your receivers. Tap it to say where you meant. q = { aim, rec, los, qb } in yards, x + = your left */
  const fView = (W, H, q) => { const top = Math.max(q.los + 15, q.aim[1] + 8, ...q.rec.map(p => p[2] + 5)), bot = q.qb[1] - 3, k = Math.min(W / 56, H / (top - bot)), cx = 0; return { X: x => W / 2 - (x - cx) * k, Y: z => H - (z - bot) * k, x: X => cx - (X - W / 2) / k, z: Y => bot + (H - Y) / k, k, top, bot }; };
  function field(cv, q, pick) { const W = cv.width, H = cv.height, g = cv.getContext('2d'), V = fView(W, H, q), u = Math.min(W, H) / 330; g.fillStyle = '#1f5a34'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(255,255,255,.35)'; g.fillStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.5 * u; g.font = '700 ' + 12 * u + 'px Inter,system-ui,sans-serif'; g.textBaseline = 'middle';
    for (let d = 0; q.los + d < V.top; d += 10) { const y = V.Y(q.los + d); g.strokeStyle = d ? 'rgba(255,255,255,.35)' : '#5fd4ff'; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); if (d) { g.textAlign = 'left'; g.fillText(d + ' yd', 6 * u, y - 8 * u); } } g.strokeStyle = 'rgba(255,255,255,.7)'; [-26.65, 26.65].forEach(x => { g.beginPath(); g.moveTo(V.X(x), 0); g.lineTo(V.X(x), H); g.stroke(); });
    g.textAlign = 'center'; q.rec.forEach(([n, x, z]) => { g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(V.X(x), V.Y(z), 13 * u, 0, 7); g.fill(); g.fillStyle = '#111'; g.fillText(n, V.X(x), V.Y(z) + u); }); g.fillStyle = '#fff'; g.beginPath(); g.arc(V.X(q.qb[0]), V.Y(q.qb[1]), 6 * u, 0, 7); g.fill();
    const mark = (p, col, t) => { const x = V.X(p[0]), y = V.Y(p[1]), a = 9 * u; g.strokeStyle = col; g.lineWidth = 4 * u; g.beginPath(); g.moveTo(x - a, y - a); g.lineTo(x + a, y + a); g.moveTo(x + a, y - a); g.lineTo(x - a, y + a); g.stroke(); g.fillStyle = 'rgba(8,14,24,.8)'; const w = g.measureText(t).width + 12 * u, tx = cl(x, w / 2 + 3, W - w / 2 - 3), ty = y + 22 * u < H - 8 * u ? y + 22 * u : y - 22 * u; g.fillRect(tx - w / 2, ty - 9 * u, w, 18 * u); g.fillStyle = col; g.fillText(t, tx, ty + u); }; mark(q.aim, '#ff9a90', 'I read this'); if (pick) mark(pick, '#8ff0b8', 'You meant this'); return V; }
  /* a tap near a receiver means that receiver */
  function fieldPick(cv, q, e) { const b = cv.getBoundingClientRect(), V = fView(cv.width, cv.height, q), x = V.x((e.clientX - b.left) / b.width * cv.width), z = V.z((e.clientY - b.top) / b.height * cv.height), n = q.rec.map(p => ({ p, d: Math.hypot(p[1] - x, p[2] - z) })).sort((a, b) => a.d - b.d)[0]; return n && n.d < 3 ? [n.p[1], n.p[2]] : [+x.toFixed(1), +z.toFixed(1)]; }

  /* a saved spot's outline, dashed, and the one thing to fix to match it again. phone = you move the phone, not yourself */
  function ghost(g, W, H, f, mirror) { const P = Object.fromEntries(f.map(q => [q[0], q])), X = x => (mirror ? 1 - x : x) * W, u = Math.min(W, H) / 480; if (!P[11] || !P[12] || !P[0]) return; g.save(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3 * u; g.setLineDash([9 * u, 7 * u]); BONES.forEach(([a, b]) => { if (!P[a] || !P[b] || !P[a][3] || !P[b][3]) return; g.beginPath(); g.moveTo(X(P[a][1]), P[a][2] * H); g.lineTo(X(P[b][1]), P[b][2] * H); g.stroke(); });
    g.setLineDash([]); g.beginPath(); const T = P[23] ? Math.hypot((P[11][1] - P[23][1]) * W, (P[11][2] - P[23][2]) * H) * 0.22 : 0, r = Math.max(T, Math.hypot((P[11][1] - P[12][1]) * W, (P[11][2] - P[12][2]) * H) * 0.32); g.ellipse(X(P[0][1]), P[0][2] * H, r * 0.85, r * 1.1, 0, 0, 7); g.stroke(); g.restore(); }
  function ghostTip(f, L, seated, phone) { const g = Object.fromEntries(f.map(q => [q[0], { x: q[1], y: q[2] }])), U = seated ? [0, 11, 12] : [11, 12, 23, 24, 27, 28], m = (P, k) => U.reduce((a, i) => a + P[i][k], 0) / U.length, span = P => seated ? phone ? Math.abs(P[0].y - (P[11].y + P[12].y) / 2) : Math.hypot(P[11].x - P[12].x, P[11].y - P[12].y) : Math.abs((P[27].y + P[28].y - P[11].y - P[12].y) / 2);
    const sc = span(L) / (span(g) || 1), dx = m(L, 'x') - m(g, 'x'), dy = m(L, 'y') - m(g, 'y'); if (sc > 1.09) return phone ? 'Move the phone back a little' : 'Move back a little'; if (sc < 0.92) return phone ? 'Move the phone a little closer' : 'Come a little closer'; if (Math.abs(dx) > 0.05) return phone ? 'Aim the phone a little ' + (dx > 0 ? 'to your left' : 'to your right') : 'Move to your ' + (dx > 0 ? 'right' : 'left'); if (Math.abs(dy) > 0.045) return phone ? 'Tilt the phone ' + (dy > 0 ? 'down' : 'up') + ' a little' : 'Tilt the screen ' + (dy > 0 ? 'down' : 'back') + ' a little'; return ''; }
  window.READER = { field, fieldPick, parts, chips, partName, ghost, ghostTip, load, read, handOf, draw, shape, faceYaw, poseYaw, headWords, NAME, st, ready: () => !!trk };
})();
