/* iPhone camera test, the part that runs inside the game page: plays the same play over and over, counts the pictures the game draws and the body readings that get through. The numbers go to the page around it and nowhere else. */
(() => {
  const say = m => parent.postMessage(Object.assign({ sp: 2 }, m), location.origin), wait = ms => new Promise(r => setTimeout(r, ms)), raf = () => new Promise(r => requestAnimationFrame(r));
  let on = false, main = 0;
  const watch = () => { const t = BODY.T && BODY.T.pose; if (!t || t.__w || BODY.PW.on) return; const f = t.detectForVideo; t.__w = 1; t.detectForVideo = function () { if (!BODY.PW.on) main++; return f.apply(this, arguments); }; };
  const reads = () => BODY.PW.on ? BODY.PW.n : main;
  const setup = () => { if (S.state === 'replay') closeReplay(); startDrive(); closePlaybook(true); drive.los = 35; drive.down = 1; drive.marker = 45; toPresnap(true); closePlaybook(true); WX.field = 'stadium'; WX.roll = 'clear'; applyEnvironment(false); S.playIdx = PLAYS.findIndex(q => q.id === 'mesh'); S.covId = 'c3'; setupSnap(); };
  const sharp = pr => { perfCap = pr; perfAcc = perfN = 0; if (curPR !== pr) { curPR = pr; renderer.setPixelRatio(pr); resize(); } };
  const pct = (a, p) => { const q = a.slice().sort((x, y) => x - y); return q[Math.min(q.length - 1, Math.floor(q.length * p))] || 0; };
  async function camera() {
    say({ stage: 'Starting the camera' }); BODY.setCouch(false); let k = 0;
    while (!(BODY.T.pose && (BODY.PW.on || BODY.PW.dead || k > 60)) && k++ < 240) { await wait(250); if (/did not start|no camera/.test(BODY.err || '')) throw new Error(BODY.err); }
    if (!BODY.T.pose) throw new Error('the body reader did not load. ' + (BODY.err || '')); await wait(1000);
  }
  /* one stretch of play. Everything is counted only while a play is on */
  async function part(s) {
    BODY.cfg.head = s.head ? 'smooth' : 'off'; sharp(s.pr); setup(); for (let i = 0; i < 40; i++) await raf(); startSnap();
    const d = [], late = []; let last = await raf(), live = 0, n = 0, seen = 0, lt = 0, r0 = reads(); const t0 = last;
    while (live < s.sec * 1000 && last - t0 < Math.max(12000, s.sec * 2600)) {
      watch(); sharp(s.pr); S.paused = false; if (S.state !== 'live' && S.state !== 'snapping' && S.state !== 'dead') { setup(); startSnap(); }
      const L = S.state === 'live', t = await raf(), r = reads(), dt = t - last;
      if (L) { live += dt; d.push(dt); n += Math.max(0, r - r0); if (BODY.lap && BODY.lap.t !== lt) { lt = BODY.lap.t; seen++; } if (r > r0 && BODY.PW.late) late.push(BODY.PW.late); }
      r0 = r; last = t;
    }
    const sum = d.reduce((x, y) => x + y, 0) || 1;
    return { fps: 1000 * d.length / sum, slow: pct(d, 0.95), reads: s.cam ? n / (live || 1) * 1000 : null, seen: n ? Math.min(1, seen / n) : 0, late: s.cam && late.length ? pct(late, 0.5) : null, w: renderer.domElement.width, h: renderer.domElement.height, live: live / 1000 };
  }
  async function run(stages) {
    on = true; window.rollField = () => WX.field; settings.intro = false; let k = 0; while (!(typeof NPX !== 'undefined' && (NPX.live || NPX.err)) && k++ < 80) await wait(250);
    const out = []; let cam = false;
    for (let i = 0; i < stages.length; i++) { const s = stages[i]; if (s.cam && !cam) { await camera(); cam = true; } say({ stage: s.say, at: i / stages.length }); const r = await part(s); if (!s.skip) { out.push(Object.assign({ k: s.k }, r)); say({ part: out[out.length - 1] }); } }
    let gpu = ''; try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); gpu = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) {}
    const v = BODY.vid; say({ done: 1, gpu, cam: v ? v.videoWidth + ' x ' + v.videoHeight + ' at ' + (BODY.fps || 0) : '', thread: BODY.PW.on ? 'own thread' : 'shared (' + (BODY.PW.dead || 'not started') + ')' }); try { v && v.srcObject.getTracks().forEach(t => t.stop()); } catch (e) {}
  }
  addEventListener('message', e => { if (e.source === parent && e.origin === location.origin && e.data && e.data.sp === 'run' && !on) run(e.data.stages).catch(x => say({ err: String(x && x.message || x) })); });
  addEventListener('error', e => say({ note: String(e.message).slice(0, 160) })); setTimeout(() => say({ ready: 1 }), 1500);
})();
