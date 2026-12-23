/* PHONE, PART 4: THE APP (the phone page of the real game, phone/). Two things for the copy on your Home Screen.
   1. In Safari on an iPhone: a small tip on how to add it, closed with one tap and then gone for good (pocketreads.phoneTip).
   2. "Bring my stats": the app on the Home Screen keeps its own saves, so it starts empty. You pick the My stats file you saved on another computer and the game's own Load a file adds it to what is here.
   Runs only on touch phones, on top of phone.js. */
(function () {
'use strict';
if (!window.PHONE || !/\/phone\//.test(location.pathname)) return;
const root = document.documentElement, KEY = 'pocketreads.phoneTip', ios = /iPhone|iPod/.test(navigator.userAgent), safari = ios && !/CriOS|FxiOS|EdgiOS|GSA\//.test(navigator.userAgent);
const app = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const E = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cut = n => 'clip-path:polygon(' + n + 'px 0,100% 0,100% calc(100% - ' + n + 'px),calc(100% - ' + n + 'px) 100%,0 100%,0 ' + n + 'px)';
const st = document.createElement('style'); st.textContent = `
#phApp{position:fixed;left:50%;bottom:calc(var(--gb) + 4px);transform:translateX(-50%);z-index:70;display:flex;align-items:center;gap:16px;background:#0b0e15;color:#fff;padding:8px 8px 8px 20px;${cut(12)};font:600 18px/1.25 var(--body);white-space:nowrap}
#phApp[hidden],#phBring[hidden]{display:none}#phApp b{color:#ffc94a;font-weight:700}#phApp svg{width:20px;height:24px;vertical-align:-5px;margin:0 3px}
#phApp button{all:unset;box-sizing:border-box;width:44px;height:44px;display:grid;place-items:center;font:700 26px/1 var(--body);background:#1d2230;cursor:pointer}
#phBring{position:fixed;inset:0;z-index:2147480000;background:rgba(5,7,13,.97);color:#fff;display:flex;align-items:center;justify-content:center;gap:44px;padding:var(--gt) var(--gr) var(--gb) var(--gl)}
#phBring .a{max-width:470px}#phBring h2{font:italic 800 56px/.92 var(--display);text-transform:uppercase;margin:0 0 14px}#phBring p{font:500 20px/1.35 var(--body);color:#d5d9e3;margin:0 0 8px}
#phBring .b{display:grid;gap:12px;width:280px;flex:none}#phBring button{all:unset;box-sizing:border-box;cursor:pointer;height:64px;padding:0 20px;display:grid;place-items:center;text-align:center;font:italic 800 28px/1 var(--display);text-transform:uppercase;background:#1d2230;${cut(12)}}#phBring button.g{background:#d9a941;color:#14110a;height:84px;font-size:36px}#phBring button:disabled{opacity:.4}
html.ph #hlRoom.clips.sm .hlrC-top h1{visibility:hidden}
`; document.head.appendChild(st);

/* ---------- 1. the tip ---------- */
const SHARE = '<svg viewBox="0 0 20 24" fill="none" stroke="#ffc94a" stroke-width="2" stroke-linecap="square"><path d="M6 9H3v13h14V9h-3M10 15V2M6 5.5L10 1.8l4 3.7"/></svg>';
let seen = false; try { seen = !!localStorage.getItem(KEY); } catch (e) {}
if (safari && !app() && !seen) {
  const t = document.createElement('div'); t.id = 'phApp'; t.hidden = true; t.innerHTML = '<span>Full screen: tap <b>&bull;&bull;&bull;</b>, Share' + SHARE + 'then <b>Add to Home Screen</b></span><button type="button" aria-label="Close">&times;</button>'; document.body.appendChild(t);
  t.querySelector('button').onclick = e => { e.stopPropagation(); clearInterval(iv); t.remove(); try { localStorage.setItem(KEY, '1'); } catch (x) {} };
  const iv = setInterval(() => { t.hidden = !(TW.on && TW.ph === 'idle' && innerWidth > innerHeight && document.getElementById('phBring').hidden) || !!document.querySelector('#phMenu:not([hidden])'); }, 400);
}

/* ---------- 2. bring my stats ---------- */
const P = document.createElement('div'); P.id = 'phBring'; P.hidden = true; document.body.appendChild(P);
const say = (h, ps, go) => { P.innerHTML = '<div class="a"><h2>' + h + '</h2>' + ps.map(x => '<p>' + E(x) + '</p>').join('') + '</div><div class="b">' + (go ? '<button type="button" class="g" data-a="pick">Pick the file</button><button type="button" data-a="x">Not now</button>' : '') + '</div>'; };
function open() { P.hidden = false; say('Bring my stats', app() || !ios ? ['On your computer: open the game, then Settings, My stats, Save to a file. Send that file to this phone.', 'Then pick it here. Your throws, season, plays and clips all come over.'] : ['You\'re in Safari. The app on your Home Screen keeps its own stats, so add it there first and do this in the app.'], true); }
function take(file) { return file.text().then(t => { P.hidden = true; svAsk(t); }).catch(e => { console.error(e); say('Didn\'t work', ['Nothing was changed. Try it once more.'], true); }); }
function pick() { const i = document.createElement('input'); i.type = 'file'; i.id = 'phFile'; i.accept = '.json,application/json'; i.style.display = 'none'; document.body.appendChild(i); i.onchange = () => { const f = i.files && i.files[0]; i.remove(); if (f) take(f); }; i.click(); }
P.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'x') P.hidden = true; else pick(); });
['pointerdown', 'touchstart'].forEach(k => P.addEventListener(k, e => e.stopPropagation()));
/* the ways in: the Menu in the locker room, and Load a file in Settings */
setInterval(() => { const m = document.getElementById('phMenu'); if (!m || m.querySelector('[data-app]')) return; const b = document.createElement('button'); b.type = 'button'; b.dataset.app = '1'; b.textContent = 'Bring my stats'; b.onclick = e => { e.stopPropagation(); m.hidden = true; open(); }; m.appendChild(b); }, 500);
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#sSvLoad')) { e.stopPropagation(); e.preventDefault(); open(); } }, true);
window.PHONEAPP = { open, take };
})();
