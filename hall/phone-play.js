/* ===== PLAYING ON A PHONE, SIDEWAYS. One separate file, loaded after phone.js. It does nothing unless phone.js is running, so a computer never sees any of it.
   Pick a play (small boxes, scrolled up and down), then a joystick, drag to aim and a pass button under each thumb. Past the line the pass buttons are juke left and juke right, and a quick
   swipe is a move. The game's rules, defense, stats and saves are untouched: everything here ends in the game's own throw and its own runner moves.
   One pass, no types: the ball goes where the aim points. If somebody in the lane could reach a short one, it goes up over him instead.
   Buttons live in ITEMS and are placed from a saved layout (LAY), which phone-hud.js lets the player change. ===== */
(function () {
'use strict';
if (!window.PHONE || typeof requestThrow !== 'function') return;
/* The computer's cards, buttons and score strip are never seen here, but the browser still worked out where they go after every change. Left out completely, a play costs the phone about a fifth less. Try pages, and every page with the rebuilt game */
const LEAN = /\/try\//.test(location.pathname) || (typeof CONFIG !== 'undefined' && !!(CONFIG.rnr && CONFIG.rnr.on));
/* the shape of the screen, asked once a turn instead of at every picture: asking makes the browser lay out the whole page */
let WIDE = innerWidth > innerHeight; { const w = () => { WIDE = innerWidth > innerHeight; }; addEventListener('resize', w, true); addEventListener('orientationchange', () => { for (const t of [80, 400, 900]) setTimeout(w, t); }); setInterval(w, 500); }
/* the welcome card covers buttons on a small screen: it leaves by itself after five seconds */
if (LEAN) setInterval(() => { const c = document.getElementById('funWelcome'); if (c && !c.dataset.ph && root.classList.contains('phL')) { c.dataset.ph = 1; setTimeout(() => { const x = c.isConnected && c.querySelector('.fw-x'); if (x) x.click(); }, 5000); } }, 1000);
/* The back arrow in a room: a thumb that lands a little beside it still means back, not the wall behind it (in Training that opened a drill) */
if (LEAN) addEventListener('click', e => { const b = document.getElementById('hlRoomBack'); if (!b || !e.isTrusted || !e.target.closest || !e.target.closest('#hlRoom') || e.target.closest('button,a,input,select,[role=button]')) return; const r = b.getBoundingClientRect(); if (!r.width || e.clientX > r.right + 14 || e.clientX < r.left - 40 || e.clientY > r.bottom + 14) return; e.stopPropagation(); e.preventDefault(); b.click(); }, true);
const root = document.documentElement, app = document.getElementById('app'), E = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const COL = ['#ffc94a', '#5fd4ff', '#ff8f3c', '#b795ff', '#46e08a'], ORD = ['', '1st', '2nd', '3rd', '4th'], KEY = (/\/try\//.test(location.pathname) ? 'pocketreads-try' : 'pocketreads') + '.phoneHud';

/* ---------- the buttons: base size, where they start (0 to 1 across the safe part of the screen), when they show ---------- */
const I = d => '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="square" stroke-linejoin="miter">' + d + '</svg>';
const BALL = I('<g transform="rotate(-38 24 24)"><path d="M3 24C11 9 37 9 45 24C37 39 11 39 3 24Z" fill="currentColor" stroke="none"/><path d="M16 24H32M20 20.5V27.5M24 20.5V27.5M28 20.5V27.5" stroke="var(--bg)" stroke-width="2.6" stroke-linecap="butt"/></g>');
const CUT = I('<path d="M37 43V31L13 19"/><path d="M24 11L11 18L18 31"/>');
const FLIP = h => h.replace('<svg ', '<svg style="transform:scaleX(-1)" ');
const ITEMS = {
  stick: { n: 'Joystick', w: 142, h: 142, u: .02, v: 1, on: 1 },
  pl: { n: 'Left pass', w: 92, h: 92, u: .225, v: 1, on: 1, both: 1, side: -1 },
  pr: { n: 'Right pass', w: 108, h: 108, u: 1, v: .94, on: 1, both: 1, side: 1 },
  score: { n: 'Score', w: 262, h: 46, u: 0, v: 0, on: 1, info: 1 },
  clock: { n: 'Clock', w: 104, h: 46, u: .5, v: 0, on: 1, info: 1 },
  view: { n: 'Camera', w: 58, h: 52, u: .915, v: 0, on: 1, all: 1, ic: I('<path d="M5 14H31V36H5Z"/><path d="M31 22L43 15V35L31 28"/>') },
  spin: { n: 'Spin', w: 78, h: 78, u: .84, v: .5, run: 1, ic: I('<path d="M39 24A15 15 0 1 1 31 10.7"/><path d="M22 7L33 11L28 21"/>') },
  hurdle: { n: 'Hurdle', w: 78, h: 78, u: .72, v: .62, run: 1, ic: I('<path d="M8 41H40"/><path d="M24 31V9"/><path d="M14 18L24 8L34 18"/>') },
  dive: { n: 'Dive', w: 78, h: 78, u: .72, v: .98, run: 1, ic: I('<path d="M8 12L36 36"/><path d="M38 20V38H20"/>') },
  stiff: { n: 'Stiff arm', w: 82, h: 82, u: .795, v: .98, run: 1, on: 1, rnr: 1, ic: I('<path d="M14 28V15M20.5 25V9M27.5 25V9M34 27V14"/><path d="M14 28V33L20 41H29L34 34V26M14 33L6 25" stroke-linejoin="miter"/>') },
  cut: { n: 'Cut', w: 78, h: 78, u: .84, v: .5, run: 1, rnr: 1, ic: I('<path d="M12 43V27L35 9"/><path d="M22 7L37 8L36 23"/><path d="M4 43H20"/>') },
  slide: { n: 'Slide', w: 78, h: 78, u: .6, v: .98, run: 1, ic: I('<path d="M8 41H40"/><path d="M24 7V29"/><path d="M14 20L24 30L34 20"/>') },
  truck: { n: 'Truck', w: 78, h: 78, u: .6, v: .62, run: 1, ic: I('<path d="M6 24H28"/><path d="M19 13L30 24L19 35"/><path d="M40 8V40"/>') },
  pump: { n: 'Fake', w: 78, h: 78, u: .84, v: .5, pass: 1, ic: I('<path d="M7 17H35"/><path d="M27 8L36 17L27 26"/><path d="M41 33H15"/><path d="M22 25L14 33L22 41"/>') },
  away: { n: 'Throw away', w: 78, h: 78, u: .72, v: .62, pass: 1, ic: I('<path d="M40 6V42"/><path d="M6 30C12 16 20 12 30 12"/><path d="M22 5L31 12L24 21"/>') },
  edgeL: { n: 'Left edge', w: 62, h: 190, u: 0, v: .3, both: 1, side: -1, edge: 1 },
  edgeR: { n: 'Right edge', w: 62, h: 190, u: 1, v: .3, both: 1, side: 1, edge: 1 }
};
const RNR = typeof qbCut === 'function' && typeof qbStiff === 'function' && !!(CONFIG.rnr && CONFIG.rnr.on); /* plant and cut, and the stiff arm: only where the game has them */
for (const k in ITEMS) if (ITEMS[k].rnr && !RNR) delete ITEMS[k];
const fresh = () => { const L = { v: 2, swipe: true, aim: 1, aimv: 1, cam: 'eye', it: {} }; for (const k in ITEMS) L.it[k] = { u: ITEMS[k].u, v: ITEMS[k].v, s: 1, o: 1, on: !!ITEMS[k].on, ab: k === 'pl' }; return L; }; /* ab: the left pass sits right above the joystick on every screen height, until the player moves something */
const LAY = fresh();
const num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
let movedUp = false;
function load() { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!o || !o.it) return; LAY.swipe = o.swipe !== false; LAY.aim = num(o.aim, .3, 2.5, 1); LAY.aimv = num(o.aimv, .3, 2.5, LAY.aim); /* side to side, and up and down: whoever set one speed before keeps it both ways */ LAY.cam = o.cam === 'back' ? 'back' : 'eye'; for (const k in LAY.it) { const a = o.it[k], d = LAY.it[k]; if (a) LAY.it[k] = { u: num(a.u, 0, 1, d.u), v: num(a.v, 0, 1, d.v), s: num(a.s, .6, 2, 1), o: num(a.o, .2, 1, d.o), on: k === 'stick' ? true : !!a.on, ab: k === 'pl' && !!a.ab }; }
  /* saved before the left pass moved up: a left pass and a joystick nobody ever touched go to the new spot, anything the player placed stays */
  if (!(o.v >= 2)) { const p = LAY.it.pl, j = LAY.it.stick; if (p.s === 1 && Math.abs(p.u - ITEMS.pl.u) < 1e-6 && p.v === 1 && j.s === 1 && Math.abs(j.u - ITEMS.stick.u) < 1e-6 && j.v === 1) { p.ab = true; movedUp = true; } } } catch (e) {} }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(LAY)); return true; } catch (e) { return false; } };
load();

const st = document.createElement('style'); st.textContent = `
html.pp #app>*:not(#stage):not(#pp):not(#crosshair):not(#pressCv):not(#pressure):not(#dialog):not(.dialog):not(#drawer):not(#leaveDlg):not(#recap):not(#toast){visibility:hidden!important}
${LEAN ? 'html.pp #app>*:not(#stage):not(canvas):not(#pp):not(#crosshair):not(#pressure):not(#dialog):not(.dialog):not(#drawer):not(#leaveDlg):not(#recap):not(#toast):not(#playbook):not(#ddBar){display:none!important}html.phL #hlRoom.training .hg-pl b{font-size:21px!important}html.phL #funWelcome{left:auto!important;right:var(--gr,62px)!important;top:8px!important;bottom:auto!important;width:300px!important;padding:10px 14px!important}html.phL #funWelcome>:not(.fw-x):not(.fw-k):not(b){display:none!important}' : ''}
html.pp :is(#hlRoomBack,.ptcorner,#csSw,#csSw *,#csBtn,#csTip,#csNews){visibility:hidden!important}
html.pp #toast{display:none}html.pp #funMs{left:76%;top:calc(var(--gt) + 66px)}
html.pp #crosshair{--chS:34px!important;border-width:3px;z-index:57}
#pp{position:fixed;inset:0;z-index:58;color:#fff;font:600 19px/1.25 var(--body);user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;pointer-events:none}
#ppSafe{position:fixed;pointer-events:none;left:var(--gl);right:var(--gr);top:var(--gt);bottom:var(--gb);visibility:hidden}
#pp[hidden],#pp [hidden]{display:none!important}
:is(#pp,#phud) button{all:unset;box-sizing:border-box;cursor:pointer;pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent;font:italic 800 26px/1 var(--display);text-transform:uppercase;text-align:center}
:is(#pp,#phud) .h{font:italic 800 36px/1 var(--display);text-transform:uppercase}
:is(#pp,#phud) .cut{clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px)}
:is(#pp,#phud) .dk{background:#0b0e15;min-height:52px;padding:0 22px;display:grid;place-items:center}:is(#pp,#phud) .gd{background:#d9a941;color:#14110a;display:grid;place-items:center}:is(#pp,#phud) button:active{filter:brightness(1.25)}
#pp #ppPick .dk{background:#1d2331}
html.ppGym #pp{z-index:100000}#pp #ppWhere{min-height:44px;padding:0 12px;font-size:18px;flex:none;color:#ffc94a}
#ppSpot{position:absolute;inset:0;z-index:5;background:rgba(4,6,11,.72);display:grid;justify-items:end;align-items:start;padding:var(--gt) var(--gr) var(--gb) 0;overflow-y:auto}#ppSpot .bx{background:#141926;border-top:3px solid #ffc94a;padding:12px 16px 14px;width:430px;max-width:100%;box-sizing:border-box}#ppSpot h4{display:none}#ppSpot .optrow{display:flex;align-items:center;gap:12px;margin:0 0 8px;padding:0;border:0;min-height:0;font:600 17px/1.2 var(--body)}#ppSpot .optrow label{min-width:128px}#ppSpot .seg{display:flex;flex:1;background:none;border:0;border-radius:0;gap:6px;overflow:visible}#pp #ppSpot .seg button{flex:1;min-height:44px;background:#232b3d;font-size:18px;color:#fff;border-radius:0}#pp #ppSpot .seg button.on{background:#d9a941;color:#14110a}#ppSpot input[type=range]{flex:1;width:auto!important;height:44px}#ppSpot select{height:44px;font-size:17px!important;border-radius:0}#pp #ppSpot .gd{width:100%;min-height:48px}
#ppPick{position:absolute;inset:0;background:#07090f;padding:var(--gt) 0 0;display:grid;grid-template-rows:44px minmax(0,1fr);gap:8px;pointer-events:auto}
#ppPick header{display:flex;align-items:center;gap:10px;min-width:0;padding:0 var(--gr) 0 var(--gl)}#ppPick header .h{flex:none;font-size:24px;color:#ffc94a}#ppPick header .h:empty{display:none}#pp #ppMenu{min-height:44px;padding:0 14px;font-size:20px;flex:none}
#pp .tabs{flex:1;min-width:0;display:flex;overflow-x:auto;touch-action:pan-x;overscroll-behavior:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch}#pp .tabs::-webkit-scrollbar{display:none}#pp .tabs button{flex:none;height:44px;padding:0 9px;font-size:20px;color:#d5d9e3;touch-action:pan-x;border-bottom:3px solid transparent}#pp .tabs button.on{color:#ffc94a;border-color:#ffc94a}
#pp .row{--rh:calc((100vh - var(--gt) - 52px - 22px)/2);display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:clamp(112px,var(--rh),176px);gap:8px;min-height:0;overflow-x:hidden;overflow-y:auto;padding:0 var(--gr) calc(var(--gb) + 8px) var(--gl);touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}@supports(height:1dvh){#pp .row{--rh:calc((100dvh - var(--gt) - 52px - 22px)/2)}}
#pp .row button{touch-action:pan-y;position:relative;background:#1a4a25;text-align:left;min-width:0;min-height:0;overflow:hidden;contain:strict;height:100%;clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)}#pp .row button>div{position:absolute;inset:0 0 32px}#pp .row svg{width:100%;height:100%;display:block}
#pp .row b{position:absolute;left:0;right:0;bottom:0;height:32px;box-sizing:border-box;background:#0f131c;font:italic 800 24px/32px var(--display);padding:0 9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#pp .row b.s{font-size:21px}#pp .row b.xs{font-size:18.5px}#pp .row button.fav::after{content:'\\2665';position:absolute;right:7px;top:4px;color:#ff7a6b;font:20px/1 var(--body)}#pp .row .none{grid-column:1/-1;align-self:start;margin:24px 0;color:#cfd4df;font-size:20px}
#ppBig{grid-row:2;display:grid;grid-template-columns:minmax(0,1.32fr) minmax(300px,1fr);gap:16px;padding:0 var(--gr) var(--gb) var(--gl);min-height:0;touch-action:none}#pp #ppBigP{position:relative;display:block;background:#1b4d26;min-height:0;min-width:0;height:100%;touch-action:none}#ppBigP svg{position:absolute;inset:0;width:100%;height:100%}#ppBigP.flip svg{transform:scaleX(-1)}#ppBigP.flip svg text{transform:scaleX(-1);transform-box:fill-box;transform-origin:center}
#ppBigR{display:flex;flex-direction:column;gap:8px;min-height:0;min-width:0}#ppBigR .h{font-size:32px;line-height:.95}#ppBigR .rd{display:flex;flex-wrap:wrap;gap:3px 9px;font:600 14.5px/1.35 var(--body);overflow:hidden}#ppBigR .rd span{white-space:nowrap}#ppBigR .rd i{display:inline-grid;place-items:center;width:19px;height:19px;border-radius:50%;margin-right:4px;font:italic 800 15px/1 var(--display);color:#14110a}#ppBigR p{margin:0;font:600 16px/1.3 var(--body);color:#cfd4df;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
#ppBigR .bs{margin-top:auto;display:grid;grid-template-columns:1fr 1fr 58px;gap:8px}#pp #ppBigR .bs button{min-height:46px;padding:0 8px;font-size:21px}#pp #ppBigR .bs .on{color:#ff7a6b}#ppBigR .bs svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:2.4}#ppBigR .bs .on svg{fill:currentColor}#pp #ppCall{height:64px;font-size:36px;flex:none}
#ppField{position:absolute;inset:0;pointer-events:auto;touch-action:none}
#pp .tag{position:absolute;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;display:grid;place-items:center;font:italic 800 23px/1 var(--display);color:#14110a;border-radius:50%;background:var(--c);box-shadow:0 0 0 2px rgba(8,12,20,.75);will-change:transform}#pp .tag.on{background:#fff;box-shadow:0 0 0 2px rgba(8,12,20,.75),0 0 0 6px var(--c)}#pp .tag.off{opacity:.3}
#ppSit{position:absolute;display:flex;gap:10px;pointer-events:auto}#ppSit[hidden]{display:none}#ppSit.set{left:calc(var(--gl) + 168px);right:calc(var(--gr) + 232px);justify-content:center;bottom:var(--gb);gap:8px}#pp #ppSit.set button{flex:0 1 auto;padding:0 9px;font-size:20px;min-width:62px}#pp #ppSit.set small{font-size:13px;white-space:nowrap}#ppSit.pick{right:var(--gr);bottom:var(--gb);z-index:3}#pp:has(#ppSit.pick:not([hidden])) .row{padding-bottom:calc(var(--gb) + 66px)}#pp #ppSit button{display:grid;place-content:center;justify-items:center;gap:3px;height:58px;padding:0 16px;font-size:23px}#ppSit small{font:600 14px/1 var(--body);color:#cfd4df;letter-spacing:0;text-transform:none}#pp #ppSit.pick button{height:48px;padding:0 13px;font-size:20px}#pp:has(#ppBig:not([hidden])) #ppSit.pick{display:none}
html.ph #tmEnd{background:#0b0e15!important;top:50%;transform:translate(-50%,-50%);width:560px;max-width:calc(100% - var(--gl) - var(--gr));box-sizing:border-box;z-index:60}html.ph #app:has(>#tmEnd:not([hidden]))>:not(#tmEnd):not(canvas):not(#leaveDlg){visibility:hidden!important}html.ph #tmEnd kbd{display:none}
/* the boards of a full game (coin toss, their drive, halftime, final): the whole screen, the middle scrolls, the buttons stay at the bottom */
html.ph #app:not(.cerem):has(>#gameDlg:not([hidden]))>:not(#gameDlg):not(canvas):not(#leaveDlg){visibility:hidden!important}html.ph:has(#tmEnd:not([hidden]),#gameDlg:not([hidden])) #csTip,html.pp #csTip{display:none!important}
html.ph #gameDlg{background:#07090f!important;backdrop-filter:none!important;display:block;padding:0}html.ph #gameDlg[hidden]{display:none}html.ph #gameDlg .gd-card{all:revert;box-sizing:border-box!important;position:absolute!important;inset:0!important;width:auto!important;max-width:none!important;height:auto!important;max-height:none!important;margin:0!important;transform:none!important;zoom:1!important;animation:none!important;overflow:auto!important;-webkit-overflow-scrolling:touch;clip-path:none!important;background:none!important;border:0;text-align:center;color:#fff;font-family:var(--body);padding:var(--gt) var(--gr) 0 var(--gl)!important;display:flex!important;flex-direction:column;gap:8px}
html.ph #gameDlg .gd-btns{position:sticky;bottom:0;margin:auto 0 0!important;padding:12px 0 var(--gb);background:linear-gradient(#07090f00,#07090f 12px);display:flex;gap:12px;z-index:3;flex:none}html.ph #gameDlg .gd-btns .btn{flex:1 1 0;height:64px;padding:0 14px;border:0;font:italic 800 27px/1 var(--display);text-transform:uppercase;justify-content:center;clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px)}html.ph :is(#gameDlg,#cerUI) kbd{display:none}
html.ph #gameDlg .gd-card>*{flex:none}html.ph #gameDlg .gd-stats span,html.ph #gameDlg :is(.ht-row,.ht-clip,.ht-chart,.ht-sh,.ht-p) :is(span,small,i,.gd-k){font-size:15px;letter-spacing:0}html.ph #gameDlg .gd-stats b{font-size:32px}html.ph #gameDlg .gd-log{font-size:17px}html.ph #gameDlg [class*=ht-]{font-size:17px}
html.ph #gameDlg .gd-k{font-size:17px;letter-spacing:.06em}html.ph #gameDlg h2{font:italic 800 42px/1 var(--display);text-transform:uppercase;margin:0}html.ph #gameDlg .gd-sub{font-size:18px;margin:0;color:#d5d9e3}html.ph #gameDlg .gd-card .ca-msg{text-align:center;max-width:none;align-self:stretch}html.phL #gameDlg .ca-opts{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:10px;width:100%;max-width:none;align-self:stretch}html.phL #gameDlg .ca-opt{width:auto;max-width:none;min-height:68px;margin:0;padding-top:8px;padding-bottom:8px;border-radius:0;background:#141926}html.phL #gameDlg .ca-opt b{font-size:22px}html.phL #gameDlg .ca-opt :is(span:not(.ca-dg),em){font-size:15px}html.ph #gameDlg .ca-hint{font-size:15px;margin:4px 0 0;text-align:center}html.ph #gameDlg .gd-pbp{max-height:none;overflow:visible;font-size:18px;flex:none}html.ph #gameDlg .gd-pbp li{padding:8px 4px}html.ph #gameDlg .gd-pbp li span{font-size:16px}html.ph #gameDlg .gd-field{flex:none;height:30px;margin:0}html.ph #gameDlg .gd-res{margin:4px 0}html.ph #tmEnd .btn{height:58px;padding:0 28px;font:italic 800 25px/1 var(--display);text-transform:uppercase}html.ph #tmEnd p{font-size:18px;color:#d5d9e3}
#pp #ppGo{position:absolute;right:var(--gr);bottom:var(--gb);width:220px;height:84px;font-size:46px}#pp #ppOther{position:absolute;left:var(--gl);bottom:var(--gb)}
:is(#pp,#phud) .it{position:absolute;left:0;top:0;pointer-events:none;will-change:transform;transform-origin:0 0}:is(#pp,#phud) .it.off{display:none}
:is(#pp,#phud) .bt{--bg:rgba(8,12,20,.9);color:#fff;display:grid;place-content:center;justify-items:center;box-sizing:border-box;border-radius:50%;background:rgba(8,12,20,.26);border:2.5px solid rgba(255,255,255,.82);box-shadow:0 0 0 1.5px rgba(8,12,20,.38)}
:is(#pp,#phud) .bt svg{width:46px;height:46px;display:block}:is(#pp,#phud) .bt.sm svg{width:36px;height:36px}:is(#pp,#phud) .bt.edge{border-radius:18px}:is(#pp,#phud) .bt.cam{border-radius:16px;border-width:2px}:is(#pp,#phud) .bt.cam svg{width:30px;height:30px}
:is(#pp,#phud) .bt.run{border-color:#ffc94a;color:#ffc94a}:is(#pp,#phud) .bt.cool{color:rgba(255,255,255,.45);border-color:rgba(255,255,255,.4)}:is(#pp,#phud) .bt.hit{background:rgba(255,255,255,.42)}
#pp .it.thru{background:none;border-color:rgba(255,255,255,.5);box-shadow:none}#pp .it.thru>*{opacity:.28}
:is(#pp,#phud) .stk{box-sizing:border-box;border-radius:50%;background:rgba(8,12,20,.2);border:2.5px solid rgba(255,255,255,.6);box-shadow:0 0 0 1.5px rgba(8,12,20,.3)}
:is(#pp,#phud) .stk i{position:absolute;left:50%;top:50%;width:44%;height:44%;margin:-22% 0 0 -22%;border-radius:50%;background:rgba(255,255,255,.62);will-change:transform;display:grid;place-items:center}:is(#pp,#phud) .stk i svg{display:none;width:58%;height:58%;color:#14110a}#pp .stk.lk{border-color:#ffc94a}#pp .stk.lk i{background:#ffc94a}#pp .stk.lk i svg{display:block}#pp .bt.aside{visibility:hidden}
#ppLk{position:absolute;left:0;top:0;width:64px;height:64px;box-sizing:border-box;border-radius:50%;display:grid;place-items:center;pointer-events:none;color:#fff;background:rgba(8,12,20,.45);border:2.5px solid rgba(255,255,255,.8)}#ppLk[hidden]{display:none}#ppLk svg{width:34px;height:34px}#ppLk.arm{background:#ffc94a;border-color:#ffc94a;color:#14110a}
#pp #ppGo.hit{filter:brightness(1.25)}
html.phTry #phTop #phGo{position:fixed;right:var(--gr);bottom:var(--gb);height:50px;padding:0 17px;font-size:25px;clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px)}
#ppReel{position:absolute;left:0;top:0;pointer-events:none;opacity:0;transition:opacity .14s}#ppReel.on{opacity:1}#ppReel b{position:absolute;left:-29px;top:-29px;width:58px;height:58px;box-sizing:border-box;border-radius:50%;display:grid;place-items:center;font:italic 800 16.5px/1 var(--display);text-transform:uppercase;color:#fff;background:rgba(8,12,20,.5);border:2.5px solid rgba(255,255,255,.8)}#ppReel b[hidden]{display:none}#ppReel b.on{background:#ffc94a;border-color:#fff;color:#14110a;box-shadow:0 0 0 4px rgba(255,201,74,.45),0 0 26px 8px rgba(255,201,74,.75);z-index:1}
:is(#pp,#phud) .chip{background:rgba(8,12,20,.5);border-radius:14px;display:flex;align-items:center;justify-content:center;gap:10px;font:italic 800 24px/1 var(--display);text-transform:uppercase;white-space:nowrap;letter-spacing:0;color:#fff}:is(#pp,#phud) .chip span{color:#fff}:is(#pp,#phud) .chip em{color:#ffc94a;font-style:inherit}:is(#pp,#phud) .chip small{font:600 16px/1 var(--body);letter-spacing:0;text-transform:none;color:#cfd4df}
#pp #ppStop{position:absolute;right:var(--gr);top:var(--gt);width:52px;height:52px;border-radius:16px;box-sizing:border-box;background:rgba(8,12,20,.26);border:2px solid rgba(255,255,255,.82);box-shadow:0 0 0 1.5px rgba(8,12,20,.38);display:grid;place-items:center}#ppStop::before{content:'';width:18px;height:20px;border:solid #fff;border-width:0 6px;box-sizing:border-box}
#ppHold{position:absolute;inset:0;background:rgba(6,7,11,.72);pointer-events:auto;display:flex;align-items:center;justify-content:center;gap:26px;padding:var(--gt) var(--gr) var(--gb) var(--gl)}#ppHold .big{font:italic 800 84px/.9 var(--display);text-transform:uppercase}#ppHold .bs{display:grid;gap:12px;width:270px}#ppHold.cnt .bs{display:none}#pp #ppOn{height:78px;font-size:40px}
#ppRes{position:absolute;inset:0 auto 0 0;width:max(46%,calc(var(--gl) + 380px));background:#090b11;padding:calc(var(--gt) + 10px) 20px var(--gb) var(--gl);display:flex;flex-direction:column;gap:9px;pointer-events:auto}
#ppRes .big{font:italic 800 88px/.86 var(--display);text-transform:uppercase;color:#ffc94a}#ppRes .big.lng{font-size:62px}#ppRes.bad .big{color:#ff7a6b}#ppRes p{margin:0;color:#cfd4df;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}#ppRes .nx{margin-top:auto;display:flex;gap:10px}#pp #ppNext{flex:1;min-width:0;height:78px;font-size:38px;align-content:center;gap:5px}#pp #ppPickB{flex:none;height:78px;padding:0 16px;font-size:24px;background:#252c3d}#pp :is(#ppNext,#ppGo) small{font:600 16px/1 var(--body);letter-spacing:0;text-transform:none;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 8px;box-sizing:border-box}#pp #ppGo:has(small){align-content:center;gap:4px;font-size:42px}#pp #ppRound{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);height:76px;padding:0 34px;font-size:36px}#pp #ppAgain{position:absolute;right:var(--gr);bottom:var(--gb)}
/* the play menu: boxes on the left, the play you're on in a bar on the right */
#ppPick{grid-template-columns:minmax(0,1fr) calc(272px + var(--gr));column-gap:12px}#ppPick header{grid-column:1/-1}#pp .row{grid-column:1;grid-row:2;grid-template-columns:repeat(3,minmax(0,1fr));padding-right:2px}
#ppBig{grid-column:2;grid-row:2;display:flex;flex-direction:column;gap:8px;padding:0 var(--gr) var(--gb) 0}#pp #ppBigP{flex:1 1 0;min-height:84px;height:auto;clip-path:polygon(10px 0,100% 0,100% 100%,0 100%,0 10px)}#ppBigR{flex:none;gap:7px}#ppBigR .h{font-size:28px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ppBigR p{-webkit-line-clamp:2;font-size:15px;line-height:1.25}@media(max-height:359px){#ppBigR p{display:none}}
#ppBigR .bs{margin:0;grid-template-columns:60px 48px 1fr}#pp #ppBigR .bs button{min-height:0;height:58px;padding:0;font-size:21px}#pp #ppBigR .bs #ppCall{font-size:32px}
#ppBigR .bs:has(#ppFlip[hidden]){grid-template-columns:58px 1fr}
#pp .row button.sel::before{content:'';position:absolute;inset:0;z-index:2;border:4px solid #ffc94a;clip-path:polygon(0 0,100% 0,100% 100%,0 100%);pointer-events:none}#pp .row button.sel b{background:#d9a941;color:#14110a}
@media(max-width:640px){#ppRes{width:calc(100% - var(--gr) - var(--gl) - 208px)}#pp #ppAgain{width:176px;padding:0;font-size:21px}#pp #ppNext{font-size:32px}#ppRes .big{font-size:66px}#ppRes .big.lng{font-size:46px}}
#ppSit.pick{right:auto;left:var(--gl)}#pp:has(#ppSit.pick:not([hidden])) #ppPick .row{margin-bottom:calc(var(--gb) + 60px)}#pp:has(#ppBig:not([hidden])) #ppSit.pick{display:flex}#pp #ppSit.pick[hidden]{display:none!important}
`; document.head.appendChild(st);

const ui = document.createElement('div'); ui.id = 'pp'; ui.hidden = true;
ui.innerHTML = '<div id="ppTags"></div><div id="ppField" hidden></div><div id="ppHud" hidden><div id="ppLk" hidden><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="5"><path d="M15 22V15a9 9 0 0 1 18 0V22"/><path d="M10 22H38V41H10Z" fill="currentColor" stroke="none"/></svg></div><div id="ppReel"><b>Touch</b><b>Normal</b><b>Bullet</b><b>Touch</b></div></div><button type="button" class="dk cut" id="ppOther" hidden>Other play</button><button type="button" class="gd cut" id="ppGo" hidden>Hike</button><button type="button" id="ppStop" aria-label="Pause" hidden></button><div id="ppSit" hidden></div>' +
  '<section id="ppPick" hidden><header><div class="h" id="ppDown"></div><div class="tabs"></div><button type="button" class="dk cut" id="ppWhere" hidden></button><button type="button" class="dk cut" id="ppMenu">Leave</button></header><div class="row"></div><div id="ppBig" hidden><button type="button" class="cut" id="ppBigP" tabindex="-1" aria-hidden="true"></button><div id="ppBigR"><div class="h"></div><div class="rd"></div><p></p><div class="bs"><button type="button" class="dk cut" id="ppFlip">Flip</button><button type="button" class="dk cut" id="ppFav" aria-label="Favorite">' + heartSVG + '</button><button type="button" class="gd cut" id="ppCall">Play it</button></div></div></div><div id="ppSpot" hidden></div></section>' +
  '<section id="ppRes" hidden><div class="big"></div><div class="h" style="font-size:30px"></div><p></p><div class="nx"><button type="button" class="gd cut" id="ppNext">Next play</button><button type="button" class="dk cut" id="ppPickB" hidden>Pick a play</button></div></section><button type="button" class="dk cut" id="ppAgain" hidden>Watch it again</button><button type="button" class="gd cut" id="ppRound" hidden>New round</button>' +
  '<section id="ppHold" hidden><div class="big">Paused</div><div class="bs"><button type="button" class="gd cut" id="ppOn">Keep playing</button><button type="button" class="dk cut" id="ppLay">Move buttons</button><button type="button" class="dk cut" id="ppQuit">Leave</button></div></section>';
app.appendChild(ui);
const q = s => ui.querySelector(s), show = (s, on) => { const e = q(s); if (e.hidden === on) e.hidden = !on; };

/* A phone has no mouse to lock. Without this the game falls back to steering the view with the place of the last tap, and puts its own pause card up. */
requestLock = function () { S.lockFailed = false; S.locked = true; const e = document.getElementById('pause'); if (e) e.hidden = true; }; showPause = function () {};

/* ---------- where every button sits: exact pixels, always inside the safe part of the screen ---------- */
const els = {}, POS = {};
function build(k) {
  const d = ITEMS[k], e = document.createElement('div'); e.className = 'it ' + (k === 'stick' ? 'stk' : d.info ? 'chip' : 'bt' + (d.edge ? ' edge' : d.both ? '' : d.all ? ' cam' : ' sm')); e.dataset.k = k; e.style.width = d.w + 'px'; e.style.height = d.h + 'px';
  e.innerHTML = k === 'stick' ? '<i><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="5"><path d="M15 22V15a9 9 0 0 1 18 0V22"/><path d="M10 22H38V41H10Z" fill="currentColor" stroke="none"/></svg></i>' : d.info ? '' : (d.ic || BALL); els[k] = e; q('#ppHud').appendChild(e); return e;
}
for (const k in ITEMS) build(k);
const probe = document.createElement('div'); probe.id = 'ppSafe'; document.body.appendChild(probe); function box() { const r = probe.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; } /* the screen without the cutout, the corners and the home bar */
const UP = 6; let BX = null;
function place(k) { /* the saved 0 to 1 spot, turned into pixels for this screen */
  const L = LAY.it[k], d = ITEMS[k], w = d.w * L.s, h = d.h * L.s, x0 = BX.l + (BX.r - BX.l - w) * L.u, x = L.ab && POS.stick ? Math.min(BX.r - w, Math.max(BX.l, POS.stick.x + (POS.stick.w - w) / 2)) : x0, y0 = BX.t + (BX.b - BX.t - h) * L.v, j = L.ab && POS.stick, y = j ? Math.max(BX.t, j.y - h - UP) : y0, e = els[k];
  POS[k] = { x, y, w, h }; e.style.transform = 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px) scale(' + L.s.toFixed(4) + ')'; e.style.opacity = L.o;
}
const GAP = 4, hits = (a, b) => a.x < b.x + b.w + GAP && b.x < a.x + a.w + GAP && a.y < b.y + b.h + GAP && b.y < a.y + a.h + GAP;
const stopBox = () => ({ x: BX.r - 52, y: BX.t, w: 52, h: 52 }), others = k => [stopBox(), ...Object.keys(ITEMS).filter(o => o !== k && LAY.it[o].on && POS[o]).map(o => POS[o])];
function open(k, r, O) { /* the nearest spot to r where button k touches nothing and stays on the safe part of the screen; null if there is none */
  const X = x => Math.min(BX.r - r.w, Math.max(BX.l, x)), Y = y => Math.min(BX.b - r.h, Math.max(BX.t, y)), ok = q => !O.some(o => hits(q, o)); O = O || others(k); let best = null, bd = 1e9; if (r.w > BX.r - BX.l || r.h > BX.b - BX.t) return null;
  const go = (x, y) => { const q = { x: X(x), y: Y(y), w: r.w, h: r.h }, d = Math.hypot(q.x - r.x, q.y - r.y); if (d < bd && ok(q)) { bd = d; best = q; } }; go(r.x, r.y); if (best && bd < .01) return best;
  for (const a of O) { const xs = [a.x - r.w - GAP, a.x + a.w + GAP], ys = [a.y - r.h - GAP, a.y + a.h + GAP]; for (const x of xs) { go(x, r.y); for (const b of O) for (const y of [b.y - r.h - GAP, b.y + b.h + GAP]) go(x, y); } for (const y of ys) go(r.x, y); for (const x of [BX.l, BX.r - r.w]) for (const y of ys) go(x, y); for (const y of [BX.t, BX.b - r.h]) for (const x of xs) go(x, y); }
  return best;
}
function layout() { /* a layout made on a taller screen (no Safari bar) can be tight on a shorter one: then a button slides over, and the saved spot stays as it was */
  const b = box(); if (b.r - b.l < 50) return; BX = b; if (movedUp) { movedUp = false; for (const k in ITEMS) place(k); if (Object.keys(ITEMS).some(k => k !== 'pl' && LAY.it[k].on && hits(POS.pl, POS[k]) && !(k === 'score' && !LAY.it.score.u && !LAY.it.score.v))) LAY.it.pl.ab = false; } /* something of the player's is already up there: leave it all as it was */ const done = [stopBox()]; for (const k in ITEMS) { place(k); if (!LAY.it[k].on) continue; const p = POS[k], q = done.some(o => hits(p, o)) ? open(k, p, done) : null; if (q) { p.x = q.x; p.y = q.y; els[k].style.transform = 'translate(' + p.x.toFixed(2) + 'px,' + p.y.toFixed(2) + 'px) scale(' + LAY.it[k].s.toFixed(4) + ')'; } done.push(p); }
}
addEventListener('resize', () => { BX = null; });

/* ---------- the joystick, aiming, and swipes ---------- */
const STK = { id: null, f: 0, s: 0, cx: 0, cy: 0 }, AIM = new Map(); let forced = null, snapAt = 0;
const mi0 = moveInput;
moveInput = function () { /* the stick is the same as W A S D, with every angle in between */
  const r = mi0(); if (forced) return forced; if (STK.id == null && !STK.lock || (!STK.f && !STK.s) || PRE.stepping) return r;
  if (THUMB && !S.qbCtl && S.state === 'live' && S.phase === 'pre' && !carrying() && performance.now() - STK.t0 < 180) return r; /* a flick up to throw must not cut his drop short */ const w = KEYS.w, s = KEYS.s; KEYS.w = true; KEYS.s = false; const ok = mi0().f === 1; KEYS.w = w; KEYS.s = s; return ok ? { f: STK.f, s: STK.s } : r;
};
const runner = () => S.state === 'live' && S.carrier === qbP && S.crossed, carrying = () => S.state === 'live' && (S.rbCarry || (curPlay() || {}).run || S.crossed);
function stickTo(x, y) {
  const R = POS.stick.w * .36, dx = x - STK.cx, dy = y - STK.cy, L = Math.hypot(dx, dy), k = L > R ? R / L : 1; els.stick.firstChild.style.transform = 'translate(' + (dx * k / LAY.it.stick.s).toFixed(1) + 'px,' + (dy * k / LAY.it.stick.s).toFixed(1) + 'px)';
  if (L < R * .24) { STK.f = STK.s = 0; return; } let f = -dy / L, s = dx / L; if (Math.abs(f) < .2) { f = 0; s = Math.sign(s); } else if (Math.abs(s) < .16) { s = 0; f = Math.sign(f); } STK.f = f; STK.s = s;
}
/* KEEP RUNNING: drag the stick straight up, well past its ring, and let go: he keeps running forward and the thumb is free. A lock shows on the way there, and turns gold where letting go will hold.
   A normal push ends at the ring; this is most of an inch further. The left pass sits in that spot, so it steps aside while the thumb is on its way, and is back the moment you let go. A finger that began on the stick can never press it.
   Touch the stick side again to take over. The end of the play or a pause lets go too. */
const LK = q('#ppLk'), far = () => { const w = POS.stick.w; return Math.max(w * .68, Math.min(w * .83, STK.cy - BX.t - 6)); };
function lockAt(x, y) { const w = POS.stick.w, up = STK.cy - y, on = S.state === 'live' && up > w * .5 && Math.abs(x - STK.cx) < up * .6, F = far(); STK.arm = on && up >= F; LK.hidden = !on; els.pl.classList.toggle('aside', on && Math.abs(POS.pl.x + POS.pl.w / 2 - STK.cx) < POS.pl.w && POS.pl.y < STK.cy);
  if (on) { LK.classList.toggle('arm', STK.arm); LK.style.opacity = STK.arm ? 1 : (.35 + .5 * clamp((up - w * .5) / (F - w * .5), 0, 1)).toFixed(2); LK.style.transform = 'translate(' + (STK.cx - 32).toFixed(1) + 'px,' + (STK.cy - F - 32).toFixed(1) + 'px)'; } }
function lockOn() { stickOff(); STK.lock = true; STK.f = 1; STK.s = 0; els.stick.classList.add('lk'); els.stick.firstChild.style.transform = 'translate(0,' + (-ITEMS.stick.w * .36).toFixed(1) + 'px)'; }
/* THROW WITH THE JOYSTICK (being tried out on the try page; the real phone page keeps the lock and the pass buttons only).
   Behind the line, while the thumb is on the stick, the throws come up above it: touch on both sides, normal in the middle, bullet above normal. Slide the same thumb onto one, it glows, let go and it is thrown where he looks.
   Straight left, right and down belong to moving, however far the thumb goes, so rolling out and backing up can never throw. Back to the stick takes it back. While the thumb is on a throw he keeps going the way he was going before it left the stick. */
const THUMB = /\/try\//.test(location.pathname), REEL = q('#ppReel'), RB = [...REEL.children], RT = ['touch', 'normal', 'bullet', 'touch'], R0 = { at: null, sel: -1, h: [], f: 0, s: 0, up: false };
/* HOLD TO THROW (try page, off until picked): a thumb that goes down on a pass button and rests still fills a ring; full, letting go throws a bullet where he looks. A tap is today's pass, dragging still only looks, moving again empties the ring, sliding onto Fake fakes. Picked instead of the joystick throws, never together. */
const HP = { on: false, a: null, f: 0, wait: 120, fill: 250, move: 7 }; if (THUMB) try { HP.on = localStorage.getItem('pocketreads-try.pthrow') === 'hold'; } catch (e) {}
root.classList.toggle('phTry', THUMB); /* Play now sits in the corner by the right thumb */
const reelOn = () => THUMB && !HP.on && STK.id != null && !STK.lock && S.state === 'live' && !held && S.phase === 'pre' && !S.pending && !carrying() && S.t > .25 && !(S.flea && !S.flea.back);
function reelAt() { /* the four spots, from the middle of the stick, always on the safe part of the screen */
  const w = POS.stick.w, n = Math.max(94, w * .72), room = STK.cy - BX.t - 27, X = v => clamp(v, BX.l + 27 - STK.cx, BX.r - 27 - STK.cx), sx = Math.max(76, w * .6), sy = Math.max(66, w * .5), A = [[X(-sx), -sy], [0, -Math.min(n, room)], [0, -Math.min(n + 58, room)], [X(sx), -sy]];
  for (const i of [0, 3]) if (Math.abs(A[i][0]) < 60) A[i][1] = -Math.max(sy, n - Math.sqrt(Math.max(0, 3600 - A[i][0] * A[i][0]))); /* by the edge of the screen: still clear of normal */
  return { A, ok: room > w * .6, b: room >= n + 50 };
}
function reelPick(x, y) { const T = R0.at, w = POS.stick.w, dx = x - STK.cx, up = STK.cy - y, L = Math.hypot(dx, up), was = R0.sel; if (!T || !T.ok || L < w * (was < 0 ? .62 : .54)) return -1;
  const a = Math.atan2(dx, up), sd = dx < 0 ? 0 : 3, m = Math.abs(Math.atan2(T.A[sd][0], -T.A[sd][1])) / 2 + (was === 1 || was === 2 ? .06 : was < 0 ? 0 : -.06); if (Math.abs(a) > (was < 0 ? 1.13 : 1.22)) return -1; /* 65 degrees off straight up, a little more once he is on one */
  if (Math.abs(a) > m) return sd; const mid = -(T.A[1][1] + T.A[2][1]) / 2 + (was === 2 ? -6 : 6); return T.b && up > mid ? 2 : 1;
}
function reel() { /* every frame, and on every move of the thumb */
  const on = reelOn(); if (on !== R0.up) { R0.up = on; REEL.classList.toggle('on', on); els.pl.classList.toggle('aside', on && Math.abs(POS.pl.x + POS.pl.w / 2 - STK.cx) < POS.pl.w * 1.5 && POS.pl.y < STK.cy); if (on) { R0.at = reelAt(); REEL.style.transform = 'translate(' + STK.cx.toFixed(1) + 'px,' + STK.cy.toFixed(1) + 'px)'; RB.forEach((b, i) => { b.hidden = !R0.at.ok || i === 2 && !R0.at.b; }); } }
  const p = on ? reelPick(STK.x, STK.y) : -1; if (p >= 0) { if (R0.sel < 0) { const t = performance.now() - 170; let g = null; for (const e of R0.h) if (e[0] <= t) g = e; R0.f = g ? g[1] : 0; R0.s = g ? g[2] : 0; } STK.f = R0.f; STK.s = R0.s; }
  if (p !== R0.sel || on && !R0.dr) { R0.sel = p; R0.dr = on; RB.forEach((b, i) => { b.classList.toggle('on', i === p); if (R0.at) b.style.transform = 'translate(' + R0.at.A[i][0].toFixed(1) + 'px,' + R0.at.A[i][1].toFixed(1) + 'px)' + (i === p ? ' scale(1.3)' : ''); }); } if (!on) R0.dr = false;
}
function thumb(x, y) { STK.x = x; STK.y = y; stickTo(x, y); if (!THUMB) return lockAt(x, y); if (carrying()) lockAt(x, y); else { STK.arm = false; LK.hidden = true; } reel(); if (R0.sel < 0) { const t = performance.now(); R0.h.push([t, STK.f, STK.s]); while (R0.h.length > 2 && R0.h[1][0] < t - 400) R0.h.shift(); } }
const armIn = () => { if (RNR) RNRK.rb = false; for (const k in els) els[k].classList.remove('hit'); }; /* a pause or the whistle lets go of every button */
function stickOff() { STK.id = null; STK.f = STK.s = 0; STK.lock = STK.arm = false; LK.hidden = true; els.pl.classList.remove('aside'); if (THUMB) reel(); els.stick.classList.remove('lk'); els.stick.firstChild.style.transform = ''; if (BX) els.stick.style.transform = 'translate(' + POS.stick.x.toFixed(2) + 'px,' + POS.stick.y.toFixed(2) + 'px) scale(' + LAY.it.stick.s.toFixed(4) + ')'; }
const inside = (k, x, y, m) => { const p = POS[k]; return p && x >= p.x - m && x <= p.x + p.w + m && y >= p.y - m && y <= p.y + p.h + m; };
function under(x, y) { /* the button under a finger, with a little slack; a big edge button reaches all the way to the glass edge */
  let best = null, bd = 1e9; for (const k in ITEMS) { const d = ITEMS[k]; if (k === 'stick' || d.info || els[k].classList.contains('off')) continue; const p = POS[k], ed = d.edge && (d.side < 0 ? x < p.x + p.w && y > p.y - 10 && y < p.y + p.h + 10 && p.x < innerWidth / 2 : x > p.x && y > p.y - 10 && y < p.y + p.h + 10 && p.x > innerWidth / 2); if (!ed && !inside(k, x, y, 12)) continue; const c = Math.hypot(x - p.x - p.w / 2, y - p.y - p.h / 2); if (c < bd) { bd = c; best = k; } }
  return best;
}
const hpFill = a => a && a.hp ? Math.min(1, Math.max(0, (performance.now() - a.hp.t - HP.wait) / HP.fill)) : 0;
const HR = THUMB ? (() => { const d = document.createElement('div'); d.innerHTML = '<svg id="ppHr" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="33" pathLength="100" stroke="rgba(0,0,0,.4)" stroke-width="8"/><circle cx="38" cy="38" r="33" pathLength="100" stroke-width="5"/></svg><div id="ppHs"><span>Throw with</span><button type="button" data-k="stick">Joystick</button><button type="button" data-k="hold">Hold</button></div>'; const c = document.createElement('style'); c.textContent = '#ppHr{position:absolute;left:50%;top:50%;width:92px;height:92px;margin:-46px 0 0 -46px;transform:rotate(-90deg);fill:none;stroke-linecap:round;opacity:0;pointer-events:none}#ppHs{position:absolute;left:50%;bottom:calc(var(--gb) + 2px);transform:translateX(-50%);display:none;align-items:center;gap:6px;background:rgba(8,12,20,.72);border-radius:8px;padding:4px 4px 4px 14px;font:600 17px/1 var(--body);white-space:nowrap}#ppHs.on{display:flex}#pp #ppHs button{min-height:44px;padding:0 16px;font-size:20px;border-radius:6px;display:grid;place-items:center}#pp #ppHs button.on{background:#ffc94a;color:#14110a}'; document.head.appendChild(c); const [r, s] = d.children; ui.append(r, s);
  const set = k => { HP.on = k === 'hold'; try { localStorage.setItem('pocketreads-try.pthrow', k); } catch (e) {} s.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === (HP.on ? 'hold' : 'stick'))); }; s.querySelectorAll('button').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); set(b.dataset.k); })); set(HP.on ? 'hold' : 'stick');
  return { r, s, was: -1 }; })() : null;
function hpDraw() { if (!HR) return; let f = 0; if (HP.on && S.state === 'live' && S.phase === 'pre' && !S.pending && !held && !carrying()) for (const a of AIM.values()) f = Math.max(f, hpFill(a)); f = Math.round(f * 50) / 50; HR.s.classList.toggle('on', S.state === 'presnap' && !held && !q('#ppHud').hidden && !!was); if (f === HR.was) return; HR.was = f; HR.r.style.opacity = f ? 1 : 0; for (const c of HR.r.children) c.setAttribute('stroke-dasharray', (f * 100) + ' 200'); HR.r.lastChild.style.stroke = f >= 1 ? '#ff8a3d' : '#ffc83d'; }
const field = q('#ppField');
addEventListener('mousedown', e => { if (e.target === canvas && (S.state === 'live' || S.state === 'snapping')) { e.stopImmediatePropagation(); e.preventDefault(); } }, true); /* a touch the phone turns into a mouse click never throws: on a computer that click is the throw */
['touchstart', 'touchmove', 'touchend'].forEach(t => field.addEventListener(t, e => { if (e.cancelable) e.preventDefault(); }, { passive: false })); /* no pretend mouse clicks: the game throws on a click */
field.addEventListener('contextmenu', e => e.preventDefault());
field.addEventListener('pointerdown', e => {
  e.preventDefault(); if (!BX) layout(); try { field.setPointerCapture(e.pointerId); } catch (err) {} const x = e.clientX, y = e.clientY, live = S.state === 'live' && !held, k = held ? null : under(x, y);
  if (k && live && ITEMS[k].both) { els[k].classList.add('hit'); AIM.set(e.pointerId, { x, y, x0: x, y0: y, soft: k, on: !carrying() && lookSide(k) ? k : '', early: early(), look: !carrying(), t: e.timeStamp, run: runner(), pts: [[x, y]], yaw: 0, pit: 0, hp: HP.on && !carrying() && performance.now() - liveAt > 600 ? { x, y, t: performance.now() } : null }); return; } /* the pass and juke buttons sit right where the thumb rests, so a thumb that starts there and drags is looking or swiping. Only a tap presses them, as it lifts */
  if (k === 'stiff' && live) { /* it sits where a swipe can start: a drag from it is a swipe, a thumb that stays a moment puts the arm out until it lifts, a quick tap is a shove */
    const a = { x, y, x0: x, y0: y, soft: k, t: e.timeStamp, run: runner(), pts: [[x, y]], yaw: 0, pit: 0 }, id = e.pointerId; els[k].classList.add('hit'); AIM.set(id, a); setTimeout(() => { if (AIM.get(id) !== a || !a.soft) return; RNRK.rb = true; press(k); AIM.set(id, { x: a.x, y: a.y, btn: k }); }, 80); return; }
  if (k) { press(k); els[k].classList.add('hit'); AIM.set(e.pointerId, { x, y, btn: k }); return; }
  const left = POS.stick.x + POS.stick.w / 2 < innerWidth / 2;
  if (live && STK.id == null && (inside('stick', x, y, 14) || (left ? x < innerWidth * .4 : x > innerWidth * .6))) { /* on the stick, or anywhere on its side: then the stick comes to the thumb */
    if (STK.lock) stickOff(); STK.id = e.pointerId; STK.cx = POS.stick.x + POS.stick.w / 2; STK.cy = POS.stick.y + POS.stick.h / 2; if (!inside('stick', x, y, 0)) { STK.cx = x; STK.cy = y; els.stick.style.transform = 'translate(' + (x - POS.stick.w / 2) + 'px,' + (y - POS.stick.h / 2) + 'px) scale(' + LAY.it.stick.s + ')'; } if (THUMB) { STK.t0 = performance.now(); R0.h = [[STK.t0 - 1e4, 0, 0]]; R0.at = null; thumb(x, y); } else stickTo(x, y); return; }
  AIM.set(e.pointerId, { x, y, x0: x, y0: y, look: live && !carrying(), early: live && early(), t: e.timeStamp, /* the finger's own clock: a slow frame can't eat a swipe */ run: runner(), pts: [[x, y]], yaw: 0, pit: 0 });
});
field.addEventListener('pointermove', e => {
  if (e.pointerId === STK.id) { thumb(e.clientX, e.clientY); return; } const a = AIM.get(e.pointerId); if (!a) return; if (a.hp && Math.hypot(e.clientX - a.hp.x, e.clientY - a.hp.y) > HP.move) a.hp = { x: e.clientX, y: e.clientY, t: performance.now() }; if (a.soft) { if (a.pts) a.pts.push([e.clientX, e.clientY]); if (Math.hypot(e.clientX - a.x0, e.clientY - a.y0) < 13) return; softEl(a.soft).classList.remove('hit'); a.soft = ''; a.pts.pop(); } if (a.x0 != null && Math.hypot(e.clientX - a.x0, e.clientY - a.y0) >= 14) a.far = true; const dx = e.clientX - a.x, dy = e.clientY - a.y; a.x = e.clientX; a.y = e.clientY; if (a.pts) a.pts.push([a.x, a.y]); look(dx, dy, a);
});
const TURN = .0041 * (THUMB ? 1.6 : 1); /* try page: the same drag turns the view farther, so a receiver is one drag away and the thumb can stay down. Always the same amount, nothing pulls the ring toward anybody. (A turn that grows with the speed of the thumb was tried on paper: not faster, and it overshoots until you are used to it) */
function look(dx, dy, a) {
  if (held) return; if (settings.invertY) dy = -dy; const K = TURN * LAY.aim, V = TURN * LAY.aimv * .82; /* up and down has its own speed, and both count for the view from above too */
  if (S.state === 'live') { const p0 = S.pitch, y = -dx * K; S.yaw = angDiff(S.yaw + y, 0); S.pitch = clamp(S.pitch - dy * V, -LOOK_MAX, LOOK_MAX); a.yaw = (a.yaw || 0) + y; a.pit = (a.pit || 0) + S.pitch - p0; }
  else if (S.state === 'presnap') { if (S.presnapView === 'sky') { S.orbit.az = angDiff(S.orbit.az - dx * .005 * LAY.aim, 0); S.orbit.el = clamp(S.orbit.el + dy * .004 * LAY.aimv, .12, 1.55); } else { S.yaw = angDiff(S.yaw - dx * K, 0); S.pitch = clamp(S.pitch - dy * V, -LOOK_MAX, LOOK_MAX); S.lookBack = true; } }
}
/* THROWING ON THE SIDE YOU LOOK WITH: one touch only looks around, wherever it lands, also on the ball button. Two quick taps throw. The ball button on the joystick's side still throws with one tap.
   A finger that comes down in the first moments after the snap was still tapping Hike, so it never throws either; as long as the taps keep coming they stay harmless */
let liveAt = 0, mash = -1e9, tap1 = null; const early = () => { const t = performance.now(), b = t - liveAt < 600 || S.t < .5 || t - mash < 700; if (b) mash = t; return b && !carrying(); };
const lookSide = k => { const c = POS[k], j = POS.stick; return (c.x + c.w / 2 < innerWidth / 2) !== (j.x + j.w / 2 < innerWidth / 2); };
function tapped(e, a) { /* a look finger lifted in a play: was it a short, still tap, and the second one? */
  const t = performance.now(), x = e.clientX, y = e.clientY, ok = e.type === 'pointerup' && !a.far && !a.early && e.timeStamp - a.t < 260 && Math.hypot(x - a.x0, y - a.y0) < 14; if (!ok) { tap1 = null; return; }
  if (tap1 && t - tap1.t < 380 && Math.hypot(x - tap1.x, y - tap1.y) < 70) { tap1 = null; HINT.hidden = true; pass(); return; } tap1 = { t, x, y };
  if (a.on) { clearTimeout(HINT._t); HINT._t = setTimeout(() => { if (S.state !== 'live' || S.pending || S.phase !== 'pre') return; const c = POS[a.on]; HINT.style.transform = 'translate(' + (c.x + c.w / 2).toFixed(0) + 'px,' + (c.y - 8).toFixed(0) + 'px) translate(-50%,-100%)'; HINT.hidden = false; HINT._t = setTimeout(() => { HINT.hidden = true; }, 1100); }, 400); } }
const HINT = document.createElement('div'); HINT.hidden = true; HINT.textContent = 'Tap twice'; HINT.style.cssText = 'position:absolute;left:0;top:0;padding:7px 12px;background:#0b0e15;color:#ffc94a;font:italic 800 21px/1 var(--display);text-transform:uppercase;white-space:nowrap;pointer-events:none'; q('#ppHud').appendChild(HINT);
const softEl = k => k === 'go' ? q('#ppGo') : els[k], hike = () => { /* two steps, like on a computer: from the view above down into the quarterback's eyes, then the snap. The second tap waits for the view to get there, so a quick double tap can't skip it */
  if (S.state !== 'presnap') return; const t = performance.now(); if (S.presnapView !== 'eye') { toEyeView(); if (S.camT) S.camT.dur = GLIDE; eyeAt = t; return; } mash = t; if (t - eyeAt > GLIDE * 1000 + 150) startSnap(); };
const GLIDE = .65; let eyeAt = -1e9;
function lift(e) {
  if (e.pointerId === STK.id) { if (THUMB) { if (e.type === 'pointerup') thumb(e.clientX, e.clientY); const t = e.type === 'pointerup' && R0.sel >= 0 ? RT[R0.sel] : ''; if (t) { stickOff(); pass(t); return; } } if (e.type === 'pointerup' && STK.arm && S.state === 'live' && !held) lockOn(); else stickOff(); return; } const a = AIM.get(e.pointerId); if (!a) return; AIM.delete(e.pointerId); if (a.hp && e.type === 'pointerup' && S.state === 'live' && !held && !carrying()) { const fk = under(e.clientX, e.clientY) === 'pump', full = hpFill(a) >= 1; if (fk || full) { if (a.soft) softEl(a.soft).classList.remove('hit'); fk ? pumpFake() : pass('bullet'); return; } } if (a.soft) { softEl(a.soft).classList.remove('hit'); if (a.on) { if (carrying()) return; tapped(e, a); return; } if (e.type === 'pointerup' && !a.early) a.soft === 'go' ? hike() : press(a.soft); return; } if (a.btn) { els[a.btn].classList.remove('hit'); if (a.btn === 'stiff') { RNRK.rb = false; qbStiff(false); } return; }
  if (a.look && S.state === 'live' && !held && !carrying()) tapped(e, a);
  if (e.type !== 'pointerup' || !a.run || !LAY.swipe || !runner()) return; const g = gesture(a.pts, e.timeStamp - a.t); if (!g) return;
  S.yaw = angDiff(S.yaw - a.yaw, 0); S.pitch = clamp(S.pitch - a.pit, -LOOK_MAX, LOOK_MAX); move(g.k, g.d); /* it was a move, not a look: put the view back */
}
field.addEventListener('pointerup', lift); field.addEventListener('pointercancel', lift);
/* A swipe: quick, long enough, and clearly one thing. A slow drag is looking around. In doubt it is nothing: a move is never swapped for another. */
function gesture(P, ms) {
  if (ms > (THUMB ? 430 : 340) || P.length < 2) return null; const a = P[0], b = P[P.length - 1]; let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (len < (ms > 340 ? 64 : 44)) return null; /* try page: a slow thumb's swipe counts too, as long as it is a long one */
  const at = f => { let w = len * f; for (let i = 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (w <= l && l > 0) return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * w / l, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * w / l]; w -= l; } return b; };
  const Q = [0, .2, .4, .6, .8, 1].map(at), dir = (p, r) => Math.atan2(r[1] - p[1], r[0] - p[0]); let turn = 0; for (let i = 2; i < Q.length; i++) turn += angDiff(dir(Q[i - 1], Q[i]), dir(Q[i - 2], Q[i - 1]));
  const dx = b[0] - a[0], dy = b[1] - a[1], ch = Math.hypot(dx, dy); if (Math.abs(turn) > 1.9 && len > 80) return { k: 'spin', d: turn > 0 ? 1 : -1 };
  if (ch < 40 || Math.abs(turn) > 1.1 || ch < len * .86) return null; const an = Math.abs(Math.atan2(dy, dx)) / Math.PI * 180, side = Math.min(an, 180 - an);
  if (RNR && dy < 0 && side > 31 && side < 61) return { k: 'cut', d: Math.sign(dx) }; /* up and to the side: plant and go that way */ if (side <= 36) return { k: 'juke', d: Math.sign(dx) }; if (side >= 56) return dy < 0 ? { k: 'hurdle', d: 0 } : ch > 56 ? { k: 'slide', d: 0 } : null; return null;
}
function move(k, d) { /* the game's own runner moves */
  if (!runner() || held) return false; const with_ = f => { forced = { f: 0, s: d }; try { f(); } finally { forced = null; } }; const m0 = S.qbMove, n0 = !!(S.qbSlide || S.qbDive);
  if (k === 'juke') with_(qbJuke); else if (k === 'cut') qbCut(d || 0); else if (k === 'stiff') qbStiff(); else if (k === 'spin') d ? with_(qbSpin) : qbSpin(); else if (k === 'hurdle') qbHurdle(); else if (k === 'dive') qbDive(); else if (k === 'slide') qbSlide(); else if (k === 'truck') qbTruck();
  return S.qbMove !== m0 || !!(S.qbSlide || S.qbDive) !== n0;
}
function press(k) {
  const d = ITEMS[k]; if (k === 'view') { LAY.cam = LAY.cam === 'back' ? 'eye' : 'back'; save(); return; } if (S.state !== 'live' || held) return; if (d.both) { if (carrying()) move('juke', d.side); else if (S.t > .25) pass(); return; }
  if (k === 'pump') pumpFake(); else if (k === 'away') away(); else move(k, 0);
}

/* ---------- the one pass ----------
   Where: the spot the game's own normal throw would reach for this aim, or, when the aim is on (or close to) a receiver, a little in front of him, the same help the mouse gets up close.
   How high: flat and firm if nobody between you and that spot can get a hand on it; otherwise the lowest arc that goes over them. A man standing with the receiver is not in the lane: he can still play it. */
const _v = new THREE.Vector3(), dirOf = (y, p) => _v.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).clone(), lv0 = launchVel, HANDS = 2.95, REACH = 2.7; /* how high a rusher's raised hands and a man in coverage get, in yards */
launchVel = function (dir, type, spread, pick) { const v = lv0(dir, type, spread, pick), k = pick && pick.pp; if (k) { v.vx *= k; v.vy *= k; v.vz *= k; } return v; };
const tagP = k => ({ r: qbP, m: 0, pp: k });
function solve(hp, to, type, el) { /* aim (and, for an arc, speed) so the ball comes down at chest height on that spot; to(t) = where the spot is after t seconds in the air */
  let T = to(.8), y = Math.atan2(T.x - hp.x, T.z - hp.z), k = 1, p = el == null ? .02 : el - CONFIG.throwTypes[type].loft * DEG, c = null, lo = -.5, hi = .55;
  for (let i = 0; i < 12; i++) {
    c = predict(hp, launchVel(dirOf(y, p), type, false, tagP(k)), true).cross; if (!c) return null; T = to(c.t); const D = Math.hypot(T.x - hp.x, T.z - hp.z), d = Math.hypot(c.x - hp.x, c.z - hp.z); y += angDiff(Math.atan2(T.x - hp.x, T.z - hp.z), Math.atan2(c.x - hp.x, c.z - hp.z));
    if (Math.abs(d - D) < .06 && i > 2) break; if (el == null) { if (d < D) lo = p; else hi = p; p = i < 2 ? clamp(p + (D - d) * .012, lo, hi) : (lo + hi) / 2; } else k = clamp(k * Math.sqrt(Math.max(.2, (D + .5) / (d + .5))), .42, 1);
  }
  return { y, p, k, type, T, t: c.t, off: Math.hypot(c.x - T.x, c.z - T.z) };
}
function clears(hp, s, skip) { /* the least room over anyone in the lane, in yards: a rusher only matters as the ball goes by the line */
  const b = Object.assign({ x: hp.x, y: hp.y, z: hp.z }, (({ vx, vy, vz }) => ({ vx, vy, vz }))(launchVel(dirOf(s.y, s.p), s.type, false, tagP(s.k)))), men = S.defA.filter(d => d.active !== false && Math.hypot(d.x - s.T.x, d.z - s.T.z) > 2.4); let room = 9, t = 0;
  while (t < s.t) { ballStep(b, 1 / 60); t += 1 / 60; for (const d of men) { if (d.rushing && t > .42) continue; const u = Math.min(t, .5), dx = b.x - d.x - d.vx * u, dz = b.z - d.z - d.vz * u; if (dx * dx + dz * dz < 1) room = Math.min(room, b.y - (d.rushing ? HANDS : REACH)); } } return room;
}
function target(dir, hp) { /* who (if anyone) this aim is for, and the spot it points at */
  const n = quickPick(dir), pr = predict(hp, launchVel(dir, 'normal', false, null)), spot = pr.cross || pr.land; if (n && n.m > .3) return { r: n.r, w: 1, spot }; const b = pr.best; return b && b.d < 3 && !b.r.block ? { r: b.r, w: clamp((3 - b.d) / 1.8, 0, .75), spot } : { r: null, w: 0, spot };
}
/* ---------- the camera button: your own eyes, or a camera a few steps behind you ---------- */
const CAM = { k: 0 }, uc0 = updateCamera, pb0 = povBodyOn; let was0 = 0;
updateCamera = function (dt) {
  const r = uc0.apply(this, arguments), on = LAY.cam === 'back' && was === 'live' && !S.fall && !S.qbDive && !S.camT && S.state === 'live', now = performance.now(), d = Math.min(.05, (now - was0) / 1000); was0 = now;
  if (was !== 'live' || S.fall || S.qbDive) CAM.k = 0; else CAM.k = clamp(CAM.k + (on ? 1 : -1) * d * 3.2, 0, 1); if (CAM.k > 0) { const k = CAM.k * CAM.k * (3 - 2 * CAM.k); camera.position.x -= Math.sin(S.yaw) * 4.6 * k; camera.position.z -= Math.cos(S.yaw) * 4.6 * k; camera.position.y += 1.15 * k; } return r;
};
povBodyOn = function () { if (CAM.k > .3) { qbP.mesh.visible = true; qbP.m.head.scale.setScalar(1); return false; } return pb0(); };
const draw1 = renderer.render; renderer.render = function () { if (CAM.k > .3 && handBall.visible) { handBall.visible = false; try { return draw1.apply(this, arguments); } finally { handBall.visible = true; } } return draw1.apply(this, arguments); };
const eyeDir = () => { const d = aimDir(); if (CAM.k < .5) return d; const e = eyePos(), c = camera.position, D = 22; return _v.set(c.x + d.x * D - e.x, c.y + d.y * D - e.y, c.z + d.z * D - e.z).normalize().clone(); }; /* from behind, the ring still marks what the pass goes to */
const lead = (r, rel) => t => ({ x: r.x + r.vx * (rel + Math.min(t, 1.3) * .88), z: r.z + r.vz * (rel + Math.min(t, 1.3) * .88) });
function flight(g, rel, ty) { /* from where he stands now to that spot: flat if it gets there, else the lowest arc that does (and never one that hangs so long the whole defense arrives) */
  const hp = handPos(), f = g.r ? lead(g.r, rel) : null, to = t => { if (!f) return g.spot; const a = f(t); return { x: lerp(g.spot.x, a.x, g.w), z: lerp(g.spot.z, a.z, g.w) }; }; hp.x += qbP.vx * rel * .6; hp.z += qbP.vz * rel * .6;
  if (ty === 'touch') { let b = null; for (const el of [21, 25, 29, 33, 37]) { const a = solve(hp, to, 'touch', el * DEG); if (!a || a.off > .8) continue; a.room = clears(hp, a); if (!b || a.room > b.room + .05) b = a; if (a.room >= .05) break; } if (b) return b; } else if (ty === 'bullet') { const a = solve(hp, to, 'bullet', null); if (a && a.off <= 1.5) return a; } /* picked by thumb: that throw, unless it can't get there; then the normal one that can */
  const flat = solve(hp, to, 'normal', null); if (!flat || flat.off > 1.5) return null; if (ty) return flat; flat.room = clears(hp, flat); let best = flat;
  if (flat.room < .05 && Math.hypot(flat.T.x - hp.x, flat.T.z - hp.z) < 24) for (const el of [13, 17, 21, 25, 29, 33]) { const a = solve(hp, to, 'touch', el * DEG); if (!a || a.off > .8) continue; if (a.t > Math.max(1, flat.t + .5)) break; a.room = clears(hp, a); if (a.room > best.room + .05) best = a; if (a.room >= .05) break; }
  return best;
}
function plan(dir, ty) { const g = target(dir, handPos()); return { r: g.r, g, s: flight(g, qbRatings().release, ty) }; }
const rb0 = releaseBall;
releaseBall = function () { /* the arm takes a moment: as the ball leaves, it is aimed at where he is going now, not where he was going at the press */
  const pd = S.pending; if (pd && pd.pg && pd.pg.r && pd.pg.r.active !== false) { const s = flight(pd.pg, 0, pd.pg.ty); if (s) { const d = dirOf(s.y, s.p); pd.dir = { x: d.x, y: d.y, z: d.z }; pd.type = s.type; pd.hot = tagP(s.k); if (last) last.s = s; } } return rb0.apply(this, arguments);
};
function fire(type, dir, hot) { const was = S.throwType; S.throwType = type; requestThrow(); S.throwType = was; if (!S.pending) return false; if (dir) S.pending.dir = { x: dir.x, y: dir.y, z: dir.z }; if (hot) S.pending.hot = hot; return true; } /* every rule about when you can throw is the game's */
function pass(ty) {
  if (S.state !== 'live' || held || S.pending || S.phase !== 'pre') return false; const p = plan(eyeDir(), ty), s = p.s;
  if (!fire(s ? s.type : ty || 'normal', s && dirOf(s.y, s.p), s && tagP(s.k))) return false; if (s) { if (ty) p.g.ty = ty; S.pending.pg = p.g; } last = { r: p.r, s }; for (const [m, b] of tags) { b.classList.toggle('on', m === p.r); b.classList.toggle('off', m !== p.r); } return true;
}
let last = null;
function away() { if (S.pending || S.phase !== 'pre') return; const sd = Math.sin(S.yaw) >= 0 ? 1 : -1, y = Math.atan2(sd * (FIELD_HALF + 7) - qbP.x, Math.max(9, S.los + 6 - qbP.z)); fire('normal', dirOf(y, .3), tagP(1)); }

/* ---------- pick a play: boxes in two rows, eight on the screen. One tap shows the play big, a second tap runs it. The game's own best fits for the down come first ---------- */
let pickKey = ''; const WHY = {};
const inGym = () => was === 'gym', at = () => inGym() ? PB.spot === 'custom' ? { down: PB.cDown, los: PB.cYard, marker: Math.min(100, PB.cYard + PB.cDist) } : PB.spot === 'redzone' ? { down: 1, los: 84, marker: 94 } : { down: 1, los: 20, marker: 30 } : S.mode === 'training' ? { down: 1, los: 25, marker: 35 } : S.mode === 'practice' && S.prac ? { down: S.prac.down, los: S.prac.los, marker: Math.min(100, S.prac.los + S.prac.dist) } : drive;
const pool = () => { const A0 = at(), L = suggestions(A0.down, Math.max(1, A0.marker - A0.los), A0.los).map(x => { if (x.p && x.why) WHY[x.p.id] = x.why; return x.p || x; }), ok = p => p && !p.custom && !p.hot && !p.variant && !p.keeper && !p.zr, A = [...L, ...PLAYS].filter((p, i, a) => ok(p) && a.indexOf(p) === i); return [...A.filter(p => !p.run && !p.rb), ...A.filter(p => p.run || p.rb)]; };
const down = () => { const a = at(), d = Math.max(1, Math.round(a.marker - a.los)); return ORD[a.down] + ' & ' + (a.marker >= 100 ? 'goal' : d); };
const WHAT = { Quick: 'Short and fast', Intermediate: 'Medium throws', Deep: 'Go long', 'Double move': 'Fake once, then go', Trick: 'Fool them' };
let MW = 160, MH = 60; /* the size of a box's picture, in points: it is drawn for exactly that size, with thick lines and no small print */
function mini(p) {
  const F = formOf(p), read = p.read || [], R = [], f1 = v => v.toFixed(1); let far = 12; for (const k of Object.keys(p.routes)) { const sp = F.pos[k]; if (!sp) continue; const o = routeLD(sp[0], sp[1], p.routes[k]); R.push([k, sp, o]); if (!o.def.block) for (const q of o.pts) far = Math.max(far, q[1]); }
  far = Math.min(24, far); const y0 = MH - 13, sx = (MW / 2 - 7) / 26, sy = (y0 - 7) / far, X = v => clamp(MW / 2 + v * sx, 6, MW - 6), Y = v => clamp(y0 - v * sy, 6, MH - 4); let s = '<svg viewBox="0 0 ' + f1(MW) + ' ' + f1(MH) + '" aria-hidden="true">';
  for (let d = 5; d < far; d += 5) s += '<path d="M0 ' + f1(Y(d)) + 'H' + f1(MW) + '" stroke="#fff" stroke-opacity=".09"/>'; s += '<path d="M0 ' + f1(y0) + 'H' + f1(MW) + '" stroke="#5aa0ff" stroke-width="1.5"/>';
  for (const l of [-4, -2, 0, 2, 4]) s += '<rect x="' + f1(MW / 2 + l * sx - 2.5) + '" y="' + f1(y0 - 1) + '" width="5" height="5" fill="#d5dbe4"/>';
  const head = (a, b, c) => { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), P = (r, g) => f1(b[0] + Math.cos(t + g) * r) + ',' + f1(b[1] + Math.sin(t + g) * r); return '<polygon points="' + P(5.5, 0) + ' ' + P(5.5, 2.35) + ' ' + P(5.5, -2.35) + '" fill="' + c + '"/>'; };
  const line = (P, c, dash) => { let i = P.length - 1; while (i > 1 && Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) < 1) i--; P = P.slice(0, i + 1); return '<polyline points="' + P.map(q => f1(q[0]) + ',' + f1(q[1])).join(' ') + '" fill="none" stroke="' + c + '" stroke-width="3" stroke-linejoin="round"' + (dash ? ' stroke-dasharray="5 3"' : '') + '/>' + head(P[P.length - 2], P[P.length - 1], c); };
  for (const [k, sp, o] of R) { const n = read.indexOf(k), c = o.def.block ? '#d5dbe4' : READ_COLORS[n < 0 ? 4 : n]; if (!o.def.block && o.pts.length > 1) s += line(o.pts.map(q => [X(q[0]), Y(q[1])]), c); s += '<circle cx="' + f1(X(sp[0])) + '" cy="' + f1(Y(sp[1])) + '" r="' + (o.def.block ? 3.6 : 5.4) + '" fill="' + c + '"/>'; }
  if (p.run) s += line([[X(0), Y(F.qb)], [X(p.lane || 0), y0], [X(p.lane || 0), Y(9)]], '#ffc83d', 1); return s + '</svg>';
}
const seen = new IntersectionObserver(L => L.forEach(x => { if (x.isIntersecting && !x.target._d) { x.target._d = 1; x.target.firstChild.innerHTML = mini(x.target._p); } }), { root: q('.row'), rootMargin: '500px 0px' }); /* a box's picture is drawn just before it scrolls in */
function call(p, flip) { PB.sel = p.id; if (inGym()) { PB.tdrill = 'practice'; renderPlaybook(); const b = document.getElementById('pbCall'); if (b) b.click(); return; } PB.flip = !!flip; callSelected(); }
/* the kinds of plays, one tab each: the boxes scroll up and down, a swipe to the side (or a tap on a name) goes to the next kind. The tab and the spot in it are remembered */
const isRun = p => !!(p.run || p.rb), byId = id => PLAYS.find(p => p.id === id), late = () => { const c = drive.cur && drive.cur.calls || []; return [...new Set([...c.map(x => x.id).reverse(), ...(S.callLog || []).slice().reverse(), ...SNAPS.slice(-60).reverse().map(x => x && x.p)])].map(byId).filter(p => p && !p.hot).slice(0, 25); };
const TABS = [['For you', () => true], ['Recent', null], ['\u2665', p => p.custom || favs.includes(p.id)], ['Quick', p => !isRun(p) && p.type === 'Quick'], ['Medium', p => !isRun(p) && p.type === 'Intermediate'], ['Deep', p => !isRun(p) && p.type === 'Deep'], ['Double moves', p => p.type === 'Double move'], ['Runs', isRun], ['Trick', p => p.type === 'Trick']]; let tab = 0, shown = [], spot = {}, wasKey = '', big = null, bigAt = 0; const TKEY = KEY.replace('phoneHud', 'phoneTab'); let last_ = ''; try { last_ = localStorage.getItem(TKEY) || ''; } catch (e) {}
function pick() {
  const key = was + S.mode + '/' + drive.plays + '/' + drive.drive + '/' + at().los + '/' + at().down; if (key === pickKey) return; pickKey = key; close(); if (key !== wasKey) { wasKey = key; delete spot['For you']; delete spot.Recent; } const top = pool(), all = [...top, ...PLAYS.filter(p => !p.hot && !p.keeper && !p.zr && !top.includes(p))]; /* every play is in here somewhere: the good ones for this down first */
  shown = TABS.map(([n, f], i) => [n, f ? (i ? all : top).filter(f) : late()]).filter(t => t[1].length || t[0] === '\u2665'); clockUp();
  q('.tabs').innerHTML = shown.map((t, i) => '<button type="button" data-t="' + i + '"' + (t[0] === '\u2665' ? ' aria-label="Favorites"' : '') + '>' + t[0] + '</button>').join(''); const two = !inGym() && PB.coachTwo ? PB.coachTwo.map(byId).filter(Boolean) : []; /* the coach's answers lead the first tab, and the one you picked is already open */
  if (two.length) { shown[0][1] = [...two, ...shown[0][1].filter(p => !two.includes(p))]; delete spot['For you']; const keep = last_; cards(0); last_ = keep; try { localStorage.setItem(TKEY, keep); } catch (e) {} const p = byId(PB.sel); enlarge(two.includes(p) ? p : two[0]); return; }
  cards(Math.max(0, shown.findIndex(t => t[0] === last_)));
}
let downWas = ''; function clockUp() { const h = E(down()) + (S.tm ? '<span style="color:#fff;margin-left:10px">' + fmtClock(S.tm.clock) + '</span>' : ''); if (inGym()) return; if (h !== downWas) q('#ppDown').innerHTML = downWas = h; }
function cards(i) {
  close(); tab = i; const row = q('.row'), [name, list] = shown[i]; last_ = name; try { if (localStorage.getItem(TKEY) !== name) localStorage.setItem(TKEY, name); } catch (e) {} seen.disconnect(); row.textContent = ''; [...q('.tabs').children].forEach((b, j) => { b.classList.toggle('on', j === i); if (j === i) { const t = q('.tabs'); t.scrollLeft = Math.max(0, b.offsetLeft - t.offsetLeft - 60); } });
  const fr = document.createDocumentFragment(), B = []; for (const p of list) { const b = document.createElement('button'), n = p.name.length; b.type = 'button'; if (favs.includes(p.id)) b.className = 'fav'; b.innerHTML = '<div></div><b' + (n > 23 ? ' class="xs"' : n > 19 ? ' class="s"' : '') + '>' + E(p.name) + '</b>'; b._p = p; b.onclick = () => { if (performance.now() - swiped < 400) return; enlarge(p); }; /* a tap only shows it on the right: the button there runs it */ fr.appendChild(b); B.push(b); }
  if (!list.length) { const n = document.createElement('div'); n.className = 'none'; n.textContent = 'No favorites yet. Open a play and tap the heart.'; fr.appendChild(n); } row.appendChild(fr); if (B[0]) { const r = B[0].firstChild.getBoundingClientRect(); if (r.width) { MW = r.width; MH = r.height; } } row.scrollTop = spot[name] || 0; for (const b of B) seen.observe(b); if (list[0]) enlarge(list[0]); /* the first one is the pick for this down: Play it is one tap away */
}
q('.row').addEventListener('scroll', () => { if (shown[tab]) spot[shown[tab][0]] = q('.row').scrollTop; }, { passive: true });
addEventListener('resize', () => { if (was === 'pick' || was === 'gym') setTimeout(() => { if ((was === 'pick' || was === 'gym') && shown[tab]) { const b = big; cards(tab); if (b) { enlarge(b.p); if (b.flip) q('#ppFlip').click(); } } }, 120); });
q('.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { e.stopPropagation(); cards(+b.dataset.t); } });
/* where the ball starts in practice: the gym's own choices, behind one button */
const SPOTS = { punt: 'After a punt', redzone: 'Red zone' }; let whereWas = ''; function where() { const t = 'Start: ' + (SPOTS[PB.spot] || (PB.spot === 'custom' ? yardText(PB.cYard) + ', ' + ORD[PB.cDown] + ' & ' + PB.cDist : 'After a punt')); if (t !== whereWas) q('#ppWhere').textContent = whereWas = t; if (q('#ppDown').innerHTML) q('#ppDown').innerHTML = ''; }
function spots() { const e = q('#ppSpot'); if (!SPOTS[PB.spot] && PB.spot !== 'custom') PB.spot = 'punt'; e.innerHTML = '<div class="bx">' + spotControlsHTML().replace(/<p [^]*?<\/p>/g, '') + '<button type="button" class="gd cut" data-ok>Done</button></div>'; bindSpot(e); const again = () => { where(); spots(); }; e.querySelectorAll('[data-spot],[data-down]').forEach(b => { const f = b.onclick; b.onclick = () => { f(); again(); }; }); const y = e.querySelector('#spYard'), d = e.querySelector('#spDist'); if (y) { const f = y.oninput; y.onchange = where; y.oninput = () => { f(); where(); }; } if (d) d.onchange = () => { PB.cDist = +d.value; again(); }; }
q('#ppWhere').onclick = () => { const e = q('#ppSpot'); if (e.hidden) spots(); show('#ppSpot', e.hidden); }; q('#ppSpot').onclick = e => { if (e.target === e.currentTarget || e.target.closest('[data-ok]')) { show('#ppSpot', false); pickKey = ''; } };
/* the bar on the right: the play you're on, and the button that runs it. No second page */
function enlarge(p) {
  if (!big) bigAt = performance.now(); if (!big || big.p !== p) big = { p, flip: false }; const R = q('#ppBigR'), P = q('#ppBigP'); show('#ppBig', true); for (const b of q('.row').children) b.classList.toggle('sel', b._p === p);  P.classList.toggle('flip', big.flip);
  R.querySelector('.h').textContent = p.name; R.querySelector('.rd').innerHTML = isRun(p) ? '<span>Run it yourself</span>' : (p.read || []).map((k, i) => '<span><i style="background:' + READ_COLORS[i] + '">' + (i + 1) + '</i>' + E(resolveRoute(p.routes[k]).def.name) + '</span>').join(''); R.querySelector('p').textContent = WHY[p.id] || WHAT[p.type] || ''; q('#ppFav').classList.toggle('on', favs.includes(p.id)); { const w = MW, h = MH, r = P.getBoundingClientRect(); MW = r.width || 272; MH = r.height || 100; P.innerHTML = mini(p); MW = w; MH = h; } /* the same picture as in the box, only bigger; last, because the words decide how much room is left */
}
function close() { if (!big) return; big = null; show('#ppBig', false); }
const go = () => { if (big && performance.now() - bigAt > 300 && performance.now() - swiped > 400) call(big.p, big.flip); };
q('#ppCall').onclick = go; q('#ppFlip').onclick = () => { big.flip = !big.flip; enlarge(big.p); };
q('#ppFav').onclick = () => { toggleFav(big.p.id); const on = favs.includes(big.p.id); q('#ppFav').classList.toggle('on', on); for (const b of q('.row').children) if (b._p === big.p) b.classList.toggle('fav', on); const h = shown.find(t => t[0] === '\u2665'); if (h) h[1] = PLAYS.filter(TABS[2][1]); };
let sw = null, swiped = 0; const sideways = (el, f) => { el.addEventListener('touchstart', e => { const t = e.touches[0]; sw = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }, { passive: true }); el.addEventListener('touchend', e => { if (!sw) return; const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y; sw = null; if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return; swiped = performance.now(); f(dx < 0 ? 1 : -1); }, { passive: true }); };
sideways(q('.row'), d => { const n = tab + d; if (n >= 0 && n < shown.length) cards(n); });

/* ---------- a number over every receiver; the one the pass would go to lights up ---------- */
const V3 = new THREE.Vector3(), tags = new Map(); let lookT = 0;
function drawTags(on) {
  const men = on ? S.recA.filter(r => r.active !== false && !r.block) : []; for (const [r, b] of tags) if (!men.includes(r)) { b.remove(); tags.delete(r); }
  if (!men.length) return; camera.updateMatrixWorld(); const W = innerWidth, H = innerHeight, lo = BX.l + 24, hi = BX.r - 24, P = [];
  men.forEach((r, i) => { let b = tags.get(r); const n = r.readNum || i + 1; if (!b) { b = document.createElement('div'); b.className = 'tag'; b.style.setProperty('--c', COL[(n - 1) % 5]); b.textContent = n; q('#ppTags').appendChild(b); tags.set(r, b); }
    V3.set(r.x, 2.35, r.z).project(camera); const back = V3.z > 1, x = (V3.x + 1) / 2 * W, side = back ? (V3.x > 0 ? lo : hi) : x; P.push({ b, x: Math.min(hi, Math.max(lo, side)), y: back ? H * .4 : Math.min(H - 60, Math.max(74, (1 - V3.y) / 2 * H - 20)) }); });
  for (const k of ['pl', 'pr', 'stick', 'edgeL', 'edgeR']) { if (els[k].classList.contains('off')) continue; const c = POS[k], cx = c.x + c.w / 2, cy = c.y + c.h / 2, R = c.w / 2 + 8; /* a receiver behind a button: the button clears out of his way, only its outline stays */
    els[k].classList.toggle('thru', men.some(r => [.4, 1.1, 1.9].some(y => { V3.set(r.x, y, r.z).project(camera); return V3.z < 1 && Math.hypot((V3.x + 1) / 2 * W - cx, (1 - V3.y) / 2 * H - cy) < R; }))); }
  P.sort((a, b) => a.x - b.x); for (let k = 0; k < 4; k++) { for (let i = 1; i < P.length; i++) { const d = 40 - (P[i].x - P[i - 1].x); if (d > 0 && Math.abs(P[i].y - P[i - 1].y) < 40) { P[i - 1].x -= d / 2; P[i].x += d / 2; } } for (const p of P) p.x = Math.min(hi, Math.max(lo, p.x)); } /* two men side by side: the numbers slide apart */
  for (let i = P.length - 2; i >= 0; i--) if (P[i + 1].x - P[i].x < 38 && Math.abs(P[i].y - P[i + 1].y) < 38) P[i].x = P[i + 1].x - 38; for (let i = 1; i < P.length; i++) if (P[i].x - P[i - 1].x < 38 && Math.abs(P[i].y - P[i - 1].y) < 38 && P[i].x < W / 2) P[i].x = P[i - 1].x + 38; /* against an edge there is only one way to go */ for (const p of P) for (const k of ['pl', 'pr', 'edgeL', 'edgeR']) { const c = POS[k]; if (els[k].classList.contains('off') || p.y + 24 < c.y || p.y - 24 > c.y + c.h || p.x + 24 < c.x || p.x - 24 > c.x + c.w) continue; p.x = c.x + c.w / 2 < W / 2 ? c.x + c.w + 28 : c.x - 28; } /* never under a button */
  for (const p of P) p.b.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
}
function lit(now) { if (now - lookT < 90 || S.pending || S.phase !== 'pre') return; lookT = now; const g = target(eyeDir(), handPos()).r; for (const [m, b] of tags) b.classList.toggle('on', m === g); }

/* ---------- what happened ---------- */
let resFor = null;
function result() {
  const r = S.result; if (!r || resFor === r) return; resFor = r; const k = r.kind, y = Math.abs(r.yds || 0), yd = y + (y === 1 ? ' yard' : ' yards'), bad = /int|fumble|sack|inc/.test(k);
  const big = k === 'td' ? 'Touchdown' : k === 'int' ? 'Picked off' : k === 'fumble' ? 'Fumble' : k === 'sack' ? 'Sacked' : k === 'inc' ? 'Incomplete' : r.yds < 0 ? 'Lost ' + y : r.yds === 0 ? 'No gain' : yd, card = document.getElementById('resultCard'), t = c => { const e = card && card.querySelector(c); return e ? e.textContent.trim() : ''; };
  const o = r.outcome || {}, over = !!o.report; q('#ppRes').classList.toggle('bad', bad); q('#ppRes .big').textContent = big; q('#ppRes .big').classList.toggle('lng', big.length > 8); q('#ppRes .h').textContent = over ? o.head && o.head.toLowerCase() !== big.toLowerCase() ? o.head : 'Drive over' : o.head && o.head.toLowerCase() !== big.toLowerCase() ? o.head : down(); q('#ppRes p').textContent = t('.verdict') || (r.grade && r.grade.text) || o.note || ''; { const b = document.getElementById('rNext'), c = b && b.cloneNode(true); if (c) c.querySelectorAll('kbd').forEach(x => x.remove()); q('#ppNext').textContent = over && !S.game ? window.FRIEND ? FRIEND.next : 'New drive' : c && S.mode !== 'drive' || S.game && c ? c.textContent.trim().replace('Drive recap', 'Next') : 'Next play'; if (typeof LOCK !== 'undefined' && LOCK) q('#ppNext').textContent = 'Run it again'; }
  up = null; if (THUMB && S.mode === 'drive' && !over && q('#ppNext').textContent === 'Next play') { try { up = nextUp(); } catch (e) {} } if (up) q('#ppNext').insertAdjacentHTML('beforeend', '<small>' + E(up.name) + '</small>'); show('#ppPickB', !!up);
}
/* One tap from the whistle to the next snap: Next play lines you up in the best play for this down that you have not run in the last few. Pick a play opens all of them, and Other play at the line still does too */
let up = null;
const nextUp = () => { const old = late().slice(0, 4), L = pool(), n = at(), short = n.marker - n.los <= 2; return (short ? L : L.filter(p => !isRun(p))).find(p => !old.includes(p) && p.type !== 'Trick') || L[0] || null; };

/* ---------- the score and the clock ---------- */
const HTML = {}; const put = (k, h) => { if (HTML[k] !== h) { HTML[k] = h; els[k].innerHTML = h; } };
/* the game's extra calls: time-out and spike when the clock is on, field goal and punt when you can kick */
const SIT = { to: () => tmTimeout(), sp: () => { S.recapPend = null; tmSpike(); }, fg: () => kickFG(), pu: () => punt() }; let sitKey = '';
function situation(s) {
  const T = S.tm, L = []; if ((s === 'set' || s === 'pick') && S.state === 'presnap' && !held) { if (T && !T.over && T.run) { if (T.to) L.push(['to', 'Time-out', T.to + ' left']); L.push(['sp', 'Spike it', 'costs a down']); } if (S.game && canKick()) { const d = Math.round(fgDist()); if (d <= 66) L.push(['fg', 'Field goal', d + ' yards']); if (drive.down === 4) L.push(['pu', 'Punt', '']); } }
  const k = s + L.join(); if (k === sitKey) return; sitKey = k; const e = q('#ppSit'); e.hidden = !L.length; e.className = s; e.innerHTML = L.map(x => '<button type="button" class="dk cut" data-s="' + x[0] + '"><b>' + x[1] + '</b>' + (x[2] ? '<small>' + x[2] + '</small>' : '') + '</button>').join('');
}
q('#ppSit').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { e.stopPropagation(); SIT[b.dataset.s](); pickKey = ''; sitKey = ''; } });
function drill() { /* training: the last throw, or the score and the throws left */
  if (isArcade()) { const A = S.arc; return A ? '<em>' + A.score + ' pts</em><span>' + (A.left ? A.left + (A.left === 1 ? ' throw left' : ' throws left') : A.best ? 'New best' : 'Round over') + '</span>' : ''; }
  if (S.drill === 'open') { const L = S.openLog[0]; return '<em>Open field</em><span>' + (L ? Math.round(L.dist) + ' yards, ' + L.hang.toFixed(1) + ' s' : 'Throw anywhere') + '</span>'; } return '<em>Route drill</em><span>' + E((ROUTES[S.drillRoute] || {}).name || '') + '</span>'; }
function chips() { const T = S.tm; put('score', S.mode === 'training' ? drill() : S.mode === 'highlight' && CH() ? '<em>Goal</em><span>' + E(goalShort(CH())) + '</span>' : S.mode === 'practice' ? '<em>Practice</em><span>' + E((curPlay() || {}).name || '') + '</span>' : S.mode === 'drive' || S.game ? '<em>' + E(down()) + '</em><small>' + E(yardText(S.los)) + '</small>' + (S.game ? '<span>' + S.game.me + '-' + S.game.cpu + '</span>' : '<span>' + drive.points + ' pts</span>') : ''); put('clock', T ? '<span>' + fmtClock(T.clock) + '</span>' : ''); }

/* ---------- which screen is up ---------- */
let held = false, count = 0;
const BOARDS = ['gameDlg'];
const vis = i => { const e = document.getElementById(i); return !!e && !e.hidden; };
const quiet = () => !document.getElementById('app').classList.contains('cerem') /* a flyover: no hidden Hike under the thumb */ && !vis('recap') && !vis('tmEnd') && !BOARDS.some(vis) && !(typeof TW !== 'undefined' && TW.on) && WIDE && !(typeof drawerKind !== 'undefined' && drawerKind) && !(typeof HE !== 'undefined' && HE.open) && !(window.PHONEHUD && PHONEHUD.open);
const gym = () => { const m = typeof HLW !== 'undefined' && HLW.rm; return !!m && m.k === 'training' && TW.ph === 'room' && m.el.classList.contains('st') && m.el.dataset.st === 'practice' && WIDE && !(typeof drawerKind !== 'undefined' && drawerKind); }; /* the gym's Play practice: the same small boxes as in a game */
const rails = () => isArcade() && !!S.arc && !!S.arc.moving; /* moving targets: they run a play you pick */
const mine = () => ['drive', 'practice', 'highlight', 'training'].includes(S.mode);
function screen() { /* the controls are for every mode; the play cards and the result are for Drive */
  if (gym()) return 'gym'; if (!quiet()) return ''; if (PB.open) return mine() && (S.mode === 'drive' || S.mode === 'practice' || rails()) && PB.ctx === 'call' ? document.querySelector('#playbook.leaving') ? 'wait' : 'pick' : ''; if (S.state === 'live' || S.state === 'dead') return 'live'; if (!mine()) return ''; return S.state === 'presnap' || S.state === 'snapping' ? 'set' : S.state === 'result' ? 'res' : '';
}
function hold(on) { if (on && held && count) { clearInterval(count); count = 0; q('#ppHold').classList.remove('cnt'); q('#ppHold .big').textContent = 'Paused'; return; } /* left the app while it counted 3, 2, 1: stop there */ if (on === held) return; held = on; clearInterval(count); count = 0; if (on) { stickOff(); AIM.clear(); armIn(); S.paused = true; q('#ppHold').classList.remove('cnt'); q('#ppHold .big').textContent = 'Paused'; } else S.paused = false; }
function goOn() { let n = 3; const b = q('#ppHold .big'); q('#ppHold').classList.add('cnt'); b.textContent = n; clearInterval(count); count = setInterval(() => { if (--n) b.textContent = n; else hold(false); }, 450); } /* a moment to get your thumbs back */
document.addEventListener('visibilitychange', () => { if (document.hidden && S.state === 'live') hold(true); }); addEventListener('pagehide', () => { if (S.state === 'live') hold(true); }); /* a call, another app, the lock button */
let quick = false, was = '', mode = '', T0 = performance.now();
function tick(now) {
  requestAnimationFrame(tick); const s = screen(), dt = Math.min(.05, (now - T0) / 1000); T0 = now;
  if (s !== was) { was = s; root.classList.toggle('pp', !!s && s !== 'gym'); root.classList.toggle('ppGym', s === 'gym'); if (s === 'gym') ui.style.setProperty('opacity', '1', 'important'); else ui.style.removeProperty('opacity'); ui.hidden = !s; show('#ppPick', s === 'pick' || s === 'gym'); show('#ppWhere', s === 'gym'); show('#ppFlip', s !== 'gym'); show('#ppSpot', false); q('#ppMenu').textContent = s === 'gym' ? 'Back' : 'Leave'; if (s === 'gym') { pickKey = downWas = ''; where(); } show('#ppGo', s === 'set'); show('#ppOther', s === 'set'); show('#ppRes', s === 'res'); show('#ppAgain', s === 'res'); show('#ppField', s === 'live' || s === 'set'); show('#ppHud', s === 'live' || s === 'set'); show('#ppStop', s === 'live' || s === 'set'); mode = ''; if (s !== 'live') { stickOff(); AIM.clear(); armIn(); } if (s === 'live') { liveAt = performance.now(); tap1 = null; last = null; for (const b of tags.values()) b.classList.remove('off', 'on'); } if (s === 'pick') pickKey = ''; for (const r of [...receivers, qbP]) for (const t of [r.label, r.posTag]) if (t) t.traverse(o => o.layers.set(s && s !== 'gym' ? 7 : 0)); } /* the big numbers replace the small ones at their feet */
  if (S.state === 'live' && !TW.on && !WIDE) hold(true); if (!s) { if (tags.size) drawTags(false); if (held && S.state === 'live') S.paused = true; return; }
  hpDraw(); if (THUMB && STK.id != null && BX) thumb(STK.x, STK.y); if (STK.lock && S.state !== 'live') stickOff(); if (!BX) layout(); show('#ppHold', held); if (S.state === 'live') S.paused = held; else if (held && s !== 'set') { hold(false); S.paused = false; } /* paused in the blink after the whistle: the game goes on by itself, there is nothing left to hold */
  if (s === 'live' && !S.locked) requestLock();
  if (want && (s === 'pick' || s === 'set' && S.state === 'presnap')) { const w = want; want = 0; if (s === 'set' && now - w < 4000) { openPlaybook('call'); return; } }
  situation(s); if (s === 'gym') { pick(); return; } if (s === 'pick') { if (quick) { quick = false; line = null; call(pool()[0]); return; } if (line) { const p = line; line = null; if (performance.now() - lineAt < 2500 && !PB.coachTwo) { call(p); return; } } pick(); clockUp(); return; } if (s === 'res') { result(); return; }
  const set = s === 'set' && S.state === 'presnap', run = carrying(), m = s === 'set' ? 'set' : run ? 'run' : 'pass'; show('#ppGo', set && !held); show('#ppRound', !held && isArcade() && !!S.arc && !S.arc.left && !S.ball); show('#ppOther', set && !held); { const t = S.mode === 'drive' || S.mode === 'practice' || rails() ? 'Other play' : 'Leave', b = q('#ppOther'); if (set) { const n = t === 'Other play' && (curPlay() || {}).name || '', g = q('#ppGo'), w = (S.presnapView === 'eye' ? 'Hike' : 'QB view') + (n ? '<small>' + E(n) + '</small>' : ''); if (g._n !== w) g.innerHTML = g._n = w; } if (b.textContent !== t) b.textContent = t; } show('#ppStop', !held);
  const cool = run ? !runMoveOK() || S.t < S.mvReady : !!S.pending || S.phase !== 'pre' || S.state !== 'live', key = m + cool + held;
  if (key !== mode) { mode = key; for (const k in ITEMS) { const d = ITEMS[k], L = LAY.it[k], e = els[k], on = L.on && !held && (d.info || d.all || (m !== 'set' && (d.both || k === 'stick' || (run ? d.run : d.pass)))); e.classList.toggle('off', !on); if (d.info || d.all || k === 'stick') continue; e.classList.toggle('cool', cool); if (d.both && e._r !== run) { e._r = run; e.classList.toggle('run', run); e.innerHTML = run ? d.side < 0 ? CUT : FLIP(CUT) : BALL; } } }
  chips(); for (const k of ['clock', 'score']) if (!HTML[k] && !els[k].classList.contains('off')) els[k].classList.add('off');
  if (run && STK.id != null && STK.s && !held && runner() && !S.qbMove) S.yaw = angDiff(S.yaw - STK.s * 1.5 * dt, 0); /* running: the stick also turns you, so one thumb is enough */
  const hot = !held && (s === 'set' || S.state === 'live' && !run && (S.phase === 'pre' || !!S.pending)); drawTags(hot); if (hot && s === 'live') lit(now);
}
q('#ppMenu').onclick = () => inGym() ? HLW.rm.r.esc() : leaveToMenu(); q('#ppStop').onclick = () => hold(true); q('#ppOn').onclick = () => S.state === 'live' ? goOn() : hold(false); q('#ppQuit').onclick = () => { if (S.state !== 'live') hold(false); leaveToMenu(); }; { const P = document.getElementById('ldP'), T = document.getElementById('ldT'); if (T && P) new MutationObserver(() => { if (S.game && S.game.season && !S.game.over && /come back to it/.test(P.textContent)) P.textContent = 'This game is saved. Season has a button to pick it up again. The play you are in does not count.'; }).observe(P, { childList: true, characterData: true, subtree: true }); } /* in a play it stays paused under the question */ { const g = document.getElementById('ldGo'); if (g) g.addEventListener('click', () => hold(false), true); } q('#ppLay').onclick = () => PHONEHUD.show();
q('#ppRound').onclick = () => { disposeChildren(markerGroup); S.openLog = []; arcSetup(); };
q('#ppGo').addEventListener('pointerdown', e => { e.preventDefault(); if (THUMB) { try { field.setPointerCapture(e.pointerId); } catch (err) {} const x = e.clientX, y = e.clientY; q('#ppGo').classList.add('hit'); AIM.set(e.pointerId, { x, y, x0: x, y0: y, soft: 'go', t: e.timeStamp, pts: [[x, y]], yaw: 0, pit: 0 }); return; } hike(); }); for (const t of ['touchstart', 'touchend']) q('#ppGo').addEventListener(t, e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); /* no pretend mouse click after the tap */ /* try page: Hike is big and right under the thumb too, so a drag from it looks around */
q('#ppOther').onclick = () => S.mode === 'drive' || S.mode === 'practice' || rails() ? openPlaybook('call') : leaveToMenu(); q('#ppAgain').onclick = () => openReplay(S.lastEntry);
const onward = p => { if (S.state !== 'result') return; S.recapPend = null; line = p; lineAt = performance.now(); rcNext(); }; let line = null, lineAt = 0, want = 0; /* want: Pick a play was tapped, so the picker opens even when the setting that opens it after each play is off */ q('#ppNext').onclick = () => onward(up); q('#ppPickB').onclick = () => { onward(null); want = performance.now(); };
requestAnimationFrame(tick);
window.PHONEPLAY = { TURN, enlarge, quick() { quick = true; if (PB.spot === '2min' || PB.spot === 'game') PB.spot = 'punt'; /* Play now is a plain drive: a clock only runs when you pick a game with one */ hlwPick(HLW_I.drive, 'drive'); if (!TW.on && PB.open && PB.ctx === 'menu') { const b = document.getElementById('pbStart'); if (b) b.click(); } /* the Drive door opens a page with choices: Play now goes straight past it */ }, screen, pass, plan, press, move, gesture, ITEMS, LAY, POS, els, icons: { BALL, CUT, FLIP }, save, fresh, layout, box, place, open, hits, others, call, pool, get held() { return held; }, get last() { return last; }, redraw() { mode = ''; BX = null; } };
})();
