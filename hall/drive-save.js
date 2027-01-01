/* AN UNFINISHED DRIVE WAITS FOR YOU. One file, loaded last, phone and Mac. A plain drive, the 2-minute drill and a full game are kept after every play (Season keeps its own).
   Leave, close the page, come back: the next time you start a drive it asks once, Keep going or start new. The old one is only thrown away when it ends, or once a new one has its first play.
   A play you walk out of counts as not played: you come back to the down before it. Friend challenges, the lesson, a locked-in snap and "Play that drive again" are never kept. */
(function () {
'use strict';
if (typeof snapshot !== 'function' || typeof memSnap !== 'function' || typeof startDrive !== 'function') return;
const root = document.documentElement, KEY = SKEY.replace(/season$/, 'drivesave'), $i = id => document.getElementById(id), vis = id => { const e = $i(id); return !!e && !e.hidden; }, copy = o => JSON.parse(JSON.stringify(o)), safe = f => { try { return f(); } catch (e) { console.error(e); } };
let run = 0, runs = 0, mine = 0, sig = '', ask = false, box = null; /* run: the drive being kept (0 = none). mine: the run the saved one belongs to */
const read = () => { try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); return d && d.v === 1 && d.snap && d.snap.cur && d.mem ? d : null; } catch (e) { return null; } };
const clear = () => { mine = 0; sig = ''; try { localStorage.removeItem(KEY); } catch (e) {} };
const friend = () => !!(window.FRIEND && FRIEND.ch && !FRIEND.ch.done);
const ours = () => run > 0 && S.mode === 'drive' && !LOCK && !S.lockRep && !S.planning && !friend() && !(typeof RDV !== 'undefined' && RDV.on) && !(typeof MKL !== 'undefined' && MKL) && !(S.game && S.game.season) && !TW.on && !(PB.open && PB.ctx === 'menu');
const ended = () => S.game ? !!S.game.over : S.tm && S.tm.over ? true : S.state === 'result' && !!(S.result && S.result.outcome && S.result.outcome.report);
/* their drive is counting on the screen: the score on the card is not the real one yet */
const counting = () => !!S.game && vis('gameDlg') && !!$i('gdPbp') && !$i('gdGo');
function keep(force) {
  if (!ours() || ask || !/^(presnap|result)$/.test(S.state)) return; const c = drive.cur, T = S.tm;
  if (ended()) { if (mine === run) clear(); return; }
  if (!c || !(c.plays > 0 || S.game && (S.game.pend || mine === run)) || counting()) return;
  const k = [run, S.state, drive.drive, c.plays, drive.los, drive.down, drive.points, T ? (T.clock / 3 | 0) + '.' + T.to : '', S.game ? S.game.me + '.' + S.game.cpu + '.' + (S.game.pend ? S.game.pend.t : '') : ''].join(); if (k === sig && !force) return;
  const d = { v: 1, at: Date.now(), sid: SESSION.id, kind: S.game ? 'game' : T ? '2min' : 'drive', snap: Object.assign(snapshot(), { hotP: null }), mem: memSnap(), tm: T ? copy(T) : null, iq: !!S.iq, gust: S.gust ? copy(S.gust) : null, wx: { field: WX.field, roll: WX.roll } };
  try { localStorage.setItem(KEY, JSON.stringify(d)); sig = k; mine = run; } catch (e) { console.error(e); }
}
const where = s => downText(s.down, s.marker - s.los, s.marker) + ' at ' + yardText(s.los);
const pts = n => n + (n === 1 ? ' point' : ' points');
function words(d) { const G = d.tm; return d.kind === 'game' ? { t: 'Pick up your game?', p: 'You ' + G.me + ', ' + G.opp + ' ' + G.cpu + '. ' + (G.q >= 5 ? 'Overtime' : 'Quarter ' + G.q) + ', ' + fmtClock(G.clock) + ' left' + (G.pend ? '' : '. ' + where(d.snap)) + '.', n: 'Start new' }
  : d.kind === '2min' ? { t: 'Pick up your 2-minute drill?', p: fmtClock(G.clock) + ' left. ' + where(d.snap) + '.', n: 'Start new' } : { t: 'Pick up your drive?', p: where(d.snap) + '. ' + pts(d.snap.points) + '.', n: 'New drive' }; }

/* ---------- back into it ---------- */
function resume(d) {
  if (typeof PG !== 'undefined' && PG.on) { PG.done = null; pgEnd(); } if (S.state === 'replay') closeReplay(); closeGameDlg(); closeDrawer(); closePlaybook(true); hideTmEnd(); $i('result').hidden = true; if (S.game) endGameMode();
  const n = d.sid === SESSION.id ? d.snap.drive : drive.drive, s = d.snap, T = d.tm; if (!PLAYS[s.playIdx] || PLAYS[s.playIdx].hot) s.playIdx = 0; delete DRVEND[n];
  S.tm = T; S.game = d.kind === 'game' ? T : null; if (S.game && d.sid !== SESSION.id) { S.game.hN0 = histN; } S.iq = d.iq; S.mode = 'drive'; backArmed = false; S.redoPending = false; S.recapPend = null; backStack.length = 0;
  restore(s); memRestore(d.mem); restUp(0); drive.drive = n; S.windDrive = n; S.gust = d.gust; S.coachPickOnce = null;
  if (S.game) { setFieldFlip(!!S.game.flip); Object.assign(WX, d.wx); applyEnvironment(false); } WX.rolled = true; disposeChildren(markerGroup); /* a plain drive goes on in the scenery picked now */
  newDefenseCall(); pickSuggested(); enterPresnapView(0.35); updateHud(); run = mine = ++runs; sig = '';
  if (S.game && S.game.pend) gameNext(); else openCaller('suggested');
}

/* ---------- the question, once the field is in view ---------- */
const st = document.createElement('style'); st.textContent = `
html.dsq #firstPlay{display:none!important}#dsAsk{position:fixed;inset:0;z-index:99995;display:grid;place-items:center;background:rgba(4,6,11,.72);font-family:var(--body,sans-serif);color:#f2f5fa}#dsAsk[hidden]{display:none}
#dsAsk .c{box-sizing:border-box;width:min(560px,calc(100vw - 150px));background:#0b0e15;padding:26px 30px 28px;clip-path:polygon(16px 0,100% 0,100% calc(100% - 16px),calc(100% - 16px) 100%,0 100%,0 16px)}
#dsAsk b{display:block;font:italic 800 40px/1 var(--display,sans-serif);text-transform:uppercase;color:#ffc94a}#dsAsk p{margin:12px 0 22px;font-size:20px;line-height:1.35;color:#dfe4ee}
#dsAsk .r{display:flex;gap:12px}#dsAsk button{all:unset;box-sizing:border-box;flex:1;height:62px;cursor:pointer;text-align:center;background:#1d2331;color:#fff;font:italic 800 27px/62px var(--display,sans-serif);text-transform:uppercase;touch-action:manipulation;-webkit-tap-highlight-color:transparent;clip-path:polygon(11px 0,100% 0,100% calc(100% - 11px),calc(100% - 11px) 100%,0 100%,0 11px)}
#dsAsk button.g{background:#d9a941;color:#14110a}#dsAsk button:is(:active,:hover){filter:brightness(1.12)}#dsAsk button:focus-visible{box-shadow:inset 0 0 0 3px #fff}`; document.head.appendChild(st);
box = document.createElement('div'); box.id = 'dsAsk'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.innerHTML = '<div class="c"><b></b><p></p><div class="r"><button type="button" class="g" data-k="go">Keep going</button><button type="button" data-k="new"></button></div></div>'; document.body.appendChild(box);
let saved = null, upAt = 0; const answer = go => { if (box.hidden || performance.now() - upAt < 350) return; /* a leftover tap from the door is not an answer */ box.hidden = true; root.classList.remove('dsq'); ask = false; const d = saved; saved = null; if (go && d) safe(() => resume(d)); };
for (const t of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'wheel']) box.addEventListener(t, e => { e.stopPropagation(); if (t === 'click') { const b = e.target.closest('button'); if (b) answer(b.dataset.k === 'go'); } });
addEventListener('keydown', e => { if (box.hidden) return; e.stopImmediatePropagation(); if (e.key === 'Tab') { e.preventDefault(); const L = [...box.querySelectorAll('button')], i = L.indexOf(document.activeElement); L[(i + 1) % 2].focus(); return; } e.preventDefault(); if (e.repeat) return; if (e.key === ' ' || e.key === 'Enter') answer(!(document.activeElement && document.activeElement.dataset.k === 'new')); else if (e.key === 'Escape' || e.key === 'n' || e.key === 'N') answer(false); }, true);
addEventListener('keyup', e => { if (!box.hidden) e.stopImmediatePropagation(); }, true);
const there = () => S.mode === 'drive' && !TW.on && !(window.TUNL && TUNL.wk) && !(window.JRN && JRN.on) && !(PB.open && PB.ctx === 'menu') && !document.querySelector('#playbook.leaving') && (S.state === 'presnap' || typeof PG !== 'undefined' && PG.on);
function show() { const w = words(saved); box.querySelector('b').textContent = w.t; box.querySelector('p').textContent = w.p; box.querySelector('[data-k=new]').textContent = w.n; if (document.pointerLockElement) document.exitPointerLock(); upAt = performance.now(); root.classList.add('dsq'); /* the first-play card holds Space back */ box.hidden = false; box.querySelector('.g').focus({ preventScroll: true }); }

{ const o = startDrive; startDrive = function (cont) { if (cont) return o.apply(this, arguments); run = 0; ask = false; box.hidden = true; root.classList.remove('dsq'); const r = o.apply(this, arguments); if (!friend()) { run = ++runs; saved = read(); ask = !!saved; } return r; }; }
{ const o = leaveToMenu; leaveToMenu = function () { safe(() => keep(true)); const r = o.apply(this, arguments), d = run && mine === run && ours() && !ended() ? read() : null, p = $i('ldP');
  if (d && p && vis('leaveDlg')) p.textContent = d.kind === 'game' ? 'This game is saved. Start a drive or a game again and you can pick it up at the same score and clock.' : 'It is saved. The next time you start a drive you can pick it up: ' + where(d.snap) + '.'; return r; }; }
$i('ldGo').addEventListener('click', () => { safe(() => keep(true)); run = 0; }, true);
setInterval(() => { if (ask) { if (S.mode !== 'drive' || friend() || S.game && S.game.season || typeof MKL !== 'undefined' && MKL) { ask = false; box.hidden = true; root.classList.remove('dsq'); } else if (box.hidden && there()) safe(show); return; } safe(() => keep()); }, 300);
addEventListener('pagehide', () => safe(() => keep(true))); document.addEventListener('visibilitychange', () => { if (document.hidden) safe(() => keep(true)); });
window.DRIVESAVE = { read, clear, get asking() { return !box.hidden; } };
})();
