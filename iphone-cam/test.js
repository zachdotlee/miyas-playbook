/* iPhone camera test. The iPhone is opened as an ordinary camera of the Mac (Apple calls it Continuity Camera), next to the Mac's own.
   It answers four things: do both open together, how many real pictures a second and how late, does the game stay smooth with both, and what do a few throws look like in body points.
   Pictures are read on this computer and thrown away. The file holds body points and times only. ?f=0.2 makes every part shorter, for testing the test. */
(() => {
  const $ = i => document.getElementById(i), now = () => performance.now(), wait = ms => new Promise(r => setTimeout(r, ms)), F = +new URLSearchParams(location.search).get('f') || 1;
  const T = window.TWOCAM = { macId: '', phoneId: '' }, MACS = /facetime|macbook|imac|built-?in|studio display/i, NOT = /desk view|obs|virtual|snap camera/i;
  const THROWS = [['Easy throw', 'easy'], ['Easy throw', 'easy'], ['Medium throw', 'medium'], ['Medium throw', 'medium'], ['Deep throw', 'deep'], ['Deep throw', 'deep']], EACH = 5500, ON = 2200; /* one throw every 5.5 s; "Throw!" comes 2.2 s in */
  let readers = [], streams = [], notes = [], games = [], reps = [], keep = {}, lock = null, fr = null, clocks = null, t0 = 0, dog = 0, file = null;
  const say = (a, b, p) => { if ($('say').textContent !== a) $('say').textContent = a; $('sub').textContent = b || ''; $('pr').style.transform = 'scaleX(' + (p || 0) + ')'; };
  const note = s => { if (notes.length < 12) notes.push(s); };

  /* ---------------- cameras ---------------- */
  async function open(id, v, w, h) {
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { deviceId: { exact: id }, width: { ideal: w }, height: { ideal: h }, frameRate: { ideal: 60 } } }); streams.push(s);
    const k = s.getVideoTracks()[0]; k.onmute = () => note(v.id + ' camera paused at ' + sec()); k.onended = () => note(v.id + ' camera stopped at ' + sec()); v.srcObject = s; await Promise.race([v.play(), wait(15000).then(() => { throw new Error('the ' + (v.id === 'mac' ? 'Mac camera' : 'iPhone') + ' opened but sent no picture'); })]); return k;
  }
  const sec = () => ((now() - t0) / 1000).toFixed(1) + ' s', stopAll = () => { streams.forEach(s => s.getTracks().forEach(t => { t.onended = null; t.stop(); })); streams = []; };
  /* every new picture of a camera, once. n = pictures the browser showed, also those this page was too busy to see */
  function pictures(v, cb) {
    const C = { v, n: 0, first: 0, last: 0, from: 0, times: new Set(), on: true }, tick = (t, m) => { if (!C.on) return; const a = now(); if (!C.first) { C.first = a; C.from = m.presentedFrames; } C.last = a; C.n = m.presentedFrames - C.from; cb(a, m.captureTime || 0, C); v.requestVideoFrameCallback(tick); };
    v.requestVideoFrameCallback(tick); return C;
  }
  const rate = C => C && C.last > C.first ? C.n / (C.last - C.first) * 1000 : 0;

  /* ---------------- body readers ---------------- */
  /* all = keep every picture in a line and catch up between throws, so slow reading loses nothing; otherwise only the newest one is read, as in a game */
  function reader(model, all) {
    const R = { q: [], busy: false, got: [], n: 0, ms: 0, lost: 0, ts: 0, seen: 0 }, u = p => new URL(p, location.href).href, w = R.w = new Worker(u('reader.js'));
    R.ready = new Promise((ok, no) => { const t = setTimeout(() => no(new Error('the body reader did not load')), 45000); w.onerror = e => { clearTimeout(t); no(new Error('the body reader did not start')); };
      w.onmessage = e => { const m = e.data; if (m.k === 'ready') { clearTimeout(t); ok(); } if (m.k === 'fail') { clearTimeout(t); no(new Error('the body reader did not load: ' + m.why)); } if (m.k !== 'pose') return; R.busy = false; R.n++; R.ms += m.ms; if (m.L) R.seen++; if (R.hear) R.hear(m); next(); }; });
    const next = () => { if (R.busy || !R.q.length) return; const [pic, ft] = R.q.shift(); R.busy = true; w.postMessage({ k: 'pic', pic, ft, ts: R.ts = Math.max(Math.round(ft[0]), R.ts + 1) }, [pic]); };
    R.give = (pic, ft) => { R.q.push([pic, ft]); while (R.q.length > (all ? 150 : 1)) { R.q.shift()[0].close(); R.lost++; } next(); };
    R.end = () => { w.terminate(); R.q.forEach(x => x[0].close()); R.q = []; readers = readers.filter(x => x !== R); };
    w.postMessage({ k: 'start', bundle: u('../body/vision_bundle.mjs'), wasm: u('../body/wasm'), model: u(model) }); readers.push(R); return R;
  }
  const LITE = '../body/models/pose_landmarker_lite.task', FULL = 'pose_landmarker_full.task';
  const feed = (v, R, a, cap) => createImageBitmap(v).then(p => R.give(p, [a, cap]), () => {});

  /* ---------------- how late is the iPhone against the Mac ---------------- */
  /* both cameras see the same hands go up and down, whatever the angle, so the shift that lines up the two curves is the difference in delay. Left and right can be swapped in a side view: both ways are tried */
  function lag(A, B) {
    const G = 10, a0 = Math.max(A[0].t, B[0].t), a1 = Math.min(A[A.length - 1].t, B[B.length - 1].t), N = Math.floor((a1 - a0) / G); if (N < 200) return null;
    const curve = (S, w, s) => { const y = new Float32Array(N); let i = 0; for (let k = 0; k < N; k++) { const t = a0 + k * G; while (i < S.length - 2 && S[i + 1].t < t) i++; const p = S[i], q = S[i + 1], f = Math.min(1, Math.max(0, (t - p.t) / (q.t - p.t || 1))), h = r => r.W[w].y - r.W[s].y; y[k] = h(p) + (h(q) - h(p)) * f; } const d = new Float32Array(N); for (let k = 3; k < N - 3; k++) d[k] = y[k + 3] - y[k - 3]; return d; };
    const a = [curve(A, 15, 11), curve(A, 16, 12)], b = [curve(B, 15, 11), curve(B, 16, 12)]; let best = null;
    for (const sw of [0, 1]) for (let L = -60; L <= 60; L++) { let xy = 0, xx = 0, yy = 0; for (const h of [0, 1]) { const p = a[h], q = b[h ^ sw]; for (let k = 60; k < N - 60; k++) { xy += p[k] * q[k + L]; xx += p[k] * p[k]; yy += q[k + L] * q[k + L]; } } const c = xy / Math.sqrt(xx * yy || 1); if (!best || c > best.match) best = { ms: L * G, match: c, swapped: !!sw }; }
    return best;
  }
  T.lag = lag;

  /* ---------------- the file: 33 points x 7 numbers x 10,000, in the throw recorder's own layout: every picture read has a time, f says if a body was found, pts holds only those with one ---------------- */
  function pack(all) {
    const g = all.filter(r => r.L), P = new Int16Array(g.length * 231), c = x => Math.max(-32768, Math.min(32767, Math.round((x || 0) * 1e4))); g.forEach((r, i) => { for (let k = 0, j = i * 231; k < 33; k++) { const p = r.L[k], w = r.W[k]; for (const x of [p.x, p.y, p.z, p.visibility, w.x, w.y, w.z]) P[j++] = c(x); } });
    const u = new Uint8Array(P.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); const f = x => Math.round((x - t0) * 10) / 10; return { per: 7, t: all.map(r => f(r.t)), cap: all.map(r => r.cap ? f(r.cap) : null), f: all.map(r => r.L ? 1 : 0).join(''), pts: btoa(s) };
  }

  /* ---------------- 1. both cameras, then six throws ---------------- */
  async function throws() {
    say('Starting', 'Opening both cameras'); const mk = await open(T.macId, $('mac'), 960, 540), pk = await open(T.phoneId, $('phone'), 1280, 720);
    const R = { mac: reader(LITE, true), macFull: reader(FULL, true), phone: reader(FULL, true) }; await Promise.all(Object.values(R).map(r => r.ready));
    let rec = false; const see = { mac: 0, phone: 0 }, inPic = (L, k) => k.every(i => L[i].x > 0.01 && L[i].x < 0.99 && L[i].y > 0.01 && L[i].y < 0.99 && L[i].visibility > 0.5);
    for (const k in R) R[k].hear = m => { if (m.ft[2]) R[k].got.push({ t: m.ft[0], cap: m.ft[1], L: m.W ? m.L : null, W: m.W }); const c = k === 'macFull' ? '' : k; if (c) { const ok = m.L && inPic(m.L, c === 'phone' ? [0, 11, 12, 23, 24, 27, 28] : [0, 11, 12]); see[c] = ok ? see[c] || now() : 0; $(c === 'phone' ? 'fp' : 'fm').className = ok ? 'ok' : ''; } };
    let P = {}; const count = () => { P = { mac: pictures($('mac'), (a, c) => { createImageBitmap($('mac')).then(async p => { const q = rec ? await createImageBitmap(p) : null; R.mac.give(p, [a, c, rec]); if (q) R.macFull.give(q, [a, c, true]); }, () => {}); }), phone: pictures($('phone'), (a, c) => { createImageBitmap($('phone')).then(p => R.phone.give(p, [a, c, rec]), () => {}); }) }; }; count();
    const from = now(); while (now() - from < 60000 * F) { const m = see.mac && now() - see.mac > 1200, p = see.phone && now() - see.phone > 1200; if (m && p) break; say(!see.phone ? 'Step into the iPhone picture' : !see.mac ? 'Face the Mac' : 'Hold it there', !see.phone ? 'Head to feet. The frame turns green when it fits.' : ''); await wait(120); }
    const fit = !!(see.mac && see.phone);
    P.mac.on = P.phone.on = false; await wait(100); for (const k in R) { R[k].n = R[k].ms = R[k].lost = R[k].seen = 0; } rec = true; count(); /* count from here, so the wait doesn't mix in */
    /* does the video's own clock move more often than its pictures? The game uses that clock to tell pictures apart */
    clocks = { looks: 0, moved: 0, was: -1 }; const iv = setInterval(() => { clocks.looks++; const c = $('mac').currentTime; if (c !== clocks.was) { clocks.was = c; clocks.moved++; } }, 12), c0 = now();
    for (let i = 0; i < THROWS.length; i++) { const a = now(), len = EACH; reps.push({ i, ask: THROWS[i][1], a: a - t0, g: a - t0 + ON, b: a - t0 + len }); while (now() - a < len) { const e = now() - a; e < ON ? say(THROWS[i][0], 'Get ready. ' + (i + 1) + ' of ' + THROWS.length, e / ON) : say('Throw!', THROWS[i][0], 1); await wait(50); } }
    clearInterval(iv); clocks.rate = clocks.moved / (now() - c0) * 1000; rec = false; P.mac.on = P.phone.on = false; say('Nice', 'Reading the last throws'); const w0 = now(); while (Object.values(R).some(r => r.q.length || r.busy) && now() - w0 < 40000) await wait(100);
    const set = k => { const s = k.getSettings(); return { w: s.width, h: s.height, fps: s.frameRate }; };
    keep = { fit, mac: set(mk), phone: set(pk), rate: { mac: rate(P.mac), phone: rate(P.phone) }, got: { mac: R.mac.got, macFull: R.macFull.got, phone: R.phone.got }, read: {} };
    for (const k in R) keep.read[k] = { n: R[k].n, ms: R[k].ms / (R[k].n || 1), seen: R[k].seen / (R[k].n || 1), lost: R[k].lost };
    for (const [k, g] of [['mac', keep.got.mac], ['phone', keep.got.phone]]) { const d = g.filter(r => r.cap).map(r => r.t - r.cap).sort((a, b) => a - b); keep.late = keep.late || {}; keep.late[k] = d.length ? d[d.length >> 1] : null; }
    const M = keep.got.mac.filter(r => r.L), H = keep.got.phone.filter(r => r.L); keep.lag = M.length > 20 && H.length > 20 ? lag(M, H) : null;
    readers.slice().forEach(r => r.end()); stopAll();
  }

  /* ---------------- 2. the game, reading the Mac alone, then both ---------------- */
  const GAME = [{ k: 'w', say: 'Warming up', sec: 4, pr: 1.5, cam: 1, head: 1, skip: 1 }, { k: 'one', say: 'Mac camera only', sec: 12, pr: 1.5, cam: 1, head: 1 }, { k: 'two', say: 'Both cameras', sec: 12, pr: 1.5, cam: 1, head: 1, ph: LITE }, { k: 'full', say: 'Both, sharper reading', sec: 12, pr: 1.5, cam: 1, head: 1, ph: FULL }, { k: 'again', say: 'Mac camera only again', sec: 8, pr: 1.5, cam: 1, head: 1 }];
  function game() {
    return new Promise(async (ok, no) => {
      let ph = null, cur = null, done = false; const tick = () => { clearTimeout(dog); dog = setTimeout(() => end(no, new Error('the game stopped answering')), 90000); }, off = () => { if (ph) { ph.C.on = false; ph.R.end(); ph = null; } };
      const end = (f, v) => { if (done) return; done = true; clearTimeout(dog); removeEventListener('message', hear); off(); if (fr) fr.remove(); fr = null; $('stage').hidden = true; $('live').className = ''; f(v); };
      const hear = e => { if (!fr || e.source !== fr.contentWindow || e.origin !== location.origin || !e.data || e.data.sp !== 2) return; const d = e.data; tick();
        if (d.ready) fr.contentWindow.postMessage({ sp: 'run', stages: GAME.map(s => ({ ...s, sec: s.sec * F })) }, location.origin);
        if (d.at != null) { off(); cur = GAME[Math.round(d.at * GAME.length)]; say(cur.say, 'Move like you are playing', d.at); if (cur.ph) { const R = reader(cur.ph, false), C = pictures($('phone'), (a, c) => feed($('phone'), R, a, c)); ph = { R, C }; R.ready.then(() => { R.n = 0; R.from = now(); }, x => note(cur.say + ': ' + x.message)); } }
        if (d.part) { const g = { ...d.part }; if (ph) { g.phReads = ph.R.from ? ph.R.n / (now() - ph.R.from) * 1000 : 0; g.phPics = rate(ph.C); g.phMs = ph.R.ms / (ph.R.n || 1); } games.push(g); }
        if (d.note) note('game: ' + d.note); if (d.err) end(no, new Error(d.err)); if (d.done) end(ok); };
      addEventListener('message', hear); tick();
      try {
        say('Loading the game', 'It plays by itself'); await open(T.phoneId, $('phone'), 1280, 720); $('live').className = 'game'; $('stage').hidden = false;
        const [g, G, R] = await Promise.all(['../index.html', 'guard.js', 'run.js'].map(u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(u + ' did not load'); return r.text(); })));
        const i = g.indexOf('<script'), j = g.lastIndexOf('</body>'), q = s => s + '</' + 'script>'; let h = g.slice(0, i) + '<base href="../">' + q('<script>' + G) + g.slice(i, j < 0 ? g.length : j) + q('<script>' + R) + (j < 0 ? '' : g.slice(j));
        for (const f of ['setup', 'handsigns', 'rec', 'saw', 'updates', 'replaycam']) h = h.replace(new RegExp('<script src="body/' + f + '\\.js(\\?[^"]*)?"></' + 'script>'), '');
        fr = document.createElement('iframe'); fr.allow = 'camera'; fr.title = 'The game, playing by itself'; $('stage').append(fr); const D = fr.contentDocument; D.open(); D.write(h); D.close();
      } catch (x) { end(no, x); }
    });
  }

  /* ---------------- the end ---------------- */
  function finish(bad) {
    let hand = 'R'; try { hand = JSON.parse(localStorage.getItem('pocketreads.body') || '{}').hand || 'R'; } catch (e) {} /* read only */
    clearTimeout(dog); stopAll(); readers.slice().forEach(r => r.end()); try { lock && lock.release(); } catch (e) {} $('live').hidden = $('stage').hidden = $('start').hidden = true; $('end').hidden = false;
    const f = (x, d) => x == null || !isFinite(x) ? 'unknown' : x.toFixed(d || 0), g = k => games.find(x => x.k === k), K = keep, got = !!K.rate, rows = [];
    if (got) { rows.push(['Pictures a second', f(K.rate.mac), f(K.rate.phone)], ['Body found', f(K.read.mac.seen * 100) + '%', f(K.read.phone.seen * 100) + '%']); rows.push(['iPhone against Mac', '', !K.lag || K.lag.match < 0.4 ? 'could not tell' : K.lag.ms === 0 ? 'the same moment' : Math.abs(K.lag.ms) + ' ms ' + (K.lag.ms > 0 ? 'later' : 'sooner')]); }
    const T1 = document.createElement('table'), T2 = document.createElement('table'), tr = (t, c, h) => { const r = t.insertRow(); c.forEach(x => { const d = document.createElement(h || 'td'); d.textContent = x; r.append(d); }); }; $('res').textContent = '';
    if (rows.length) { tr(T1, ['', 'Mac', 'iPhone'], 'th'); rows.forEach(r => tr(T1, r)); $('res').append(T1); } if (games.length) { tr(T2, ['In the game', 'Game pictures a second', 'Mac readings', 'iPhone readings'], 'th'); games.forEach(x => tr(T2, [GAME.find(s => s.k === x.k).say, f(x.fps), f(x.reads), x.phReads == null ? '' : f(x.phReads)])); $('res').append(T2); }
    $('head').textContent = bad.length ? 'Part of it stopped' : 'Done'; $('line').textContent = (bad.length ? bad.join('. ') + '. ' : '') + 'Save the file and drop it to Claude.';
    const txt = ['iPhone camera test' + (bad.length ? ' STOPPED: ' + bad.join('; ') : ''), ...(got ? ['mac ' + JSON.stringify(K.mac) + ', iphone ' + JSON.stringify(K.phone) + ', whole body in view: ' + (K.fit ? 'yes' : 'no'), 'real pictures a second: mac ' + f(K.rate.mac, 1) + ', iphone ' + f(K.rate.phone, 1), 'mac video clock moved ' + f(clocks.rate, 1) + ' times a second (looked every 12 ms)', ...Object.keys(K.read).map(k => k + ': read ' + K.read[k].n + ', ' + f(K.read[k].ms, 1) + ' ms each, body found ' + f(K.read[k].seen * 100) + '%, skipped ' + K.read[k].lost), 'camera to page: mac ' + f(K.late.mac) + ' ms, iphone ' + f(K.late.phone) + ' ms (as the browser reports it)', 'iphone against mac by the hands: ' + (K.lag ? K.lag.ms + ' ms, match ' + f(K.lag.match, 2) + (K.lag.swapped ? ', left and right swapped' : '') : 'unknown')] : []), ...games.map(x => x.k + ': game ' + f(x.fps, 1) + ' a second, slow ones ' + f(x.slow) + ' ms, mac ' + f(x.reads, 1) + ' readings, delay ' + f(x.late) + ' ms' + (x.phReads == null ? '' : ', iphone ' + f(x.phPics, 1) + ' pictures, ' + f(x.phReads, 1) + ' readings, ' + f(x.phMs, 1) + ' ms each')), 'opened by default: ' + (T.first || 'unknown'), navigator.userAgent, ...notes].join('\n'); $('txt').value = txt;
    file = JSON.stringify({ app: 'miya-twocam-test', v: 1, when: new Date().toISOString(), hand, summary: txt, reps, clocks, cams: got ? { mac: { ...K.mac, model: 'lite', frames: pack(K.got.mac) }, macFull: { model: 'full', frames: pack(K.got.macFull) }, phone: { ...K.phone, model: 'full', frames: pack(K.got.phone) } } : null, lag: K.lag || null, game: games, notes });
  }
  $('save').onclick = () => { const a = document.createElement('a'), d = new Date(), z = x => String(x).padStart(2, '0'); a.href = URL.createObjectURL(new Blob([file], { type: 'application/json' })); a.download = 'iphone-camera-test-' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); $('save').textContent = 'Saved to Downloads'; };
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText($('txt').value); $('copy').textContent = 'Copied'; } catch (e) { $('txt').focus(); $('txt').select(); $('copy').textContent = 'Press Cmd C'; } };

  /* ---------------- Start ---------------- */
  const err = t => { $('err').textContent = t; $('err').hidden = !t; }, cams = async () => (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && !NOT.test(d.label));
  function choose(L) { const m = L.find(d => MACS.test(d.label)) || L[0], o = L.filter(d => d !== m), p = o.find(d => /iphone/i.test(d.label)) || o[0]; T.macId = m ? m.deviceId : ''; T.phoneId = $('pick').value && L.some(d => d.deviceId === $('pick').value) ? $('pick').value : p ? p.deviceId : ''; const s = $('pick'); s.textContent = ''; o.forEach(d => { const e = document.createElement('option'); e.value = d.deviceId; e.textContent = d.label || 'Camera'; e.selected = d.deviceId === T.phoneId; s.append(e); }); s.hidden = o.length < 2; return !!T.phoneId; }
  $('go').onclick = async () => {
    $('go').disabled = true; err('');
    try {
      if (!navigator.mediaDevices || !HTMLVideoElement.prototype.requestVideoFrameCallback) throw new Error('This browser can\u2019t run the test. Use Chrome or Safari.');
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }), l = s.getVideoTracks()[0].label; T.first = MACS.test(l) ? 'the Mac camera' : /iphone/i.test(l) ? 'the iPhone' : 'another camera'; $('go').textContent = 'Looking for your iPhone';
      let ok = false; for (let i = 0; i < 20 && !(ok = choose(await cams())); i++) await wait(500); s.getTracks().forEach(t => t.stop());
      if (!ok) throw new Error('The Mac doesn\u2019t see your iPhone yet. Lock it and keep it close. Then on the iPhone check Settings, General, AirPlay & Continuity: Continuity Camera must be on. A cable helps too. Then press Start again.');
    } catch (x) { err(x.name === 'NotAllowedError' ? 'The camera is blocked for this page. Allow it, then press Start again.' : x.message || String(x)); $('go').textContent = 'Start'; $('go').disabled = false; return; }
    t0 = now(); try { lock = await navigator.wakeLock.request('screen'); } catch (e) {} $('start').hidden = true; $('live').hidden = false; const bad = [];
    try { await throws(); } catch (x) { bad.push('The two cameras: ' + (x.message || x)); readers.slice().forEach(r => r.end()); stopAll(); }
    try { await game(); } catch (x) { bad.push('The game part: ' + (x.message || x)); }
    finish(bad);
  };
})();
