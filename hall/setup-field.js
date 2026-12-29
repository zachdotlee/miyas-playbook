/* SET-UP FIELD (rebuild list item 63), TEST COPY ONLY. Training: put a ball carrier and up to 11 defenders anywhere, press Go, watch or run it, then run the very same thing again.
   In: the "Set-up Field" button in the gym, or the page address with #setup. It uses the game's own players, chase, tackles, moves, recording and replay; nothing about how they play is changed here.
   Nothing counts: every rep runs as a locked rep in Practice (S.lockRep), and its entries leave the History list when you go back to Training.
   SAME PLAY TWICE: while a set-up runs, the play moves in whole steps of 1/240 s whatever the screen does (the rest of a picture's time waits for the next picture), and every step gets its own dice from
   the set-up's number and the step's number. Nothing here reads the clock on the wall. "Again" keeps the number, "New dice" takes the next one. A normal play never comes through here.
   For other test copies: SETUPF.open(), SETUPF.set(setup), SETUPF.go(), SETUPF.on. */
(() => {
if (!/\/try\//.test(location.pathname) || typeof simStep !== 'function' || typeof beginLive !== 'function') return;
const KEY = 'pocketreads-try.setup', WIDE = FIELD_HALF, LONG = 36, KIND = { CB: ['Corner', ['CB_L', 'CB_R', 'NB']], S: ['Safety', ['SS', 'FS']], LB: ['Linebacker', ['LB_M', 'LB_W']], DL: ['Lineman', ['DL2', 'DL3', 'DL1', 'DL4']] },
  WHO = [['QB', 'You run it'], ['RB', 'Running back'], ['X', 'Receiver'], ['Y', 'Tight end']], PACE = [['0', 'Standing', 0], ['1', 'Jogging', 3.5], ['2', 'Running', 7]], VIEW = [['behind', 'Behind'], ['side', 'Side'], ['above', 'Above']],
  SPOT = [[40, 'Midfield'], [72, 'Red zone']], q$ = s => document.querySelector(s), copy = o => JSON.parse(JSON.stringify(o));
/* a set-up: who has the ball, where (yards: x to the right of the middle as you look downfield, z from your own goal line), a = the way he faces (0 = downfield, 90 = to the right), v = his pace at Go */
const man = (x, z, a, v, k) => k ? { k, x, z, a, v } : { x, z, a, v };
const QUICK = [
  ['One on one', z => ({ r: man(0, z, 0, 0), d: [man(0, z + 10, 180, 0, 'S')] })],
  ['Side on', z => ({ r: man(-6, z, 0, 2), d: [man(8, z + 9, 235, 2, 'LB')] })],
  ['Two men', z => ({ r: man(0, z, 0, 0), d: [man(-7, z + 9, 140, 0, 'CB'), man(7, z + 9, 220, 0, 'S')] })],
  ['Chased', z => ({ r: man(0, z + 6, 0, 1), d: [man(2, z + 2, 0, 2, 'CB'), man(-9, z + 20, 160, 0, 'S')] })],
  ['All eleven', z => ({ r: man(0, z, 0, 0), d: [man(-1.5, z + 5, 180, 0, 'DL'), man(1.5, z + 5, 180, 0, 'DL'), man(-5, z + 5, 180, 0, 'DL'), man(5, z + 5, 180, 0, 'DL'), man(-3, z + 9, 180, 0, 'LB'), man(4, z + 9, 180, 0, 'LB'), man(-16, z + 11, 180, 0, 'CB'), man(16, z + 11, 180, 0, 'CB'), man(10, z + 10, 180, 0, 'CB'), man(-7, z + 18, 180, 0, 'S'), man(8, z + 19, 180, 0, 'S')] })]];
let U = Object.assign({ who: 'QB', at: 40, view: 'behind', sd: 1 }, QUICK[0][1](45)), undo = [], sel = -2, on = false, was = null, ed = null, card = null, acc = 0, k = 0, end = null, want = false; /* sel: -2 nobody, -1 the runner, 0.. a defender */
const fix = u => { if (!u || !u.r || !Array.isArray(u.d) || !WHO.some(w => w[0] === u.who)) return null; const ok = m => m && ['x', 'z', 'a', 'v'].every(n => isFinite(m[n])); return ok(u.r) && u.d.every(m => ok(m) && KIND[m.k]) ? u : null; };
try { const u = fix(JSON.parse(localStorage.getItem(KEY))); if (u) U = u; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(U)); } catch (e) {} };

/* ---------- the dice and the clock ---------- */
const mix = (a, b) => { let h = (a | 0) ^ Math.imul(b | 0, 0x9E3779B1); h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B); h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35); return (h ^ (h >>> 16)) >>> 0; };
function dice(n, f) { const o = Math.random; let s = mix(U.sd * 7919 + 13, n); Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; try { return f(); } finally { Math.random = o; } }
const sim0 = simulate;
simulate = function (dt, scale = 1) {
  if (!on || (S.state !== 'live' && S.state !== 'dead')) return sim0.apply(this, arguments);
  const h = CONFIG.physics.substep; acc += dt * scale;
  while (acc >= h - 1e-9 && (S.state === 'live' || S.state === 'dead')) { acc = Math.max(0, acc - h); if (S.phase === 'yac' && !S.defA.length) S.yacT = S.t; /* nobody to beat: run as long as you like */ dice(1000 + k++, () => sim0(h, 1)); } };
/* the picture sits between two steps: men and ball are drawn where they will be by then, and put back at once */
function between(f, self, args) {
  if (!on || acc <= 0 || S.state !== 'live') return f.apply(self, args);
  const L = ALL.filter(p => p.active).map(p => [p, p.x, p.z]), b = S.ball, bx = b && b.x, bz = b && b.z; for (const [p] of L) { p.x += p.vx * acc; p.z += p.vz * acc; } if (b && b.carried && S.carrier) { b.x += S.carrier.vx * acc; b.z += S.carrier.vz * acc; }
  try { return f.apply(self, args); } finally { for (const [p, x, z] of L) { p.x = x; p.z = z; } if (b) { b.x = bx; b.z = bz; } } }

/* ---------- the field ---------- */
/* every man starts as he was when the page opened: what a play leaves behind on him (a stride, a bite, a hit he remembers) must not reach the next one */
const FIELDS = Object.keys(new Player()).filter(n => !/^(team|role|m|mesh|h|num|label|crouch|active)$/.test(n)), flat = v => v == null || typeof v !== 'object' && typeof v !== 'function', KEEP = {}, first = new Map(ALL.map(p => [p, FIELDS.map(n => flat(p[n]) ? p[n] : KEEP)])); /* KEEP: a drawing he owns, never touched */
function clean() { ALL.forEach((p, i) => { const b = first.get(p); FIELDS.forEach((n, j) => { const v = p[n]; if (n === 'hist') p[n] = []; else if (b[j] !== KEEP && !(v && (v.isObject3D || v.isMaterial || v.isTexture))) p[n] = b[j]; }); p.phase = 1 + (i * 1.7) % 6; }); S.lastHit = null; S.lunges = []; S.jolts = []; S.touches = []; }
const DEG = Math.PI / 180, head = a => -a * DEG, theMan = () => U.who === 'QB' ? qbP : receivers.find(r => r.role === U.who);
function cast() { const n = {}, L = []; U.d.forEach(m => { const r = KIND[m.k][1][n[m.k] = (n[m.k] || 0)]; n[m.k]++; const p = defenders.find(q => q.role === r); if (p) L.push([p, m]); }); return L; }
function put(p, m, go) { const v = PACE[m.v] ? PACE[m.v][2] : 0, a = head(m.a); p.x = -m.x; p.z = m.z; p.heading = a; p.vx = go ? Math.sin(a) * v : 0; p.vz = go ? Math.cos(a) * v : 0; p.hist = []; p.active = true; p.mesh.visible = true; p.block = false; p.rushing = false; p.crouch = 1; p.stunUntil = -1; }
function lineUp(go) {
  const c = theMan(), D = cast(), keep = new Set([c, qbP, ...D.map(q => q[0])]); ALL.forEach(p => { if (!keep.has(p)) { p.active = false; p.mesh.visible = false; } });
  put(c, U.r, go); D.forEach(([p, m]) => put(p, m, go)); D.forEach(([p, m]) => { p.maxSpeed = Math.max(p.maxSpeed, PACE[m.v][2] || 0); });
  if (c !== qbP) { qbP.x = -U.r.x; qbP.z = U.r.z - 14; qbP.vx = qbP.vz = 0; qbP.active = false; qbP.mesh.visible = false; }
  S.recA = c === qbP ? [] : [c]; S.defA = D.map(q => q[0]); S.olA = []; S.rushers = []; S.blockers = []; S.mikeD = null; S.stunt = S.stunt2 = null; S.rushTime = Infinity; S.threat = 0; }
function dry() { if (WX.kind === 'clear') return; was.wx = [WX.field, WX.roll]; if (MAPS[WX.field].wx) WX.field = 'stadium'; WX.roll = 'clear'; applyEnvironment(false); } /* snow and rain change how hard they can cut: always a dry field here, and your weather comes back after */
function go(sd) {
  if (sd) U.sd = sd; save(); shut(); if (cardOn()) card.classList.remove('on');
  if (S.state === 'replay') closeReplay(); if (!on) { was = { lock: S.lockRep, hist: new Set(history), wx: null, dn: drive.drive }; on = true; dry(); }
  if (PB.open) closePlaybook(true); try { if (TW.on) twEnd(); } catch (e) {} drive.drive = U.sd; /* the game rolls every man's speed for the day from the drive's number */ end = null; acc = 0; k = 0; S.mode = 'practice'; S.drill = null; S.game = null; S.tm = null; S.iq = false; S.lockRep = true; S.prac = { los: Math.min(98, Math.round(U.r.z)), down: 1, dist: 10, spot: 'custom' };
  S.playIdx = PLAYS.findIndex(p => !p.run && !p.trick && !p.custom && p.read && p.read.length); S.covId = 'c1'; S.covVar = null; S.covWhy = ''; S.flip = false; HE.pending = false; HE.routes = {}; HE.align = {}; S.alignOv = {}; HE.base = null; HE.motion = null; S.moRole = null; S.jit = {}; S.dsgPick = null; S.stack = false;
  clean(); dice(1, () => enterPresnapView(0.01)); clearTimeout(planLater.t); S.planDue = false; S.plan = null; clean0();
  S.state = 'snapping'; app.classList.remove('presnap', 'chase'); app.classList.add('live', 'sf'); document.documentElement.classList.add('sfOn'); app.classList.toggle('sfw', U.who !== 'QB'); app.classList.toggle('pov', U.who === 'QB'); routeGroup.visible = false; setLabelsVisible(false);
  S.yaw = U.who === 'QB' ? head(U.r.a) : 0; S.pitch = -0.04; S.camT = { from: camera.position.clone(), fromQ: camera.quaternion.clone(), to: eyePos(), toQ: eyeQuat(S.yaw, S.pitch), t: 0, dur: 0.55, done: start };
  if (U.who === 'QB' && settings.aim === 'look' && !S.lockFailed && !document.pointerLockElement) requestLock(); }
function clean0() { const sp = new Map(ALL.map(p => [p, p.maxSpeed])); clean(); ALL.forEach(p => { p.maxSpeed = sp.get(p); p.act = p.actP = p.actQ = null; }); lineUp(false); } /* (the line-up has rolled his speed: keep that, drop the rest) */
function start() {
  const watch = U.who !== 'QB', c = theMan(), y = S.yaw; dice(2, () => { beginLive(); if (watch && S.paused) { S.paused = false; q$('#pause').hidden = true; }
    clean0(); lineUp(true); S.yaw = y; S.los = U.r.z; S.marker = 100; fdLine.visible = false; losLine.position.z = S.los;
    if (!watch) { startQBRun(true); S.qbCtl = true; S.runCtl = true; }
    else { S.phase = 'yac'; S.carrier = c; S.releaseT = S.t - 2; S.crossed = true; S.ball = { x: c.x - 0.25, y: 1.15, z: c.z, vx: 0, vy: 0, vz: 0, type: 'normal', carried: true, dead: true, spin: 0, sx: 0, sz: 0 }; S.catchInfo = { done: true, quality: 2 }; S.catchPt = { x: c.x, z: c.z, t: S.t - 1.5 }; S.catchZ = c.z; S.catchT = S.yacT = S.t; setCarry(c, c.x + 0.3, c.z); handBall.visible = false; } });
  if (S.rec) { S.rec.frames.length = 0; S.rec.meta.los = S.los; S.rec.meta.act = ALL.map(p => p.active ? 1 : 0); recordFrame(); } S.recT = S.t; app.classList.toggle('pov', !watch); }

/* ---------- watching him run: three places to stand ---------- */
let cam = null;
const uc0 = updateCamera, uv0 = updateVisuals;
updateCamera = function (dt) {
  const r = between(uc0, this, arguments); if (!on || U.who === 'QB' || !/^(live|dead|snapping|result)$/.test(S.state) || S.state === 'dead' && S.td && S.td.c) { cam = null; return r; }
  const c = theMan(), L = S.state === 'live' ? acc : 0, x = c.x + c.vx * L, z = c.z + c.vz * L, v = U.view, sd = -U.r.x > 0 ? -1 : 1; if (S.state === 'snapping') return r;
  if (!cam || cam.v !== v) cam = { v, x, z }; else { const w = 1 - Math.exp(-dt * 5); cam.x += (x - cam.x) * w; cam.z += (z - cam.z) * w; }
  if (v === 'side') camera.position.set(cam.x + sd * 8.5, 2.1, cam.z + 1.5); else if (v === 'above') camera.position.set(cam.x, 17, cam.z + 1); else camera.position.set(cam.x, 3.7, cam.z - 7.5);
  if (v === 'above') camera.lookAt(cam.x, 0, cam.z + 3.5); else camera.lookAt(cam.x, 1, cam.z + (v === 'side' ? 2 : 5)); app.classList.remove('pov'); handBall.visible = false; return r; };
updateVisuals = function () { const r = between(uv0, this, arguments); if (on) losLine.visible = fdLine.visible = false; if (on && S.state !== 'replay') { if (U.who !== 'QB') qbP.mesh.visible = false; ALL.forEach(p => { if (p.label) p.label.visible = false; if (p.posTag) p.posTag.visible = false; }); } return r; }; /* no tags over their heads: this is about the hit and the run */
for (const n of ['key', 'wasHeld', 'held', 'off', 'offT']) if (!Object.getOwnPropertyDescriptor(updateVisuals, n)) Object.defineProperty(updateVisuals, n, { get: () => uv0[n], set: x => { uv0[n] = x; }, configurable: true });

/* ---------- after the whistle ---------- */
const PHN = () => document.documentElement.classList.contains('ph');
const ep0 = endPlay, sr0 = showResult, pz0 = showPause;
endPlay = function (kind, data) { const r = ep0.apply(this, arguments); if (on && !PRE.stepping && S.result && !end) end = { kind, t: S.t, z: S.result.endZ, why: S.tkWhy || (data && data.why) || '', by: data && data.d ? posName(data.d) : '' }; return r; };
showResult = function () { if (!on) return sr0.apply(this, arguments); clearWasted(); if (document.pointerLockElement) document.exitPointerLock(); if (S.result) S.result.hl = null; S.state = 'result'; S.resultAt = performance.now(); app.classList.remove('live'); q$('#result').hidden = true; tell(); };
showPause = function () { const r = pz0.apply(this, arguments), row = on && q$('#pauseCard .row'); /* a phone has its own pause screen and leaves this card empty: an error here stopped start() halfway, and the run never began */ if (row) { row.innerHTML = '<button class="btn primary" id="sfR" type="button">Resume</button><button class="btn" id="sfA" type="button">Start over</button><button class="btn" id="sfC" type="button">Change set-up</button><button class="btn" id="sfB" type="button">Back to Training</button>'; q$('#sfR').onclick = resume; q$('#sfA').onclick = () => go(); q$('#sfC').onclick = open; q$('#sfB').onclick = leave; } return r; };
function says() { if (!end) return ['Whistle', '']; const y = Math.round(end.z - U.r.z), n = y === 0 ? 'No gain' : (y > 0 ? '+' : '') + y + (Math.abs(y) === 1 ? ' yard' : ' yards');
  return [end.kind === 'td' ? 'Touchdown' : end.kind === 'fumble' ? 'Fumble' : n, [end.kind === 'td' || end.kind === 'fumble' ? n : '', end.why && !/^Broke the plane$/.test(end.why) ? end.why : '', end.by && end.why.indexOf(end.by) < 0 ? 'by the ' + end.by : '', end.t.toFixed(1) + ' seconds'].filter(Boolean).join(' · ')]; }
const cardOn = () => card && card.classList.contains('on');
function tell() { if (!card) { card = document.createElement('div'); card.id = 'sfCard'; card.className = 'glass'; (PHN() ? document.body : app).appendChild(card); /* (the phone keeps the computer's cards out of the page: there it stands beside the phone's own buttons) */ card.onclick = e => { const b = e.target.closest('button'); if (b) act(b.dataset.a); }; }
  if (S.lastEntry && !was.hist.has(S.lastEntry)) { S.lastEntry.play = 'Set-up field'; S.lastEntry.cov = U.d.length + (U.d.length === 1 ? ' defender' : ' defenders'); }
  const [h, t] = says(); card.innerHTML = '<div class="h"><b>' + esc(h) + '</b><span>' + esc(t) + '</span></div><div class="row"><button class="btn primary" type="button" data-a="again">Again <kbd>Space</kbd></button><button class="btn" type="button" data-a="new" title="The same places, but every man rolls his speed and his choices again">New dice <kbd>N</kbd></button><button class="btn" type="button" data-a="change">Change set-up <kbd>E</kbd></button><button class="btn" type="button" data-a="replay">Watch replay <kbd>H</kbd></button><button class="btn" type="button" data-a="back">Back to Training <kbd>Esc</kbd></button></div>'; card.classList.add('on'); }
function act(a) { if (a === 'again') go(); else if (a === 'new') go(U.sd + 1); else if (a === 'change') open(); else if (a === 'replay') { if (S.lastEntry && S.lastEntry.rec) { card.classList.remove('on'); openReplay(S.lastEntry); } } else if (a === 'back') leave(); }
function leave() { stop(); shut(); openMenu('training'); let n = 0; const walk = () => { try { if (TW.on && HLW.on && TW.ph === 'idle') { hlwPick(HLW_P.findIndex(q => q.k === 'training')); return; } } catch (e) { return; } if (n++ < 20 && PB.open) setTimeout(walk, 100); }; setTimeout(walk, 100); } /* back through the gym door */
function stop() { if (!on) return; if (S.state === 'replay') closeReplay(); on = false; S.lockRep = !!(was && was.lock); app.classList.remove('sf', 'sfw'); document.documentElement.classList.remove('sfOn'); if (cardOn()) card.classList.remove('on'); q$('#pause').hidden = true; S.paused = false; S.recapPend = null;
  if (was) drive.drive = was.dn; if (was) for (let i = history.length - 1; i >= 0; i--) if (!was.hist.has(history[i])) history.splice(i, 1); if (was && was.wx) { [WX.field, WX.roll] = was.wx; applyEnvironment(false); } was = null; if (document.pointerLockElement) document.exitPointerLock(); clean(); enterPresnapView(0.01); }
const dt0 = downText; downText = function () { return on ? 'Set-up' : dt0.apply(this, arguments); }; /* the scoreboard has no down to show here */
/* any other way into another mode closes the set-up first */
const op0 = openPlaybook; openPlaybook = function () { if (on) stop(); return op0.apply(this, arguments); };
const cs0 = callSelected; callSelected = function () { if (want) { want = false; go(); return; } return cs0.apply(this, arguments); };

/* ---------- the drawing you set it up on ---------- */
const CSS = '#sfEd{position:fixed;inset:0;z-index:2147480000;display:none;grid-template-columns:minmax(0,1fr) 360px;background:rgb(var(--b0));color:var(--ink);font:500 16px/1.35 var(--body)}#sfEd.on{display:grid}'
 + '#sfEd .f{position:relative;min-width:0;min-height:0}#sfEd canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;outline:none}#sfEd .p{display:flex;flex-direction:column;gap:12px;padding:14px 20px;overflow:auto;border-left:1px solid var(--edge);background:rgb(var(--b1))}'
 + '#sfEd h2{margin:0;font:italic 800 38px/1 var(--display);text-transform:uppercase}#sfEd h3{margin:0 0 7px;font:italic 800 20px/1 var(--display);text-transform:uppercase;color:var(--gold)}#sfEd .g{display:grid;grid-template-columns:1fr 1fr;gap:6px}#sfEd .g.c3{grid-template-columns:repeat(3,1fr)}'
 + '#sfEd .g button{border:1px solid var(--edge);background:rgba(255,255,255,.05);color:var(--ink);font:700 15px/1.1 var(--body);padding:9px 6px;cursor:pointer;border-radius:0}#sfEd .g button:hover{border-color:var(--gold)}#sfEd .g button.on{background:var(--gold);border-color:var(--gold);color:var(--gold-ink)}#sfEd .g button:disabled{opacity:.35;cursor:default;border-color:var(--edge)}#sfEd .g button i{font-style:normal;opacity:.7;margin-left:6px}'
 + '#sfEd button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}#hlRoom.training .hg-bar.sf5{gap:1vw}#hlRoom.training .sf5 .hg-pl{padding-left:24px;padding-right:14px}#hlRoom.training .sf5 .hg-pl b{font-size:clamp(17px,1.95vw,36px)}#hlRoom.training .sf5 .hg-pl span{font-size:clamp(13px,1.08vw,18px)}#sfEd .go{position:sticky;bottom:-14px;z-index:1;margin:auto -20px -14px;padding:8px 20px 14px;background:rgb(var(--b1));display:grid;grid-template-columns:3fr 2fr;gap:8px}#sfEd .go .btn{justify-content:center}#sfEd .go .btn.primary{font:italic 800 30px/1 var(--display);padding:12px;text-transform:uppercase}#sfEd .none{margin:0;color:var(--muted)}'
 + '#sfEd .tip{position:absolute;left:16px;bottom:14px;padding:7px 12px;background:rgba(8,11,18,.86);font-weight:600;pointer-events:none}'
 + '#sfCard{position:absolute;left:50%;bottom:34px;transform:translateX(-50%);display:none;z-index:40;padding:16px 20px;width:max-content;max-width:94vw;box-sizing:border-box}#sfCard.on{display:block}#sfCard .h{display:flex;align-items:baseline;gap:16px;flex-wrap:wrap;margin-bottom:13px}#sfCard .h b{font:italic 800 46px/1 var(--display);text-transform:uppercase;color:var(--gold)}#sfCard .h span{font:600 18px/1.3 var(--body);color:var(--ink)}#sfCard .row{display:flex;gap:8px;flex-wrap:wrap}#sfCard .btn{font-size:16px}#app.replay #sfCard{display:none}'
 + '#app.sf :is(#scorebug,#goalbar,#playCard,#defCard,#trainPanel,#qbcard,#qbnotes,#throwToggle,#lineCtl,#actions,#bSnap,#hint,#wrist,#wind,#moveMode,#streak,#readCue,#losChip,#holdSw){display:none!important}#app.sfw :is(#runToggle,#crosshair,#helmet,#mask,#pressCv,#pressure){display:none!important}'
 + '@media(max-width:860px) and (orientation:landscape){#sfEd{grid-template-columns:minmax(0,1fr) min(360px,46vw)}#sfEd .p{padding:14px 14px}#sfEd .go{margin:auto -14px -14px;padding:8px 14px 12px}#sfEd .go .btn.primary{font-size:24px}#sfEd .tip{font-size:13px;left:8px;bottom:8px;padding:5px 9px}}@media(max-width:860px) and (orientation:portrait){#sfEd{grid-template-columns:1fr;grid-template-rows:48vh 1fr}#sfEd .p{border-left:0;border-top:1px solid var(--edge)}}'
 + '.ph #sfEd kbd,.ph #sfCard kbd{display:none}html.ph.sfOn :is(#ppRes,#ppAgain,#pmRes,#ppRound){display:none!important}.ph #sfCard{position:fixed;z-index:2147470000;bottom:max(14px,env(safe-area-inset-bottom));padding:12px 16px}.ph #sfCard .h{margin-bottom:10px}.ph #sfCard .h b{font-size:36px}.ph #sfCard .btn{min-height:46px}';
{ const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
let cv, cx, V = null, drag = null;
const push = () => { undo.push(copy(U)); if (undo.length > 60) undo.shift(); }, left = kd => KIND[kd][1].length - U.d.filter(m => m.k === kd).length, get = i => i === -1 ? U.r : U.d[i];
const ang = a => ((Math.round(a) % 360) + 360) % 360, lim = (v, a, b) => Math.max(a, Math.min(b, v)), z0 = () => U.at - 1;
function build() {
  ed = document.createElement('div'); ed.id = 'sfEd'; ed.setAttribute('role', 'dialog'); ed.setAttribute('aria-label', 'Set-up Field'); ed.innerHTML = '<div class="f"><canvas tabindex="0" aria-label="The field from above"></canvas><div class="tip"></div></div><div class="p"></div>'; document.body.appendChild(ed); cv = ed.querySelector('canvas'); cx = cv.getContext('2d');
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); addEventListener('resize', () => { if (shown()) draw(); });
  ed.querySelector('.p').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) press(b.dataset); }; }
const shown = () => !!ed && ed.classList.contains('on');
function open() { if (!ed) build(); if (document.pointerLockElement) document.exitPointerLock(); if (S.state === 'live') { S.paused = true; q$('#pause').hidden = true; } ed.classList.add('on'); undo = []; sel = -2; panel(); draw(); cv.focus({ preventScroll: true }); }
function shut() { if (shown()) ed.classList.remove('on'); }
const seg = (a, L, cur, c3) => '<div class="g' + (c3 ? ' c3' : '') + '">' + L.map(q => '<button type="button" data-' + a + '="' + q[0] + '" class="' + (String(cur) === String(q[0]) ? 'on' : '') + '" aria-pressed="' + (String(cur) === String(q[0])) + '">' + q[1] + '</button>').join('') + '</div>';
function panel() { const m = get(sel), keep = document.activeElement && ed.contains(document.activeElement) ? JSON.stringify(document.activeElement.dataset) : '';
  ed.querySelector('.p').innerHTML = '<h2>Set-up Field</h2><div><h3>Who has the ball</h3>' + seg('who', WHO, U.who) + '</div>'
    + (U.who !== 'QB' ? '<div><h3>Watch from</h3>' + seg('view', VIEW, U.view, 1) + '</div>' : '')
    + '<div><h3>Add a defender</h3><div class="g">' + Object.keys(KIND).map(q => '<button type="button" data-add="' + q + '"' + (left(q) ? '' : ' disabled') + '>' + KIND[q][0] + '<i>' + left(q) + ' left</i></button>').join('') + '</div></div>'
    + (m ? '<div><h3>' + (sel === -1 ? 'The runner' : KIND[m.k][0]) + ' starts</h3>' + seg('pace', PACE, m.v, 1) + (sel >= 0 ? '<div class="g" style="margin-top:6px;grid-template-columns:1fr"><button type="button" data-del="1">Remove him' + (PHN() ? '' : '<i>Delete</i>') + '</button></div>' : '') + '</div>' : '<p class="none">' + (PHN() ? 'Tap' : 'Click') + ' a man to choose how he starts, or to take him off.</p>')
    + '<div><h3>Start from</h3><div class="g c3">' + QUICK.map((q, i) => '<button type="button" data-quick="' + i + '">' + q[0] + '</button>').join('') + '<button type="button" data-undo="1"' + (undo.length ? '' : ' disabled') + '>Undo</button></div></div><div><h3>Where</h3>' + seg('at', SPOT, U.at) + '</div>'
    + '<div class="go"><button class="btn primary" type="button" data-go="1">Go <kbd>Space</kbd></button><button class="btn" type="button" data-back="1">Back <kbd>Esc</kbd></button></div>';
  if (keep) { const b = [...ed.querySelectorAll('.p button')].find(q => JSON.stringify(q.dataset) === keep); if (b) b.focus({ preventScroll: true }); } ed.querySelector('.tip').textContent = 'Drag a man to move him. Drag his arrow to turn him.'; }
function add(kd) { if (!left(kd)) return; push(); const r = U.r; let x = lim(r.x, -20, 20), z = lim(r.z + 10, U.at + 1, U.at + LONG - 4), n = 0; while (n++ < 40 && U.d.some(m => Math.hypot(m.x - x, m.z - z) < 1.6)) { x += n % 2 ? n * 1.8 : -n * 1.8; if (Math.abs(x) > 25) { x = r.x; z += 2.5; } }
  U.d.push(man(x, z, ang(Math.atan2(r.x - x, r.z - z) / DEG), 0, kd)); sel = U.d.length - 1; }
function press(D) { if (D.who) { push(); U.who = D.who; } else if (D.view) U.view = D.view; else if (D.add) add(D.add); else if (D.pace) { const m = get(sel); if (m) { push(); m.v = +D.pace; } } else if (D.del) del(); else if (D.undo) back1(); else if (D.go) { leaveRoom(); return; } else if (D.back) { bye(); return; }
  else if (D.quick) { push(); Object.assign(U, QUICK[+D.quick][1](U.at + 5)); sel = -2; } else if (D.at) { push(); const dz = +D.at - U.at; U.at = +D.at; [U.r, ...U.d].forEach(m => { m.z += dz; }); }
  save(); panel(); draw(); }
function del() { if (sel < 0) return; push(); U.d.splice(sel, 1); sel = -2; } function back1() { const u = undo.pop(); if (u) { U = u; sel = -2; } }
const bye = () => { shut(); if (on) leave(); };
function leaveRoom() { if (on || !document.getElementById('hlRoom') || !document.documentElement.classList.contains('hlrGym')) { go(); return; } shut(); save(); want = true; document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })); if (want) setTimeout(() => { if (want) { want = false; go(); } }, 2500); } /* the gym closes its own door first, then calls callSelected */
/* yards to the picture and back: downfield is up */
const X = x => V.ox + (x + WIDE) * V.s, Y = z => V.oy - (z - z0()) * V.s, inX = px => (px - V.ox) / V.s - WIDE, inZ = py => (V.oy - py) / V.s + z0();
function draw() { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), W = r.width, H = r.height; if (!W || !H) return; if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); } cx.setTransform(d, 0, 0, d, 0, 0);
  const s = Math.min(W / (2 * WIDE + 3), H / LONG); V = { s, ox: (W - 2 * WIDE * s) / 2, oy: H - (H - LONG * s) / 2 }; const top = inZ(0), bot = inZ(H); cx.fillStyle = '#17331f'; cx.fillRect(0, 0, W, H);
  for (let z = Math.floor(bot / 5) * 5; z < top; z += 5) { cx.fillStyle = (z / 5) % 2 ? '#2b5c37' : '#30653d'; const y1 = Y(z + 5), y0 = Y(z); cx.fillRect(X(-WIDE), y1, 2 * WIDE * s, y0 - y1 + 1); }
  cx.fillStyle = 'rgba(20,38,84,.86)'; if (top > 100) cx.fillRect(X(-WIDE), Y(110), 2 * WIDE * s, 10 * s); cx.strokeStyle = 'rgba(255,255,255,.72)'; cx.fillStyle = 'rgba(255,255,255,.66)'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  for (let z = Math.max(0, Math.ceil(bot / 5) * 5); z <= Math.min(110, top); z += 5) { cx.lineWidth = z === 100 ? 4 : 1.6; if (z > 100 && z < 110) continue; cx.beginPath(); cx.moveTo(X(-WIDE), Y(z)); cx.lineTo(X(WIDE), Y(z)); cx.stroke(); if (z % 10 === 0 && z > 0 && z < 100) { cx.font = '800 ' + Math.round(s * 1.9) + 'px ' + getComputedStyle(app).getPropertyValue('--display'); const n = z > 50 ? 100 - z : z; for (const q of [-1, 1]) { cx.save(); cx.translate(X(q * (WIDE - 9)), Y(z)); cx.rotate(q * -Math.PI / 2); cx.fillText(String(n).split('').join(' '), 0, 0); cx.restore(); } } }
  cx.lineWidth = 1.2; for (let z = Math.max(1, Math.ceil(bot)); z < Math.min(100, top); z++) if (z % 5) for (const q of [-WIDE + 0.4, -3.1, 2.4, WIDE - 1.1]) { cx.beginPath(); cx.moveTo(X(q), Y(z)); cx.lineTo(X(q + 0.7), Y(z)); cx.stroke(); }
  cx.lineWidth = 4; cx.strokeStyle = '#fff'; for (const q of [-WIDE, WIDE]) { cx.beginPath(); cx.moveTo(X(q), 0); cx.lineTo(X(q), H); cx.stroke(); }
  U.d.forEach((m, i) => body(m, '#c8372f', KIND[m.k][0][0] === 'L' ? m.k : m.k === 'CB' ? 'C' : 'S', i === sel)); body(U.r, '#2f6fd6', '', sel === -1); }
const tipOf = m => { const a = m.a * DEG, L = Math.max(3, 48 / V.s); return [X(m.x) + Math.sin(a) * L * V.s, Y(m.z) - Math.cos(a) * L * V.s]; };
function body(m, col, t, hot) { const x = X(m.x), y = Y(m.z), s = Math.max(V.s * 1.35, 17), a = m.a * DEG, [tx, ty] = tipOf(m), pace = [0, 1, 2][m.v] || 0;
  if (hot) { cx.beginPath(); cx.arc(x, y, 1.25 * s, 0, 7); cx.fillStyle = 'rgba(255,200,61,.28)'; cx.fill(); cx.lineWidth = 2.5; cx.strokeStyle = '#ffc83d'; cx.stroke(); }
  cx.save(); cx.translate(x, y); cx.rotate(a); cx.strokeStyle = cx.fillStyle = hot ? '#ffc83d' : 'rgba(255,255,255,.9)'; cx.lineWidth = 3; const L = Math.hypot(tx - x, ty - y); cx.beginPath(); cx.moveTo(0, -0.7 * s); cx.lineTo(0, -L + 8); cx.stroke(); cx.beginPath(); cx.moveTo(0, -L); cx.lineTo(-6, -L + 11); cx.lineTo(6, -L + 11); cx.fill();
  for (let i = 0; i < pace; i++) { cx.lineWidth = 2.4; cx.beginPath(); cx.moveTo(-0.45 * s, (0.85 + i * 0.34) * s); cx.lineTo(0.45 * s, (0.85 + i * 0.34) * s); cx.stroke(); } /* one line behind him = jogging, two = running */
  cx.fillStyle = col; cx.strokeStyle = 'rgba(0,0,0,.45)'; cx.lineWidth = 1.5; cx.beginPath(); cx.ellipse(0, 0, 0.82 * s, 0.42 * s, 0, 0, 7); cx.fill(); cx.stroke(); cx.fillStyle = '#f2f3f6'; cx.beginPath(); cx.arc(0, -0.08 * s, 0.36 * s, 0, 7); cx.fill(); cx.stroke();
  if (!t) { cx.fillStyle = '#8a4b22'; cx.beginPath(); cx.ellipse(0.62 * s, -0.32 * s, 0.17 * s, 0.29 * s, 0.35, 0, 7); cx.fill(); cx.stroke(); } cx.restore(); if (t) { cx.fillStyle = '#23262e'; cx.font = '800 ' + Math.round(s * (t.length > 1 ? 0.42 : 0.56)) + 'px ' + getComputedStyle(app).getPropertyValue('--body'); cx.fillText(t, x + Math.sin(a) * 0.08 * s, y - Math.cos(a) * 0.08 * s + 1); } }
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function hit(px, py) { const all = [-1, ...U.d.map((_, i) => i)]; let best = null; for (const i of all) { const m = get(i), [tx, ty] = tipOf(m), dt = Math.hypot(px - tx, py - ty), db = Math.hypot(px - X(m.x), py - Y(m.z)); if (db < Math.max(20, V.s * 1.3) && (!best || db < best.d)) best = { i, d: db, turn: false }; if (dt < 15 && (!best || dt < best.d)) best = { i, d: dt, turn: true }; } return best; }
function down(e) { if (e.button) return; const [px, py] = at(e), h = hit(px, py); cv.focus({ preventScroll: true }); if (!h) { sel = -2; panel(); draw(); return; } sel = h.i; drag = Object.assign(h, { px, py, u: copy(U), moved: false }); try { cv.setPointerCapture(e.pointerId); } catch (e2) {} panel(); draw(); }
function move(e) { const [px, py] = at(e); if (!drag) { const h = hit(px, py); cv.style.cursor = !h ? 'default' : h.turn ? 'crosshair' : 'grab'; return; } if (!drag.moved && Math.hypot(px - drag.px, py - drag.py) < 4) return; if (!drag.moved) { drag.moved = true; undo.push(drag.u); } const m = get(drag.i);
  if (drag.turn) m.a = ang(Math.atan2(px - X(m.x), Y(m.z) - py) / DEG); else { m.x = Math.round(lim(inX(px), -WIDE + 1, WIDE - 1) * 4) / 4; m.z = Math.round(lim(inZ(py), Math.max(1, U.at), Math.min(sel === -1 ? 98 : 108, U.at + LONG - 3)) * 4) / 4; } draw(); }
function up() { if (!drag) return; const d = drag; drag = null; if (d.moved) save(); panel(); draw(); }

/* ---------- keys ---------- */
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || want) return; const kk = e.key.toLowerCase(), eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if (shown()) { if (kk === 'escape') { eat(); bye(); } else if (kk === ' ') { eat(); if (!e.repeat) press({ go: 1 }); } else if (kk === 'delete' || kk === 'backspace') { eat(); del(); save(); panel(); draw(); } else if (kk === 'z') { eat(); back1(); save(); panel(); draw(); }
    else if (/^arrow/.test(kk) && sel > -2) { eat(); const m = get(sel); if (!e.repeat) push(); if (e.shiftKey) m.a = ang(m.a + (kk === 'arrowright' || kk === 'arrowdown' ? 15 : -15)); else { m.x = lim(m.x + (kk === 'arrowright' ? 0.5 : kk === 'arrowleft' ? -0.5 : 0), -WIDE + 1, WIDE - 1); m.z = lim(m.z + (kk === 'arrowup' ? 0.5 : kk === 'arrowdown' ? -0.5 : 0), Math.max(1, U.at), Math.min(sel === -1 ? 98 : 108, U.at + LONG - 3)); } save(); draw(); }
    else if (kk !== 'tab' && kk !== 'enter') e.stopImmediatePropagation(); return; }
  if (!on || S.state === 'replay') return;
  if (S.state === 'result') { const a = { ' ': 'again', r: 'again', n: 'new', e: 'change', h: 'replay', escape: 'back' }[kk]; if (kk === 'tab' || kk === 'enter') return; eat(); if (a && !e.repeat && performance.now() - S.resultAt > 250) act(a); return; }
  if (S.state === 'dead' && kk === ' ') { eat(); if (!e.repeat) S.deadT = Math.min(S.deadT, 0.01); return; }
  if (kk === 'r' && S.state === 'live') { eat(); if (!e.repeat) go(); return; }
  if (!/^(w|a|s|d|q|e|f|v| |1|2|shift|escape|tab|enter|arrow.*)$/.test(kk)) eat(); }, true);

/* ---------- a controller on the drawing: left stick moves the chosen man, right stick turns him, the shoulder buttons go from man to man ---------- */
let pm = false;
function pad(L, R, dt) { if (!L && !R) { if (pm) { pm = false; const m = get(sel); if (m) { m.x = Math.round(m.x * 4) / 4; m.z = Math.round(m.z * 4) / 4; m.a = ang(m.a); } save(); draw(); } return; } if (sel < -1) { sel = -1; panel(); } const m = get(sel); if (!pm) { pm = true; push(); }
  if (L) { m.x = lim(m.x + L.x * L.k * 13 * dt, -WIDE + 1, WIDE - 1); m.z = lim(m.z - L.y * L.k * 13 * dt, Math.max(1, U.at), Math.min(sel === -1 ? 98 : 108, U.at + LONG - 3)); } if (R && R.k > 0.4) m.a = ((Math.atan2(R.x, -R.y) / DEG) + 360) % 360; draw(); }
function padKey(i, again) { if (i === 4 || i === 5) { const n = U.d.length + 1; sel = (sel < -1 ? (i === 5 ? 0 : n - 1) : (sel + 1 + (i === 5 ? 1 : n - 1)) % n) - 1; panel(); draw(); return true; } if (i === 2 && !again) { del(); save(); panel(); draw(); return true; } if (i === 9 || i === 7) { if (!again) press({ go: 1 }); return true; } if (i === 1) { bye(); return true; } return false; }

/* ---------- the way in ---------- */
setInterval(() => { /* the gym's own row of buttons gets one more; the gym is drawn new each time you walk in */
  if (cardOn() && (S.state !== 'result' || shown())) card.classList.remove('on'); else if (on && S.state === 'result' && !shown() && !cardOn() && end) { q$('#result').hidden = true; tell(); }
  const bar = q$('#hlRoom.training .hg-bar'), tabs = q$('#hlRoom.training .hg-tabs'); if (bar && !bar.querySelector('.sfIn')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'hg-pl sfIn'; b.innerHTML = '<b>Set-up Field</b><span>Place the men, press go</span>'; b.onclick = open; bar.style.gridTemplateColumns = 'repeat(5,1fr)'; bar.classList.add('sf5'); bar.appendChild(b); }
  if (tabs && !tabs.querySelector('.sfIn')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'sfIn'; b.innerHTML = '<span>Set-up Field</span>'; b.onclick = open; tabs.appendChild(b); } }, 200);
if (/^#setup\b/.test(location.hash)) { const n = setInterval(() => { if (typeof NPX !== 'undefined' && NPX.live) { clearInterval(n); open(); } }, 250); }
window.SETUPF = { pad, padKey, open, go, stop, set: u => { const n = fix(Object.assign(copy(U), copy(u))); if (n) { U = n; save(); if (shown()) { panel(); draw(); } } return !!n; }, act, quick: QUICK.map(q => q[0]), quickSet: (i, at) => { U.at = at || U.at; Object.assign(U, QUICK[i][1](U.at + 5)); return copy(U); }, get on() { return on; }, get shown() { return shown(); }, get end() { return end; }, get setup() { return copy(U); }, get steps() { return k; } };
})();
