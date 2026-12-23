/* Friend challenge: send a finished drive as a link. Whoever opens it plays the same drive (same start, field, weather, difficulty and team)
   against the same defense, then sees who did better. Everything is in the part of the address after the #, which browsers never send to a server.
   The link holds the drive and its result, no name. Works on a phone and on a computer. */
(() => {
const VER = 1, $id = i => document.getElementById(i), root = document.documentElement, W = window, H = W.history, lim = (v, a, b) => Math.min(b, Math.max(a, v));
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const phone = () => root.classList.contains('ph');

/* ---------- the same dice for both: every drive has a number, and each snap's setup rolls from it ---------- */
const dice = (seed, n, k) => { let a = (seed ^ Math.imul(n + 1, 0x9E3779B1) ^ Math.imul(k + 1, 0x85EBCA6B)) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const plain = () => S.mode === 'drive' && !S.game && !S.tm && !S.planning && !LOCK && !mklOn();
const played = () => drive.cur ? drive.cur.plays : 0;
const KEEP = ['diff', 'gameSpeed', 'timing', 'qb', 'wrRoom', 'wrLine', 'coverage', 'dsgRotate', 'wind', 'gusts']; /* the settings that change how hard a drive is */
const now = () => JSON.stringify(KEEP.map(k => settings[k]));
let R = null, CH = null, LAST = null; /* the drive being played, the challenge being played, the last finished drive */
const inCh = () => !!CH && !CH.done && (CH.starting || CH.d === drive.drive);
function rec() { if (!R || R.d !== drive.drive) R = { d: drive.drive, seed: inCh() ? CH.D.seed : Math.floor(Math.random() * 4294967296), calls: [], pass: [], set: now(), bad: '' }; return R; }
let turn = { at: '', i: 0, jit: null }; /* a second call on the same snap (the C key, another coverage in Settings) is a new roll; the link keeps the last one */
const chance = Math.random; let cur = null; /* the dice in use now. The game's own dry runs bring their own chance: those are left alone */
const rolled = (k, f) => function () { const inside = !!cur; if (!plain() || S.lockRep || !inside && Math.random !== chance) return f.apply(this, arguments); const o = cur; cur = dice(rec().seed, played(), k === 2 ? 2 + 16 * turn.i : k); if (!inside) Math.random = () => cur(); try { return f.apply(this, arguments); } finally { cur = o; if (!inside) Math.random = chance; } };
setupSnap = rolled(1, setupSnap); setupCore = rolled(9, setupCore); shellPick = rolled(7, shellPick); stuntPick = rolled(8, stuntPick); /* each has its own dice, so setting a play up twice, or calling another one, never shifts the rest */
karlStep = rolled(4, karlStep); mevStep = rolled(5, mevStep); rollGust = rolled(6, rollGust);
{ const f = rolled(2, newDefenseCall); newDefenseCall = function () { if (inCh()) force(); { const at = drive.drive + '/' + played(); turn = turn.at === at && !inCh() ? { at, i: turn.i + 1, jit: turn.jit } : { at, i: 0, jit: null }; } f.apply(this, arguments); if (plain() && !S.lockRep) { if (turn.i && turn.jit) S.jit = JSON.parse(turn.jit); else turn.jit = JSON.stringify(S.jit); } /* where each man lines up stays the first roll, so the other player gets the same spots */ if (!inCh() || !plain()) return; const c = CH.D.calls[played()]; if (!c || c[0] !== sit() || !has(COVERAGES, c[1])) return; /* the very call the other one saw on this snap, when the down is the same kind of down */
  S.covId = c[1]; S.covVar = c[2] && has(COVERAGES, c[2]) ? { cov: c[1], v: c[2] } : null; S.covWhy = SITUATIONS[c[0]].ctx + ' ' + COVERAGES[S.covVar ? c[2] : c[1]].when; }; }
const sit = () => situationKey(drive.down, drive.marker - drive.los, drive.los);
{ const f = rolled(3, beginLive); beginLive = function () { if (plain() && !S.lockRep) { const r = rec(), n = played(); if (!n) { r.spot = [drive.down, drive.los, drive.marker - drive.los]; r.sky = [WX.field, WX.kind, S.wind ? S.wind.mph : 0, S.wind ? Math.round(S.wind.ang * 100) : 0]; r.set = now(); } else if (r.set !== now()) r.bad = 'You changed the settings during this drive, so it can’t be sent.'; r.calls[n] = [sit(), S.covId, S.covVar && S.covVar.cov === S.covId ? S.covVar.v : 0]; } return f.apply(this, arguments); }; }
{ const f = rollWind; rollWind = function () { f.apply(this, arguments); if (inCh() && plain()) { const [, , mph, a] = CH.D.sky, ang = a / 100, p = mph * CONFIG.physics.windPerMph; S.wind = { mph, ang, ax: Math.sin(ang) * p, az: Math.cos(ang) * p }; } }; }
{ const f = applyEnvironment; applyEnvironment = function (fresh) { if (fresh && inCh() && plain()) { WX.field = has(MAPS, CH.D.sky[0]) ? CH.D.sky[0] : 'stadium'; WX.roll = CH.D.sky[1]; return f.call(this, false); } return f.apply(this, arguments); }; }
{ const f = trackDrive; trackDrive = function (res) { if (plain() && (res.kind === 'catch' || res.kind === 'td' && !S.qbRun)) rec().pass[played()] = res.yds || 0; return f.apply(this, arguments); }; }
{ const f = markRedo; markRedo = function () { if (plain() && R && R.d === drive.drive) R.bad = 'You ran a play again in this drive, so it can’t be sent.'; return f.apply(this, arguments); }; }
{ const f = driveReport; driveReport = function (end) { const c = drive.cur, o = f.apply(this, arguments); if (o && c && plain() && R && R.d === drive.drive && R.spot) { const yds = end === 'td' ? 100 - R.spot[1] : Math.round(c.yds);
  LAST = { r: R, res: [end, c.plays, yds], line: !c.att ? 'All on the ground.' : c.comp + ' for ' + c.att + ', ' + R.pass.slice(0, c.plays).reduce((a, b) => a + (b || 0), 0) + ' yards through the air.', seen: false }; if (CH && CH.d === R.d) CH.done = LAST.res; } return o; }; }
{ const f = backADown; backADown = function () { if (inCh() && !LOCK) { toast('No redos in a challenge.'); return; } return f.apply(this, arguments); }; }

/* ---------- the link ---------- */
const b64 = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = s => atob(s.replace(/-/g, '+').replace(/_/g, '/'));
const sum = s => { let h = 5; for (const c of s) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return (h >>> 0).toString(36); };
const ENDS = { td: 'Touchdown', int: 'Picked off', fumble: 'Fumble', downs: 'Stopped', safety: 'Safety' };
const link = (D, res) => { const t = JSON.stringify([D.seed, D.spot, D.sky, D.set, D.calls, res]); return location.origin + location.pathname + '#drive=' + VER + '.' + sum(t) + '.' + b64(t); };
function read(h) { const m = /^#drive=(\d+)\.([0-9a-z]+)\.([\w-]{10,4000})$/.exec(h); if (!m) return /^#drive=/.test(h) ? 'broken' : null; if (+m[1] > VER) return 'new';
  try { const t = un64(m[3]); if (sum(t) !== m[2]) return 'broken'; const [seed, spot, sky, set, calls, res] = JSON.parse(t), num = (v, a, b) => { if (typeof v !== 'number' || !(v >= a && v <= b)) throw 0; return v; };
    num(seed, 0, 4294967295); num(spot[0], 1, 4); num(spot[1], 1, 99); num(spot[2], 1, 99); num(sky[2], 0, 60); num(sky[3], 0, 700); if (!has(ENDS, res[0])) throw 0; num(res[1], 1, 99); num(res[2], -99, 99);
    if (!['clear', 'rain', 'snow'].includes(sky[1]) || !Array.isArray(calls) || calls.length > 99 || !Array.isArray(set)) throw 0;
    const ok = { diff: v => Number.isInteger(v) && v >= 0 && v <= 4, gameSpeed: v => v >= .25 && v <= 2, timing: v => v >= 0 && v <= 2, qb: v => Number.isInteger(v) && !!QBS[v], wrRoom: v => typeof v === 'string' && /^\w{1,20}$/.test(v), wrLine: v => Array.isArray(v) && v.length === 3 && v.slice().sort().join() === '0,1,2', coverage: v => v === 'situational' || Object.prototype.hasOwnProperty.call(COVERAGES, v), dsgRotate: v => typeof v === 'boolean', wind: v => typeof v === 'boolean', gusts: v => typeof v === 'boolean' }, O = {}; KEEP.forEach((k, i) => { if (set[i] != null && ok[k](set[i])) O[k] = set[i]; });
    return { seed, spot, sky, set, O, calls: calls.filter(c => Array.isArray(c) && Object.prototype.hasOwnProperty.call(SITUATIONS, c[0])), res }; } catch (e) { return 'broken'; } }

/* ---------- playing one: the other drive's settings for as long as it lasts, never saved over yours ---------- */
{ const f = saveSettings; saveSettings = function () { if (!CH || !CH.mine) return f.apply(this, arguments); const O = {}; for (const k in CH.mine) { if (JSON.stringify(settings[k]) !== JSON.stringify(CH.D.O[k])) CH.mine[k] = settings[k]; O[k] = settings[k]; settings[k] = CH.mine[k]; } try { return f.apply(this, arguments); } finally { Object.assign(settings, O); } }; }
function force() { for (const k in CH.D.O) { const v = CH.D.O[k]; if (JSON.stringify(settings[k]) === JSON.stringify(v)) continue; CH.mine[k] = settings[k]; settings[k] = JSON.parse(JSON.stringify(v)); if (!CH.starting && !CH.told) { CH.told = true; toast('A challenge keeps the same settings for both. Yours come back after it.'); } } }
function drop() { if (!CH) return; const c = CH; CH = null; Object.assign(settings, c.mine); if (c.mem) { try { memRestore(c.mem); } catch (e) { console.error(e); } } }
function play(D) {
  drop(); const spot0 = spotValues, ps = PB.spot, bs = S.recapPend; CH = { D, mine: {}, starting: true, mem: memSnap() }; for (const k in D.O) CH.mine[k] = settings[k]; force();
  if (S.state === 'replay') closeReplay(); if (RC.open) closeRecap(); S.recapPend = null; if (TW.on) twEnd(); if (PB.first) fpDone();
  SMS = SM0(); SESSCALLS.length = 0; S.callLog = []; S.defLog = []; S.tendKey = null; S.stuntMemo = null; NLM.uses = []; /* they start knowing nothing about you */
  if (S.game) endGameMode(); S.tm = null; if (LOCK) lockExit(); S.mode = 'drive'; endMark('left'); drive.drive++; R = null; spotValues = () => ({ los: D.spot[1], down: D.spot[0], dist: D.spot[2], label: 'Challenge' }); PB.spot = 'custom'; CH.d = drive.drive; drive.plays = 0;
  try { startDrive(); } finally { spotValues = spot0; PB.spot = ps; } CH.d = drive.drive; CH.starting = false; R = null; rec();
}
setInterval(() => { if (!CH || CH.starting || UP) return; if (S.mode !== 'drive' || S.game || S.tm || TW.on || PB.open && PB.ctx === 'menu' || (CH.done ? S.state === 'presnap' : CH.d !== drive.drive)) drop(); }, 400);

/* ---------- the three screens ---------- */
const css = document.createElement('style'); css.textContent = `
#fc{position:fixed;inset:0;z-index:2147482000;color:#fff;font-family:var(--body);overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:manipulation;font-size:min(calc(100vw/956),calc(100vh/430),2.1px);--l:max(62em,env(safe-area-inset-left));--r:max(62em,env(safe-area-inset-right))}
#fc[hidden]{display:none}
html.fcOn #app>*:not(#stage),html.fcOn #stage>*:not(canvas),html.fcOn #pp,html.fcOn #lockBanner,html.fcOn body>.toast{opacity:0!important;visibility:hidden!important;pointer-events:none!important}
#fc .in{position:absolute;left:var(--l);top:50%;transform:translateY(-50%);display:flex;flex-direction:column;align-items:flex-start}
#fc h1,#fc h2,#fc .c{font-family:var(--display);font-style:italic;font-weight:800;text-transform:uppercase;margin:0;line-height:1}
#fc h1{font-size:92em;line-height:.88}#fc h2{font-size:34em}#fc .y{color:#ffc94a}
#fc p{font-size:21em;line-height:1.35;font-weight:500;color:#d5d9e3;margin:0}
#fc .c{border:0;color:#fff;background:#1d2230;clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px);cursor:pointer;display:grid;place-items:center;font-size:28em;height:2.36em;padding:0 1em;-webkit-tap-highlight-color:transparent}
#fc .c.g{background:#d9a941;color:#14110a;font-size:40em;height:2.1em}#fc .c:active{filter:brightness(.88)}#fc .c:focus-visible{outline:none;box-shadow:inset 0 0 0 3px #fff}@media(hover:hover){#fc .c:hover{filter:brightness(1.12)}}
#fc.end{background:linear-gradient(90deg,#07090f 0 56%,#07090f00 56%)}#fc.end .in{width:calc(56vw - var(--l) - 24em)}#fc.end .c{width:100%;margin-top:14em}#fc.end .c.g{margin-top:.7em}#fc.end .c:not(.g){margin-top:.5em}
#fc.end h1.lng{font-size:76em}#fc.end h2{margin-top:.2em}#fc.end p{margin-top:.5em}
#fc.beat{background:linear-gradient(90deg,#07090ff2 0 52%,#07090f55 80%)}#fc.beat.wait{background:#07090f}#fc.beat p{max-width:21.5em;margin-top:.7em}#fc.beat h2{margin-bottom:.35em}#fc .bt{display:flex;gap:14em;margin-top:26em;align-items:stretch}#fc.beat .c.g{width:9em}#fc.beat .c:not(.g){height:auto}
#fc.over{background:#07090f}#fc.over .in{right:var(--r);align-items:stretch}#fc.over h1,#fc.over h2.y{text-align:center}#fc.over h1{margin:.08em 0 .22em}
#fc .two{display:grid;grid-template-columns:1fr 1fr;gap:16em}#fc.over .c{width:100%}#fc.over .two .c:not(.g){height:3em}#fc.over .box{cursor:default;display:block;height:auto!important;padding:16em 24em;box-sizing:border-box;font-size:1em;filter:none!important;text-align:left}#fc.over .box{justify-items:start}#fc.over .box h2{text-align:left}#fc.over .box.g{font-size:1em}#fc .box div{display:flex;justify-content:flex-start;flex-wrap:wrap;gap:4em 20em;margin-top:14em}#fc .box span{font-size:28em}#fc.over .two+.two{margin-top:16em}
#fc .lnk{width:100%;box-sizing:border-box;margin-top:12em;font:500 max(16px,16em)/1.3 var(--body);color:#fff;background:#1d2230;border:0;padding:.6em;user-select:text;-webkit-user-select:text}
#fc.over .x{position:absolute;width:auto;top:.8em;right:max(2.8em,env(safe-area-inset-right));font-size:22em;height:2.1em}
@media(max-aspect-ratio:1/1){#fc{font-size:calc(100vw/620)}#fc.end{background:#07090ff2}#fc.end .in{width:auto;right:var(--r)}}`; document.head.appendChild(css);
let UP = '', el = null, main = null, esc0 = null;
const T = (tag, cls, tx) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tx != null) e.textContent = tx; return e; }, B = (cls, tx, f) => { const b = T('button', 'c ' + cls, tx); b.type = 'button'; b.onclick = e => { e.stopPropagation(); f(b); }; return b; };
const plays = n => n + (n === 1 ? ' play' : ' plays'), yards = n => n + (Math.abs(n) === 1 ? ' yard' : ' yards');
function board(k, kids, go, leave) { if (!el) { el = T('div'); el.id = 'fc'; el.setAttribute('role', 'dialog'); for (const t of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'mousemove', 'click', 'wheel', 'touchstart', 'touchend']) el.addEventListener(t, e => e.stopPropagation(), { passive: true }); document.body.appendChild(el); }
  if (UP !== k) upAt = performance.now(); UP = k; main = go; esc0 = leave; el.className = k; el.textContent = ''; const i = T('div', 'in'); i.append(...kids.filter(x => !x.classList.contains('x'))); el.append(i, ...kids.filter(x => x.classList.contains('x'))); el.hidden = false; root.classList.add('fcOn'); if (document.pointerLockElement) document.exitPointerLock(); }
function shut() { UP = ''; main = esc0 = null; if (el) el.hidden = true; root.classList.remove('fcOn'); }
const downs = new Set(); let upAt = 0;
addEventListener('keydown', e => { downs.add(e.key); if (!UP) return; if (e.target && e.target.tagName === 'INPUT' && e.key !== 'Escape') { e.stopImmediatePropagation(); return; } if (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Tab') return; e.stopImmediatePropagation(); const b = document.activeElement; if (e.key === 'Enter' && b && el.contains(b) && b.tagName === 'BUTTON') return; e.preventDefault(); if (e.repeat) return; if (e.key === ' ' || e.key === 'Enter') { if (main) main(); } else if (e.key === 'Escape' && esc0) esc0(); }, true);
addEventListener('keyup', e => { const had = downs.delete(e.key); if (!UP) return; e.stopImmediatePropagation(); if (!had && (e.key === ' ' || e.key === 'Enter') && main && performance.now() - upAt > 500) main(); }, true); /* something under the board took the key press: letting go still counts */

const small = r => r[0] === 'td' ? 'touchdown' : { int: 'intercepted', fumble: 'fumbled', downs: 'stopped on downs', safety: 'safety' }[r[0]];
const mineOf = L => ({ seed: L.r.seed, spot: L.r.spot, sky: L.r.sky, set: JSON.parse(L.r.set), calls: L.r.calls.map(c => c || 0) });
async function send(D, res, b) {
  const url = link(D, res), text = res[0] === 'td' ? 'Beat this drive: touchdown in ' + plays(res[1]) + '.' : 'Beat this drive: ' + yards(res[2]) + ' in ' + plays(res[1]) + '.', old = b.dataset.t || (b.dataset.t = b.textContent), say = t => { b.textContent = t; clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = old; }, 2600); };
  if (matchMedia('(pointer:coarse)').matches && navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text + ' ' + url); say('Copied. Paste it in a text'); } catch (e) { const p = el && !el.hidden ? el.querySelector('.in') : null; if (!p || p.querySelector('.lnk')) return; const i = T('input', 'lnk'); i.readOnly = true; i.value = url; i.setAttribute('aria-label', 'The link'); p.appendChild(i); i.focus(); i.select(); }
}
const next = () => { shut(); drop(); toPresnap(true); };
function endBoard(L) { L.seen = true; const [e, n, y] = L.res, go = B('g', 'Challenge a friend', b => send(mineOf(L), L.res, b)), h = T('h1', 'y' + (ENDS[e].length > 9 ? ' lng' : ''), ENDS[e]); board('end', [h, T('h2', '', yards(y) + ' in ' + plays(n)), T('p', '', L.line), go, B('', 'New drive', next)], () => go.click(), next); }
/* a touchdown beats no touchdown, then fewer plays; when neither scored, more yards */
const beats = (a, b) => { const A = a[0] === 'td', Z = b[0] === 'td'; return A !== Z ? (A ? 1 : -1) : A ? Math.sign(b[1] - a[1]) : Math.sign(a[2] - b[2]); };
function overBoard() { const D = CH.D, me = CH.done, w = beats(me, D.res), box = (nm, r, on) => { const b = T('div', 'c box' + (on ? ' g' : '')), d = T('div'); d.append(T('span', '', ENDS[r[0]]), T('span', '', plays(r[1])), T('span', '', yards(r[2]))); b.append(T('h2', '', nm), d); return b; }, two = (...k) => { const d = T('div', 'two'); d.append(...k); return d; };
  if (LAST) LAST.seen = true; const go = B('g', 'Send it back', b => send(D, me, b)); board('over', [T('h2', 'y', 'Challenge over'), T('h1', '', w > 0 ? 'You won' : w < 0 ? 'You lost' : 'It’s a tie'), two(box('You', me, w >= 0), box('Friend', D.res, w <= 0)), two(go, B('', 'Play it again', () => { shut(); play(D); })), B('x', 'New drive', next)], () => go.click(), next); }
function beatBoard(D) {
  const [e, n, y] = D.res; let ready = false; const go = B('g', 'Loading', () => { if (!ready) return; H.replaceState(null, '', location.pathname + location.search); shut(); if (S.state === 'presnap' && !PB.open) openCaller('suggested'); });
  const no = () => { H.replaceState(null, '', location.pathname + location.search); if (!ready) { stop = true; shut(); return; } location.reload(); }, bt = T('div', 'bt'); let stop = false; bt.append(go, B('', 'Not now', no));
  board('beat wait', [T('h2', 'y', 'You got challenged'), Object.assign(T('h1'), { innerHTML: 'Beat this<br>drive' }), T('p', '', yards(y) + ', ' + plays(n) + ', ' + small(D.res) + '. You get the same defense and the same start.'), bt], () => go.click(), no);
  const t0 = Date.now(), wait = () => { if (stop) return; if (!(TW.ph === 'idle' && (!HLW.on || HLW.ok) && !$id('intro')) && Date.now() - t0 < 45000 && !(TW.ph === 'off' && !TW.on && Date.now() - t0 > 6000) || $id('tryCover')) return setTimeout(wait, 150); try { play(D); } catch (x) { console.error(x); } requestAnimationFrame(() => setTimeout(() => { if (stop) return; ready = true; go.textContent = 'Play it'; el.classList.remove('wait'); }, 700)); }; wait();
}
function note(k) { const go = B('g', k === 'new' ? 'Reload' : 'Play the game', () => { if (k !== 'new') H.replaceState(null, '', location.pathname + location.search); k === 'new' ? location.reload() : shut(); }), bt = T('div', 'bt'); bt.append(go); board('beat wait', [T('h2', 'y', 'Friend challenge'), Object.assign(T('h1'), { innerHTML: k === 'new' ? 'New<br>version' : 'Broken<br>link' }), T('p', '', k === 'new' ? 'This challenge was made in a newer version of the game. Reload the page to get it.' : 'Part of the link got lost on the way. Ask your friend to send it again.'), bt], () => go.click(), () => { H.replaceState(null, '', location.pathname + location.search); shut(); }); }
function open() { const D = read(location.hash); if (!D) return; typeof D === 'string' ? note(D) : beatBoard(D); }
addEventListener('hashchange', () => { if (/^#drive=/.test(location.hash)) location.reload(); });

/* ---------- where it shows up: after the last play of a drive ---------- */
const fresh = () => LAST && !LAST.seen && S.state === 'result' && S.result && S.result.outcome && S.result.outcome.report && !S.game && !S.tm && !LOCK;
{ const f = rcNext; rcNext = function () { if (S.mode === 'drive' && !LOCK && CH && CH.done) { S.recapPend = null; overBoard(); return; } if (phone() && fresh() && !LAST.r.bad) { S.recapPend = null; endBoard(LAST); return; } return f.apply(this, arguments); }; }
const button = at => { const L = LAST; if (!L || CH || !at) return; const b = T('button', 'btn', 'Challenge a friend'); b.type = 'button'; b.className = 'btn fcB'; b.onclick = e => { e.stopPropagation(); if (L.r.bad) { toast(L.r.bad); return; } send(mineOf(L), L.res, b); b.blur(); }; at.before(b); };
{ const f = rcRender; rcRender = function () { const o = f.apply(this, arguments); if (LAST && RC.drv === LAST.r.d && RC.back === 'next') button($id('rcGo')); return o; }; }
{ const f = showResult; showResult = function () { const o = f.apply(this, arguments), n = $id('rNext'); if (S.state === 'result' && n && !LOCK) { if (CH && CH.done) { S.recapPend = null; n.innerHTML = 'Who won <kbd>Space</kbd>'; } else if (fresh() && settings.recap === 'off') button(n); } return o; }; }
W.FRIEND = { get next() { return CH && CH.done ? 'Who won' : fresh() && !LAST.r.bad ? 'Next' : 'New drive'; }, link, read, play, send, beats, get up() { return UP; }, get ch() { return CH; }, get last() { return LAST; }, get rec() { return R; }, mineOf };
open();
})();
