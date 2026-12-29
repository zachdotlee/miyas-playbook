/* iPhone play test, the part that runs inside the game page: the same pass over and over, by itself. It times the pictures; the numbers go to the page around it and nowhere else. */
(() => {
  const say = m => parent.postMessage(Object.assign({ sp: 3 }, m), location.origin), wait = ms => new Promise(r => setTimeout(r, ms)), raf = () => new Promise(r => requestAnimationFrame(r)), pct = (a, p) => { const q = a.slice().sort((x, y) => x - y); return q[Math.min(q.length - 1, Math.floor(q.length * p))] || 0; };
  let on = false, extra = 0, rt = null, work = [], box = null;
  /* how much room is left: the same picture is drawn again, 1 to 5 more times, into a hidden picture of the same size and smoothness */
  const hook = () => { const r0 = renderer.render, f0 = frame; renderer.render = function (sc, cam) { if (extra && sc === scene && cam === camera && !renderer.getRenderTarget()) { const w = renderer.domElement.width, h = renderer.domElement.height; if (!rt || rt.width !== w || rt.height !== h) { if (rt) rt.dispose(); const aa = renderer.getContextAttributes ? renderer.getContextAttributes().antialias : renderer.getContext().getContextAttributes().antialias; rt = aa && renderer.capabilities.isWebGL2 ? new THREE.WebGLMultisampleRenderTarget(w, h) : new THREE.WebGLRenderTarget(w, h); rt.texture.encoding = renderer.outputEncoding; } for (let k = 0; k < extra; k++) { renderer.setRenderTarget(rt); r0.call(this, sc, cam); } renderer.setRenderTarget(null); } return r0.apply(this, arguments); };
    frame = function () { const a = performance.now(), r = f0.apply(this, arguments); work.push(performance.now() - a); return r; }; };
  /* a stand-in for the full scenery: n blocks of 2,500 triangles with their own pictures, all round behind the stands */
  const scenery = n => { if (box) { scene.remove(box); box.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map.dispose(); o.material.dispose(); } }); box = null; } if (!n) return; box = new THREE.Group(); for (let i = 0; i < n; i++) { const c = document.createElement('canvas'); c.width = c.height = 384; const g = c.getContext('2d'); for (let k = 0; k < 300; k++) { g.fillStyle = 'hsl(' + (90 + k * 7 % 60) + ',30%,' + (20 + k * 13 % 40) + '%)'; g.fillRect(k * 53 % 384, k * 97 % 384, 40, 40); } const t = new THREE.CanvasTexture(c), m = new THREE.Mesh(new THREE.SphereGeometry(14, 50, 26), new THREE.MeshLambertMaterial({ map: t, fog: true })), a = i / n * 6.283, d = 100 + i % 4 * 25; m.position.set(Math.sin(a) * d, 12, 50 + Math.cos(a) * d); box.add(m); } scene.add(box); };
  const setup = () => { if (S.state === 'replay') closeReplay(); startDrive(); closePlaybook(true); drive.los = 35; drive.down = 1; drive.marker = 45; toPresnap(true); closePlaybook(true); WX.field = 'stadium'; WX.roll = 'clear'; applyEnvironment(false); S.playIdx = PLAYS.findIndex(q => q.id === 'mesh'); S.covId = 'c3'; setupSnap(); };
  const sharp = pr => { perfCap = pr; perfAcc = perfN = 0; if (curPR !== pr) { curPR = pr; renderer.setPixelRatio(pr); resize(); } };
  const pass = () => { const r = S.recA.find(q => q.active && !q.block) || S.recA[0], T = .8, x = r.x + r.vx * T - qbP.x, z = r.z + r.vz * T - qbP.z; S.yaw = Math.atan2(x, z); S.pitch = .1 + Math.hypot(x, z) * .0055; throwNow('normal'); };
  async function part(s) {
    sharp(s.pr); extra = s.extra || 0; scenery(s.scn || 0); const d = [], W = []; let live = 0; const t0 = performance.now(); let tri = 0, calls = 0;
    while (live < s.sec * 1000 && performance.now() - t0 < Math.max(15000, s.sec * 4000)) {
      setup(); for (let i = 0; i < 30; i++) await raf(); startSnap(); let last = await raf(), thrown = false, end = 0, n = 0; work.length = 0;
      while (end < 25 && n++ < 900) { sharp(s.pr); S.paused = false; if (!thrown && S.state === 'live' && S.phase === 'pre' && S.t > 1.8) { thrown = true; try { pass(); } catch (e) {} } if (S.state === 'result') end++;
        const t = await raf(), dt = t - last; last = t; if (S.state === 'presnap') continue; live += dt; d.push(dt); if (S.t > 1 && !tri) { tri = renderer.info.render.triangles; calls = renderer.info.render.calls; } }
      W.push(...work);
    }
    const sum = d.reduce((x, y) => x + y, 0) || 1; return { fps: 1000 * d.length / sum, slow: pct(d, .95), worst: pct(d, .998), miss: d.filter(x => x > 25).length / sum * 60000, wm: W.reduce((x, y) => x + y, 0) / (W.length || 1), w95: pct(W, .95), w99: pct(W, .99), w: renderer.domElement.width, h: renderer.domElement.height, tri, calls };
  }
  async function run(stages) {
    on = true; window.rollField = () => 'stadium'; settings.intro = false; let k = 0; while (!(typeof NPX !== 'undefined' && (NPX.live || NPX.err)) && k++ < 80) await wait(250); if (window.PHONEPLAY && PHONEPLAY.quick) { PHONEPLAY.quick(); await wait(2500); }
    const q = []; let l = await raf(); for (let i = 0; i < 60; i++) { const t = await raf(); q.push(t - l); l = t; } say({ rate: 1000 / pct(q, .5), sharpNow: curPR, patched: !!THREE.mxSeen }); hook(); let full = false;
    for (let i = 0; i < stages.length; i++) { const s = stages[i]; if (s.extra && full) continue; say({ stage: s.say, at: i / stages.length }); const r = await part(s); if (s.extra && r.fps < 50) full = true; /* found the limit: no need to push harder */ if (!s.skip) say({ part: Object.assign({ k: s.k }, r) }); }
    let gpu = ''; try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); gpu = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) {} say({ done: 1, gpu });
  }
  addEventListener('message', e => { if (e.source === parent && e.origin === location.origin && e.data && e.data.sp === 'plays' && !on) run(e.data.stages).catch(x => say({ err: String(x && x.message || x) })); });
  addEventListener('error', e => say({ note: String(e.message).slice(0, 160) })); setTimeout(() => say({ ready: 1 }), 1500);
})();
