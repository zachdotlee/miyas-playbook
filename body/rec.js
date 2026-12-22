/* =====================================================================
   MIYA'S PLAYBOOK: THROW RECORDER (the self-hosted copy only). Loaded after body.js and setup.js. Opens at the address with ?record on the end, or with THROWREC.open().
   "Start" is the short one (3 touch, 3 bullet, 2 deep, 2 pump fakes); the full set adds sidearm, pump fakes, runs and moves on the run. It keeps what the tracker saw: 33 body points a picture (in the picture and in meters, with depth), which way your face points, their times, what you were asked to do
   and what the game read. No picture and no sound is ever kept. At the end it saves one file on this computer. Nothing is sent anywhere.
   The file plays back through body.js with replay.js, so a fix to the reading can be checked on real throws.
   It only listens: the trackers run exactly as they do in a game, and each picture costs one copy of 231 numbers. Every picture is kept,
   also when the game reads nothing or can't find you.
   ===================================================================== */
(function () {
  const B = window.BODY; if (!B) return;
  const now = () => performance.now(), E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lefty = () => B.cfg.hand === 'L', free = () => lefty() ? 'right' : 'left';
  /* the list. ask = what he was told to do: the truth every read is checked against */
  const THROW = (ask, h, l, yd) => ({ ask, yd, h, l, go: h, ms: 3200 }), RUN = (ask, h, go) => ({ ask, h, l: 'Run first. ' + go + ' when it turns green', go, gl: 'Keep your ' + free() + ' arm pumping', lead: 2600, ms: 3000 });
  /* touch and bullet by name, thrown his own way (Zach, Dec 22: "my touch passes are high release or slower and bullet is like fast"): the screen never says how */
  const PASSES = () => [].concat(Array(3).fill(THROW('touch', 'Touch pass', 'About 20 yards, thrown your way', 20)), Array(3).fill(THROW('bullet', 'Bullet', 'About 20 yards, thrown your way', 20)), Array(2).fill(THROW('deep', 'Deep ball', 'About 40 yards', 40))), FAKE = { ask: 'pump', h: 'Pump fake', l: 'Your way. Don\u2019t let it go', go: 'Pump fake', ms: 2800 };
  const INTRO = (h, l) => ({ intro: 1, h, l: l || 'Red: wait. Green: go. One throw each time it turns green.' });
  const TEN = () => [].concat(INTRO('8 throws, 2 fakes'), PASSES(), Array(2).fill(FAKE));
  const LIST = () => [].concat(
    INTRO('10 throws'), PASSES(), Array(2).fill(THROW('side', 'Sidearm', 'Thrown your way')), INTRO('4 pump fakes', 'Red: wait. Green: fake it.'), Array(4).fill(FAKE),
    { intro: 1, h: '3 runs', l: 'Pump your arms in place until the green goes away.' }, Array(2).fill({ ask: 'runBoth', h: 'Run', l: 'Pump both arms', go: 'Run', ms: 5000 }), { ask: 'runFree', h: 'Run, one arm', l: 'Ball tucked. Pump only your ' + free() + ' arm', go: 'Run', ms: 5000 },
    { intro: 1, h: '6 on the run', l: 'Blue: run. Green: throw or fake, and keep your ' + free() + ' arm pumping.' }, Array(2).fill(RUN('onThrow', 'Run and throw', 'Throw')), Array(2).fill(RUN('onSide', 'Run and sidearm', 'Sidearm')), Array(2).fill(RUN('onPump', 'Run and pump fake', 'Fake it')));
  const isRun = a => /^run/.test(a), onRun = a => /^on/.test(a), isPump = a => /pump$/i.test(a), isSide = a => /side$/i.test(a);

  const css = document.createElement('style'); css.textContent = `
#recWin{position:fixed;inset:0;z-index:99995;display:flex;flex-direction:column;background:#05070c;color:var(--ink);font:500 20px/1.35 var(--body)}#recWin[hidden]{display:none}#recWin *{box-sizing:border-box}
#recWin .vw{position:relative;flex:1 1 0;min-height:0}#recWin canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}#recWin.off canvas{visibility:hidden}
#recWin .n{position:absolute;left:0;top:0;padding:12px 22px;background:rgba(5,7,12,.85);font:italic 800 clamp(30px,4.4vw,72px)/1 var(--display);text-transform:uppercase}#recWin .n:empty{display:none}
#recWin .ph{position:absolute;right:0;top:0;z-index:2;padding:12px 22px;background:#26304a;color:#fff;font:italic 800 clamp(26px,3.4vw,56px)/1 var(--display);text-transform:uppercase}#recWin .ph[hidden]{display:none}#recWin .ph.yes{background:#0f8a48}#recWin .ph.warn{background:#8a5a00}#recWin .ph.no{background:#b3202f}
#recWin .bd{flex:none;min-height:36vh;padding:2.4vh 3vw;background:#161d2e;display:flex;flex-direction:column;justify-content:center}#recWin.go .bd{background:#0f8a48}#recWin.run .bd{background:#1c56a8}#recWin.wait .bd{background:#8f1d2c}#recWin.ok .bd{background:var(--gold);color:var(--gold-ink)}#recWin.bad .bd{background:#5a4300}#recWin.off .bd{min-height:0;flex:0 1 auto;margin:auto;max-width:1000px;background:none}#recWin.off .vw{display:none}
#recWin h2{margin:0;font:italic 800 min(13vw,21vh)/.92 var(--display);text-transform:uppercase;letter-spacing:0}#recWin.off h2{font-size:clamp(44px,8vw,104px)}#recWin p{margin:1.2vh 0 0;font:700 clamp(22px,min(3.4vw,5.4vh),56px)/1.15 var(--body)}#recWin.off p{font:500 clamp(18px,1.9vw,26px)/1.4 var(--body)}
#recWin .bt{flex:none;display:flex;flex-wrap:wrap;gap:12px;padding:12px 3vw;background:#0b0f18}#recWin.off .bt{justify-content:center;background:none;margin-bottom:auto;padding-top:28px}#recWin button{min-height:52px;padding:6px 24px;border:1px solid var(--edge-2);background:rgba(255,255,255,.08);color:var(--ink);font:700 18px/1.1 var(--body);cursor:pointer}#recWin button.p{background:var(--gold);border-color:var(--gold);color:var(--gold-ink);font:italic 800 26px/1 var(--display);text-transform:uppercase}#recWin button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#recWin .bt small{display:block;margin-top:3px;font:500 13px/1 var(--body);text-transform:none;opacity:.75}`;
  document.head.appendChild(css);

  const R = window.THROWREC = { on: false, st: '', reps: [], ev: [], fr: [], ph: [], face: [] };
  let W = null, cv = null, list = [], at = 0, rep = null, tick = 0, stT = 0, unfeed = null, nMiss = 0, t0 = 0, d0 = 0, seenT = 0, lostT = 0, pausedFrom = '', cfg0 = null, saidT = 0, btns = [];
  const q = s => W.querySelector(s), rel = t => Math.round((t - t0) * 100) / 100;

  /* ---------------- what the tracker saw ---------------- */
  const live = () => R.st && !/^(home|cam|end|pause)$/.test(R.st);
  /* one picture: its time, how long reading it took, and the points as whole numbers (1 = 0.0001 of the picture, or 0.1 mm) */
  let bodyT = 0; function keep(r, ft) { if (!live()) return; const L = r && r.landmarks && r.landmarks[0], Wd = r && r.worldLandmarks && r.worldLandmarks[0], ok = !!(L && Wd), old = R.fr[R.fr.length - 1]; if (old && B.RN && B.RN.on) old.f |= 2; /* the read of the last picture is in by now */
    let a = null; if (ok) { a = new Int16Array(231); const c = v => Math.max(-32767, Math.min(32767, Math.round(v * 1e4))); for (let k = 0, j = 0; k < 33; k++) { const p = L[k], w = Wd[k]; a[j++] = c(p.x); a[j++] = c(p.y); a[j++] = c(p.z || 0); a[j++] = p.visibility == null ? 10000 : c(p.visibility); a[j++] = c(w.x); a[j++] = c(w.y); a[j++] = c(w.z); } }
    if (ok) { bodyT = now(); arm('lap', Wd); } R.fr.push({ t: ft, d: now() - ft, f: (ok ? 1 : 0) | (B.phLive && B.phLive() ? 4 : 0), a }); see(L); }
  /* listens at the tracker itself, so nothing in the reading changes */
  const face = r => { if (!live()) return; const M = r && r.facialTransformationMatrixes && r.facialTransformationMatrixes[0], d = M && (M.data || M); R.face.push([rel(now()), d ? Math.round(-Math.atan2(d[8], d[10]) * 1800 / Math.PI) / 10 : null]); };
  /* puts a tracker back exactly as it was. The body reader on its own thread keeps detectForVideo on the object itself, so just deleting ours left it with none: after one recording the
     body was not read again until the page was refreshed, in the recorder and in the game (Zach, Dec 22: "seemed not to work this time") */
  const hook = (o, w) => { const own = Object.prototype.hasOwnProperty.call(o, 'detectForVideo'), f = o.detectForVideo; o.detectForVideo = w(f); const g = o.detectForVideo; return () => { if (o.detectForVideo !== g) return; if (own) o.detectForVideo = f; else delete o.detectForVideo; }; };
  let tapped = null, tapF = null, tapL = null, offP = null, offF = null; function tap() { const H = B.T && B.T.face; if (H && tapF !== H) { if (offF) offF(); tapF = H; offF = hook(H, f => function () { const r = f.apply(this, arguments); try { face(r); } catch (e) { console.error(e); } return r; }); }
    const T = B.T && B.T.pose; if (T && tapped !== T) { if (offP) offP(); tapped = T; offP = hook(T, f => function () { const ft = now(), r = f.apply(this, arguments); try { keep(r, ft); } catch (e) { console.error(e); } return r; }); }
    const K = window.LINK; if (K && !tapL) { tapL = { K, f: K.unpackPose }; K.unpackPose = b => { if (live() && b && b.byteLength) R.ph.push({ t: now(), b: new Uint8Array(b).slice() }); const o = tapL.f(b); try { if (live() && o) arm('ph', o.W); } catch (e) { console.error(e); } return o; }; } }
  function untap() { if (offP) offP(); if (offF) offF(); offP = offF = tapped = tapF = null; if (tapL) tapL.K.unpackPose = tapL.f; tapL = null; }
  /* did he move at all (Zach, Dec 22: "it needs to stop, not keep moving to 3 out of 8 if I didn't even do any action")? Any clear arm movement counts, from either camera, and never whether the game
     could read it: a throw the game misses is the one worth recording. Measured as how far hand and elbow travel up or down against the shoulder in 0.9 s. In his recordings a throw is over 0.9 m,
     a sidearm 0.6, his smallest fake 0.40, a run in place 0.23, standing ready about 0.05 */
  let arms = {}, moveT = 0, moveL = 0; const armReset = () => { arms = {}; moveT = moveL = 0; };
  function arm(src, Wd) { if (R.st !== 'go' || !Wd) return; const t = now(), run = isRun(rep.ask) || onRun(rep.ask), S0 = arms[src] = arms[src] || { L: [], R: [] }, me = lefty() ? 'L' : 'R'; let go = 0;
    ['L', 'R'].forEach(k => { if (k !== me && !run) return; const o = k === 'L' ? 0 : 1, x = 2 * Wd[11 + o].y - Wd[13 + o].y - Wd[15 + o].y, A = S0[k]; A.push([t, x]); while (t - A[0][0] > 900) A.shift(); const n = A.length; if (n < 3) return; const v = A.map(q => q[1]).sort((a, b) => a - b), c = n > 7 ? 1 : 0; go = Math.max(go, v[n - 1 - c] - v[c]); /* one odd picture is not a movement, unless the computer reads only a few a second */ });
    if (go > 0.15) moveL = t; if (!moveT && go > (run ? 0.15 : isPump(rep.ask) ? 0.3 : isSide(rep.ask) ? 0.4 : 0.5)) moveT = t; }
  /* can it see what this move needs? Hands may hide each other on the ball, so elbows and shoulders decide */
  function see(L) { const t = now(), one = lefty() ? 13 : 14, need = [0, 11, 12].concat(rep && (isRun(rep.ask) || onRun(rep.ask)) ? [13, 14] : [one]), ok = !!L && need.every(k => (L[k].visibility == null || L[k].visibility > 0.4) && L[k].x > -0.02 && L[k].x < 1.02 && L[k].y > -0.03 && L[k].y < 1.03); if (ok) { if (!seenT) seenT = t; lostT = 0; } else { if (!lostT) lostT = t; if (t - lostT > 500) seenT = 0; } }
  function heardEvent(e) { if (!live()) return; const o = { t: rel(now()) }; ['kind', 'type', 'name', 'counts', 'near', 'why', 'yd', 'ang', 'ms', 'm', 'note'].forEach(k => { if (e[k] != null) o[k] = e[k]; }); R.ev.push(o); }
  function misses() { const M = B.misses ? B.misses() : []; M.filter(m => m.t > nMiss).forEach(m => { nMiss = m.t; if (live()) R.ev.push({ t: rel(t0 + (m.t - d0)), miss: m.why, fix: m.fix, x: m.x }); }); }

  /* is the phone there? Big enough to read from where he throws, before and during (Zach, Dec 22: "you also need to tell me if my phone's connected or not") */
  let hadPh = false, phWas = ''; function phone() { const P = B.PH; if (!P) return ['', '']; const up = !!P.up, ago = now() - (P.got || 0); if (up) hadPh = true;
    if (!up) return hadPh ? ['no', 'Phone dropped'] : ['', 'Phone not connected']; if (B.cfg.phoneOn === false) return ['', 'Phone is off']; if (ago > 2500) return ['no', 'Phone stopped sending']; return P.L ? ['yes', '\u2713 Phone connected'] : ['warn', 'Phone can\u2019t see you']; }
  function phSign() { const [c, t] = phone(), k = c + t; if (k === phWas) return; phWas = k; const e = q('.ph'); e.hidden = !t; e.className = 'ph ' + c; e.textContent = t; if (R.st === 'home') home(); }
  const homeSay = () => { const c = phone()[0]; return c === 'yes' || c === 'warn' ? 'Both cameras will be recorded.' : c === 'no' ? 'Your phone lost its link. Close this and link it again to record your side.' : 'Your phone is not connected, so only the laptop will be recorded. To add your side, close this and link the phone first.'; };

  /* ---------------- the walk-through ---------------- */
  function show(c, h, l, n) { W.className = c || ''; q('h2').textContent = h; q('p').textContent = l || ''; q('.n').textContent = n || ''; }
  function buttons(b) { btns = b; q('.bt').innerHTML = b.map((x, i) => '<button type="button" data-i="' + i + '"' + (x.p ? ' class="p"' : '') + '>' + E(x.t) + (x.say && B.cfg.voice ? '<small>say \u201c' + E(x.say) + '\u201d</small>' : '') + '</button>').join(''); }
  const CTL = () => buttons([{ t: 'Redo that one', say: 'redo', f: redo }, { t: 'Skip', say: 'skip', f: skip }, { t: 'Pause', say: 'pause', f: pause }, { t: 'Stop and save', say: 'stop', f: end }]);
  function set(st) { R.st = st; stT = now(); }
  const count = () => { const it = list[at], same = list.filter(x => !x.intro && grp(x) === grp(it)), before = list.slice(0, at).filter(x => !x.intro && grp(x) === grp(it)).length; return (before + 1) + ' of ' + same.length; }, grp = x => onRun(x.ask) ? 'o' : isRun(x.ask) ? 'r' : isPump(x.ask) ? 'p' : 't';
  function step() { const it = list[at]; if (!it) { end(); return; } if (it.intro) { rep = null; set('intro'); show('', it.h, it.l); return; }
    rep = { i: R.reps.length, ask: it.ask, yd: it.yd, a: rel(now()) }; R.reps.push(rep); set('ready'); wait(); }
  /* red, the word Wait and a count down: he threw before the green twice the first time */
  const WAIT = 2600; let left = 0; function wait() { const it = list[at]; left = Math.ceil((WAIT - (now() - stT)) / 870); show('wait', 'Wait ' + Math.max(1, left), 'Next: ' + it.h + '. ' + it.l, count()); }
  /* what the game made of the rep: only told, never used to skip or repeat one. A miss is what this is for */
  function verdict(r) { const E0 = R.ev.filter(e => e.t >= r.a && e.t <= rel(now())), mv = E0.filter(e => e.kind && !e.near), arm = mv.filter(e => !/^run/.test(e.kind)), th = arm.find(e => /^(normal|bullet|touch|side|jump)$/.test(e.kind));
    if (isRun(r.ask)) { const F = R.fr.filter(f => rel(f.t) >= r.g && f.a), on = F.filter(f => f.f & 2).length; r.ok = F.length > 0 && on >= F.length * 0.5; return r.ok ? 'The game read: running' : 'The game missed most of that run'; }
    const early = r.r != null && arm.some(e => e.t < r.g); if (early) { r.ok = false; return 'The game read an arm move while you ran'; }
    if (isPump(r.ask)) { r.ok = arm.some(e => e.kind === 'pump') && !th; return r.ok ? 'The game read: pump fake' : th ? 'The game read a throw' : 'The game missed it'; }
    r.ok = !!th && (!isSide(r.ask) || th.kind === 'side'); return th ? 'The game read: ' + ({ side: 'sidearm', touch: 'touch pass', bullet: 'bullet' }[th.kind] || 'throw') + (th.yd ? ', ' + Math.round(th.yd) + ' yards' : '') : arm.some(e => e.kind === 'pump') ? 'The game read a pump fake' : 'The game missed it'; }
  function finish() { misses(); rep.b = rel(now()); const w = verdict(rep); set('saved'); show('ok', 'Saved', w, count()); }
  function redo() { if (!rep && !R.reps.length || !/^(ready|go|saved|intro)$/.test(R.st)) return; let k = at; if (R.st === 'ready' || R.st === 'intro') { if (rep) { R.reps.pop(); } do k--; while (k >= 0 && list[k].intro); if (k < 0) { step(); return; } } const last = R.reps[R.reps.length - 1]; if (last) { last.redo = true; if (last.b == null) last.b = rel(now()); } at = k; step(); }
  function skip() { if (R.st === 'saved') { at++; step(); return; } if (!/^(ready|go)$/.test(R.st)) return; if (rep && rep.b == null) R.reps.pop(); at++; step(); }
  function pause() { if (!live()) return; if (rep && rep.b == null) R.reps.pop(); pausedFrom = R.st; if (R.st === 'saved') at++; set('pause'); show('', 'Paused', 'Nothing is being recorded.'); buttons([{ t: 'Keep going', say: 'go', p: 1, f: resume }, { t: 'Stop and save', say: 'stop', f: end }]); }
  function resume() { CTL(); if (pausedFrom === 'find') { find(); return; } step(); }
  function find() { rep = null; seenT = 0; set('find'); show('', 'Step back', 'Stand where you play, so I can see your head, shoulders and throwing arm.'); }
  /* nobody in the picture, or the body reader has stopped: say which, and stay here */
  function blind(t) { const F = R.fr[R.fr.length - 1], off = !F || t - F.t > 3000; show('bad', off ? 'Not reading you' : 'Can\u2019t see you', off ? 'Your body is not being read. Stop, refresh the page and start again.' : 'Step into the picture. It waits for you.'); }
  function beat() { if (!R.on) return; phSign(); tap(); misses(); const t = now(), k = t - stT;
    if (R.st === 'find') { if (seenT && t - seenT > 1200 || k > 9000 && t - bodyT < 1000) { R.any = !seenT; step(); } /* only part of him: record anyway, that is worth knowing */ else if (k > 9000) blind(t); }
    else if (R.st === 'intro') { if (k > 3800) { at++; step(); } }
    else if (R.st === 'ready') { const lost = !R.any && (lostT && t - lostT > 500 || !R.fr.length || t - R.fr[R.fr.length - 1].t > 1500); if (lost && R.lost && t - R.lost > 5000 && t - bodyT < 1000) { R.any = true; R.lost = 0; } else if (lost) { rep.a = rel(t); stT = t; show('bad', 'Can\u2019t see you', isRun(rep.ask) || onRun(rep.ask) ? 'I need your head and both arms in the picture.' : 'I need your head, shoulders and throwing arm in the picture.', count()); R.lost = R.lost || t; } else { if (R.lost || Math.ceil((WAIT - k) / 870) !== left) { R.lost = 0; wait(); } if (k > WAIT) { const it = list[at]; set('go'); armReset(); if (it.lead) { rep.r = rel(t); show('run', 'Run', 'Pump both arms', count()); } else { rep.g = rel(t); show('go', it.go, it.l, count()); } } } }
    else if (R.st === 'go') { const it = list[at], m = moveT ? t - moveT : 0; if (!moveT) { if (k > 4000 && !rep.held) { rep.held = true; q('p').textContent = 'Take your time. It waits for you'; } }
      else if (it.lead && rep.g == null) { if (m > it.lead) { rep.g = rel(t); show('go', it.go, it.gl, count()); } }
      else if (it.lead || isRun(it.ask) ? m > (it.lead || 0) + it.ms : m > 900 && t - moveL > 500 || m > 3200) finish(); } /* the arm has moved and come to rest */
    else if (R.st === 'saved') { if (k > 1300) { at++; step(); } } }
  let full = false; const ten = () => { full = false; start(); }, all = () => { full = true; start(); };
  async function start() { set('cam'); show('off', 'Starting the camera', 'Press Allow if your browser asks.'); buttons([]); R.reps = []; R.ev = []; R.fr = []; R.ph = []; R.face = []; rep = null; at = 0; R.any = false; bodyT = 0; list = full ? LIST() : TEN(); R.lost = 0;
    if (B.range && B.range.active) B.range.stop(); if (window.SETUP && SETUP.on) SETUP.close(); if (B.couch && B.opt) B.opt('couch', false);
    const C = JSON.parse(JSON.stringify(B.cfg)); ['words', 'spots', 'spot', 'know', 'af', 'thLog', 'thPrev', 'arm'].forEach(k => delete C[k]); cfg0 = C;
    const r = await B.view(cv); if (!R.on) { B.view(null); return; } if (!r.ok) { show('off', 'No camera', r.err || 'The camera did not start.'); buttons([{ t: 'Try again', p: 1, f: start }, { t: 'Close', f: close }]); return; }
    t0 = now(); d0 = Date.now(); nMiss = d0; unfeed = B.feed(heardEvent); tap(); CTL(); find(); }

  /* ---------------- the file ---------------- */
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  function file() { const F = R.fr, n = F.length, body = F.filter(f => f.a), P = new Int16Array(body.length * 231); body.forEach((f, i) => P.set(f.a, i * 231)); const v = B.vid || {}, sec = n > 1 ? (F[n - 1].t - F[0].t) / 1000 : 0;
    return { app: 'miya-throws', v: 1, when: new Date(d0).toISOString(), camera: { w: v.videoWidth || R.vw || 0, h: v.videoHeight || R.vh || 0, fps: R.fps || 0 }, perf: R.perf || null, pictures: n, seconds: Math.round(sec), hand: B.cfg.hand, cfg: cfg0,
      reps: R.reps.map(r => ({ i: r.i, ask: r.ask, yd: r.yd, a: r.a, r: r.r, g: r.g, b: r.b, ok: r.ok, redo: r.redo })), events: R.ev,
      face: R.face, frames: { per: 7, t: F.map(f => rel(f.t)), d: F.map(f => Math.round(f.d * 10) / 10), f: F.map(f => f.f).join(''), pts: b64(new Uint8Array(P.buffer)) }, phone: R.ph.length ? { sq: B.PH && B.PH.sq || null, on: B.cfg.phoneOn !== false, t: R.ph.map(p => rel(p.t)), len: R.ph.map(p => p.b.length), data: R.ph.map(p => b64(p.b)) } : null }; }
  function save() { const d = new Date(d0), z = v => String(v).padStart(2, '0'), name = 'my-throws-' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + '.json', a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(R.out)], { type: 'application/json' })); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return name; }
  function end() { if (!R.on || R.st === 'end') return; misses(); if (rep && rep.b == null) R.reps.pop(); R.fps = B.fps; R.perf = B.perf ? B.perf() : null; if (B.vid) { R.vw = B.vid.videoWidth; R.vh = B.vid.videoHeight; } const good = R.reps.filter(r => !r.redo); set('end'); stopAll();
    if (!good.length) { show('off', 'Nothing recorded yet', 'Start again when you are ready.'); buttons([{ t: 'Start', p: 1, say: '', f: start }, { t: 'Close', f: close }]); return; }
    R.out = file(); const name = save(), c = g => { const a = good.filter(r => grp(r) === g); return a.length ? a.filter(r => r.ok).length + ' of ' + a.length : ''; }, w = [['t', 'throws'], ['p', 'pump fakes'], ['r', 'runs'], ['o', 'on the run']].map(([g, s]) => c(g) && c(g) + ' ' + s).filter(Boolean).join(', ');
    const ps = R.ph.length ? (R.ph[R.ph.length - 1].t - R.ph[0].t) / 1000 : 0, fs = R.fr.length ? (R.fr[R.fr.length - 1].t - R.fr[0].t) / 1000 : 0, cams = !R.fr.some(f => f.a) ? 'The laptop did not read your body. Refresh the page and record again. ' : !ps ? 'Laptop view only, no phone. ' : ps > fs * 0.9 ? 'Both cameras are in it. ' : 'The phone is in only ' + Math.round(100 * ps / Math.max(1, fs)) + '% of it. '; show('off', 'All saved', cams + 'The game read ' + w + ' right. Your file is ' + name + ', in your Downloads folder. Drop it in the project chat and the misses can be fixed with it.'); buttons([{ t: 'Save the file again', p: 1, f: save }, { t: 'Throw again', f: ten }, { t: 'Full set, 3 minutes', f: all }, { t: 'Close', f: close }]); }
  function stopAll() { untap(); if (unfeed) unfeed(); unfeed = null; if (B.view) B.view(null); }

  /* ---------------- open and close ---------------- */
  function make() { W = document.createElement('div'); W.id = 'recWin'; W.hidden = true; W.setAttribute('role', 'dialog'); W.setAttribute('aria-label', 'Record my throws'); W.innerHTML = '<div class="vw"><canvas width="960" height="540"></canvas><div class="n"></div></div><div class="bd" role="status"><h2></h2><p></p></div><div class="bt"></div><div class="ph" role="status" hidden></div>'; document.body.appendChild(W); cv = q('canvas');
    q('.bt').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b || !e.isTrusted && /^(ready|go|saved)$/.test(R.st)) return; /* a hand in the air during a rep presses nothing */ const x = btns[+b.dataset.i]; b.blur(); if (x) x.f(); }); }
  const word = t => { t = String(t || '').toLowerCase().replace(/[^a-z ]/g, ' ').trim().split(/\s+/); const w = t[t.length - 1]; return t.length < 4 && btns.find(b => b.say && b.say === w) || null; };
  /* while this is open the game underneath hears no words and no keys */
  function ears(on) { const S0 = window.SETUP; if (!S0) return; if (on && !R.ears) { R.ears = { has: S0.has, heard: S0.heard }; S0.has = t => !!word(t); S0.heard = t => { const b = word(t); if (b && now() - saidT > 1200) { saidT = now(); b.f(); } return true; }; } else if (!on && R.ears) { Object.assign(S0, R.ears); R.ears = null; } }
  addEventListener('keydown', e => { if (!R.on || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key; if (k === 'Tab' || k === 'Enter' && e.target.closest && e.target.closest('#recWin button')) { e.stopImmediatePropagation(); return; } e.preventDefault(); e.stopImmediatePropagation(); if (!e.isTrusted || e.repeat) return; if (k === ' ') { if (live()) pause(); else if (R.st === 'pause') resume(); else if (R.st === 'home') ten(); } else if (k === 'r' || k === 'R') redo(); else if (k === 'Escape') { if (live() || R.st === 'pause') end(); else close(); } }, true);
  function open(here) { if (R.on) return; if (!W) make(); if (here !== true && typeof PB !== 'undefined' && !PB.open) { location.href = location.pathname + '?record'; return; } /* a play is on the field: start from a fresh page */ R.on = true; W.hidden = false; ears(true); set('home'); phWas = ''; phSign(); home(); buttons([{ t: 'Start', p: 1, f: ten }, { t: 'Full set, 3 minutes: sidearm, fakes, runs too', f: all }, { t: 'Close', f: close }]); q('button').focus(); clearInterval(tick); tick = setInterval(beat, 50); }
  function home() { show('off', 'Record my throws', homeSay() + ' 3 touch passes, 3 bullets, 2 deep balls and 2 pump fakes. Wait on red, go on green. It waits for you each time. It keeps the dots of your body and your arm settings. No video, no sound, and the file stays on this computer until you share it.'); }
  function close() { if (!R.on) return; if (live() || R.st === 'pause' || R.st === 'cam') stopAll(); R.on = false; R.st = ''; clearInterval(tick); W.hidden = true; ears(false); if (/[?&]record\b/.test(location.search)) window.history.replaceState(null, '', location.pathname); }
  Object.assign(R, { open, close, file, LIST });
  if (/[?&]record\b/.test(location.search)) { const go = () => { if (typeof PB === 'undefined' || PB.open) open(); else if (n++ < 40) setTimeout(go, 250); else open(true); }; let n = 0; go(); }
})();
