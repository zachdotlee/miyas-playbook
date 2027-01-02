/* ===== THE LOCKER ROOM ON A PHONE. One separate file, loaded after the page's own scripts. It does nothing at all unless the screen is a touch phone, so a computer never sees any of it.
   Swipe left and right (or turn the phone) to look around, tap a place to walk in. Every room is laid out again for the phone, sideways, clear of the cutout and the rounded corners.
   It changes no room and no save: it adds the class "ph" to <html> (plus "phL" sideways) and its own styles; held upright it only asks to be turned, and wraps four functions of the start screen by name. ===== */
(function () {
'use strict';
const mq = q => { try { return matchMedia(q).matches; } catch (e) { return false; } };
if (!(mq('(pointer:coarse)') && mq('(hover:none)') && Math.min(screen.width, screen.height, innerWidth, innerHeight) <= 520)) return;
if (typeof HLW === 'undefined' || typeof TW === 'undefined') return;
const root = document.documentElement, $id = i => document.getElementById(i);
const side = () => { const L = innerWidth > innerHeight; root.classList.add('ph'); root.classList.toggle('phL', L); let t = $id('phTurnMe'); if (!t && document.body) { t = document.createElement('div'); t.id = 'phTurnMe'; t.innerHTML = '<i></i><b>Turn your phone</b><span>Nothing happens? Turn off the rotation lock in Control Center.</span>'; document.body.appendChild(t); } if (t) t.hidden = L; };
side(); addEventListener('resize', side);
/* Turning an iPhone sends its one "new size" message half way through the turn, with a height that is not the final one. The 3D picture was then drawn for that shape and pulled wide to fill the screen, in the locker room and in plays. So the real size is looked at a few times a second, and when the picture doesn't match it everything is told the new size again */
{ const sz = new THREE.Vector2(), look2 = () => { if (document.hidden || typeof app === 'undefined' || !app) return; const w = app.clientWidth, h = app.clientHeight; if (w < 50 || h < 50) return; renderer.getSize(sz); if (Math.abs(sz.x - w) > 1 || Math.abs(sz.y - h) > 1) dispatchEvent(new Event('resize')); }; setInterval(look2, 250); addEventListener('orientationchange', () => { for (const t of [80, 400, 900]) setTimeout(look2, t); }); addEventListener('pageshow', look2); }
/* the scenery sign hangs over the Drive door: on a phone the row of buttons is right there, so it never goes higher than just under them */
if (typeof twFrame === 'function') { const tf = twFrame; twFrame = function () { const r = tf.apply(this, arguments), e = TW.on && $id('hlsc'), t = e && !e.classList.contains('off') && $id('phTop'), m = t && /translate\((-?[\d.]+)px, ?(-?[\d.]+)px\) scale\(([\d.]+)\)/.exec(e.style.transform); if (m) { const k = +m[3], y = t.offsetTop + t.offsetHeight + 7 - e.offsetHeight * (1 - k) / 2; if (+m[2] < y) e.style.transform = 'translate(' + m[1] + 'px,' + y.toFixed(1) + 'px) scale(' + m[3] + ')'; } return r; }; }
/* Safari with its bars showing: the page is exactly the part you can see (--vh; 100vh is taller than that there), and it never scrolls, bounces or zooms under your thumbs. Lists that scroll still do */
{ const fit = () => { root.style.setProperty('--vh', innerHeight + 'px'); if (scrollX || scrollY) scrollTo(0, 0); }; fit(); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 350)); addEventListener('scroll', () => { if ((scrollX || scrollY) && !/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '')) scrollTo(0, 0); });
  ['gesturestart', 'gesturechange', 'dblclick'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
  const rolls = e => { for (let x = e; x && x !== document.body && x.nodeType === 1; x = x.parentElement) { if (x.type === 'range' || x.tagName === 'SELECT') return true; const s = getComputedStyle(x); if (/auto|scroll/.test(s.overflowY) && x.scrollHeight > x.clientHeight + 1 || /auto|scroll/.test(s.overflowX) && x.scrollWidth > x.clientWidth + 1) return true; } return false; };
  let ok = false; document.addEventListener('touchstart', e => { ok = e.touches.length === 1 && rolls(e.target); }, { passive: true, capture: true }); document.addEventListener('touchmove', e => { if (!ok && e.cancelable) e.preventDefault(); }, { passive: false }); }

/* ---------- styles ---------- */
const BTN = 'border:1px solid rgba(255,255,255,.34);background:rgba(7,8,12,.86);color:#fff;border-radius:0;font:italic 800 18px/1 var(--display);letter-spacing:.03em;text-transform:uppercase';
const CSS = `
html.ph{--sl:env(safe-area-inset-left,0px);--sr:env(safe-area-inset-right,0px);--st:env(safe-area-inset-top,0px);--sb:env(safe-area-inset-bottom,0px);--gl:max(14px,var(--sl));--gr:max(14px,var(--sr));--gt:max(8px,var(--st));--gb:max(10px,var(--sb));--hh:calc(var(--gt) + 52px);overscroll-behavior:none}
html.ph,html.ph body{touch-action:manipulation}html.ph body{position:fixed;inset:0;width:100%;height:auto;overscroll-behavior:none;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%}
html.ph #twUI{touch-action:none}
html.ph #twUI .hlnb{min-width:22px;height:22px;padding:0 6px;font-size:14px;line-height:22px;box-shadow:0 0 0 2px rgba(10,13,20,.9)}
html.ph #hlRoom{touch-action:auto}
/* the main room */
html.ph #twUI :is(.hl-top,.hl-sw,.hl-ar,.tw-hint,.tw-test){display:none!important}
html.ph #app.twon #funWelcome,html.ph #app.twon~#funWelcome{display:none!important}
#phTop{position:absolute;right:var(--gr);top:var(--gt);z-index:5;display:flex;gap:8px;transition:opacity .2s}
#phTop button{${BTN};height:44px;min-width:44px;padding:0 14px;clip-path:polygon(9px 0,100% 0,100% 100%,0 100%,0 9px)}
html.ph #leaveDlg .ld-card{width:min(540px,calc(100% - var(--gl) - var(--gr)));padding:24px 26px;border:0;border-radius:0;background:#0b0e15!important;clip-path:polygon(16px 0,100% 0,100% calc(100% - 16px),calc(100% - 16px) 100%,0 100%,0 16px)}html.ph #leaveDlg{backdrop-filter:none;background:rgba(6,7,11,.8)}html.ph #leaveDlg b{font-size:40px;line-height:1}html.ph #leaveDlg p{font-size:19px;color:#cfd4df;margin:10px 0 20px}html.ph #leaveDlg kbd{display:none}
html.ph #leaveDlg .ld-b{display:grid;grid-template-columns:1fr 1fr;gap:12px}html.ph #leaveDlg .ld-b .btn{height:60px;border:0;border-radius:0;font:italic 800 26px/1 var(--display);text-transform:uppercase;justify-content:center;background:#d9a941;color:#14110a;clip-path:polygon(11px 0,100% 0,100% calc(100% - 11px),calc(100% - 11px) 100%,0 100%,0 11px)}html.ph #leaveDlg .ld-b .btn.danger{background:#1d2230;color:#fff}
#phTop #phGo{background:var(--gold);color:#14171f;border-color:var(--gold);padding:0 20px}
#phTop button.on{background:var(--gold);color:#14171f;border-color:var(--gold)}
#phDots{position:absolute;left:50%;transform:translateX(-50%);top:calc(var(--hh) + 6px);z-index:5;display:flex;transition:opacity .2s;background:#070a12;padding:0 10px;clip-path:polygon(9px 0,100% 0,calc(100% - 9px) 100%,0 100%)}
#phDots button{border:0;background:none;width:34px;height:38px;padding:0;display:grid;place-items:center}
#phDots i{display:block;width:16px;height:5px;background:rgba(255,255,255,.5);transform:skewX(-20deg);transition:width .2s,background .2s;box-shadow:0 0 4px rgba(0,0,0,.6)}
#phDots .on i{width:28px;background:var(--gold)}
#phTurnMe{position:fixed;inset:0;z-index:2147483000;background:#070a12;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:32px;text-align:center;touch-action:none}#phTurnMe[hidden]{display:none}#phTurnMe b{font:italic 800 46px/1 var(--display);text-transform:uppercase}#phTurnMe span{font:600 17px/1.35 var(--body);color:#c9cfdb;max-width:290px}#phTurnMe i{width:74px;height:146px;border:5px solid #ffc94a;border-radius:14px;animation:phTurnMe 2.4s ease-in-out infinite}@keyframes phTurnMe{0%,25%{transform:rotate(0)}60%,100%{transform:rotate(-90deg)}}@media (prefers-reduced-motion:reduce){#phTurnMe i{animation:none;transform:rotate(-90deg)}}
#phTip{position:absolute;left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100% - var(--gl) - var(--gr));top:calc(var(--hh) + 6px);z-index:6;text-align:center;pointer-events:auto;font:700 16px/1.3 var(--body);color:#fff;background:#070a12;padding:9px 18px;box-sizing:border-box;clip-path:polygon(9px 0,100% 0,calc(100% - 9px) 100%,0 100%);transition:opacity .5s}#phTip:not(.off)~#phDots,#twUI:has(#phTip:not(.off)) #phDots{opacity:0;pointer-events:none}html.phL :is(#phTip,#phDots){left:var(--gl);transform:none;top:var(--gt)}html.phL #phTip{height:44px;padding:0 18px;line-height:44px}html.phL #phDots{top:calc(var(--gt) + 3px)}@media (max-width:820px){html.phL #phTip{left:50%;transform:translateX(-50%);top:auto;bottom:calc(var(--gb) + 4px)}}
#twUI.busy :is(#phTop,#phDots,#phTip),#twUI.pg :is(#phTop,#phDots,#phTip),#phTip.off{opacity:0;pointer-events:none}
#phMenu{position:fixed;inset:0;z-index:80;background:rgba(5,7,13,.96);display:flex;flex-direction:column;justify-content:center;gap:10px;padding:var(--hh) var(--gr) var(--gb) var(--gl)}
#phMenu[hidden]{display:none}
#phMenu button{${BTN};font-size:30px;padding:0 22px;min-height:64px;text-align:left;clip-path:polygon(14px 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%,0 14px)}
html.phL #phMenu{display:grid;grid-template-columns:1fr 1fr;align-content:center}html.phL #phMenu[hidden]{display:none}
#phMenu .x{position:absolute;right:var(--gr);top:var(--gt);min-height:44px;font-size:18px;padding:0 16px;clip-path:none}
/* every room: one 44 px strip on top (back, title or tabs, see the room), the page under it */
html.ph #hlRoom kbd{display:none!important}
html.ph #hlRoom>#hlRoomBack,html.ph #hlRoom>#hlkBtn{position:absolute!important;top:var(--gt)!important;width:44px;height:44px!important;padding:0;font-size:0;z-index:99}html.ph #hlRoomBack::before,html.ph #hlkBtn::before{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}html.ph #hlkBtn[aria-pressed=true]{background:#eef1f7!important;color:#0a0c12}
html.ph #hlRoom>#hlRoomBack{left:var(--gl)!important}
html.ph #hlRoom>#hlkBtn{left:auto!important;right:var(--gr)!important}
html.ph #hlRoomBack::before{content:'\\2190';font:800 24px/24px var(--body)}
html.ph #hlkBtn::before{content:'';width:22px;height:13px;border:2px solid currentColor;border-radius:50%;background:radial-gradient(circle,currentColor 0 3.4px,transparent 4px)}
html.ph #hlRoom :is(.tabrow,#hlrSeasonTabs,#hlrStatsTabs,.hlp-tabs,.hg-tabs){-webkit-overflow-scrolling:touch}
/* Season */
html.ph #hlRoom.season{--tp:rgba(7,8,12,.93)}
html.ph #hlrSeasonTop{display:flex;min-height:0;height:var(--hh);padding:var(--gt) calc(var(--gr) + 54px) 8px calc(var(--gl) + 56px);align-items:center}
html.ph #hlrSeasonTop>div{display:none}html.ph #hlrSeasonTop h1{font-size:27px;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}html.ph #hlrSeasonTop h1 small{display:none}
html.ph #hlrSeasonTabs{justify-content:flex-start;overflow-x:auto;scrollbar-width:none;padding:0 var(--gr) 8px calc(var(--gl) + 5px)}html.ph #hlrSeasonTabs::-webkit-scrollbar{display:none}
html.ph #hlrSeasonTabs button{flex:none;min-height:44px;font-size:17px;padding:0 15px;white-space:nowrap}
html.ph #hlrSeasonBody{display:block;overflow-y:auto;overflow-x:hidden;padding:0 var(--gr) calc(var(--gb) + 10px) var(--gl);-webkit-overflow-scrolling:touch}
html.ph #hlRoom.season .hlrSeason-col,html.ph #hlrSeasonMain .teams,html.ph #hlRoom.season .pick>.hlrSeason-p:last-child{overflow:visible!important}
html.ph #hlRoom.season:not(.enter):not(.hlk-on) #hlrSeasonTro{opacity:0;pointer-events:none}html.ph #hlrSeasonTro{transition:opacity .35s}
html.ph #hlRoom.season .hlrSeason-ti{display:none}
html.ph #hlRoom.season #hlrSeasonMain{gap:12px!important}
html.ph #hlRoom.season #hlrSeasonMain :is(#pbStart,.hlrSeason-go){font-size:27px;min-height:58px;padding:10px 14px}
html.ph #hlRoom.season .hlrSeason-b{min-height:44px}html.ph #hlRoom.season .hlrSeason-p>h3{align-items:center}html.ph #hlRoom.season .hlrSeason-p>h3 button{min-height:44px;margin:-10px 0;padding:0 0 0 20px}
html.ph #hlrSeasonMain.wide>.hlrSeason-p,html.ph #hlRoom.season #hlrSeasonMain.wide>.hlrSeason-p:has(.gpw){width:100%;max-height:none;overflow:visible;padding:12px}
html.ph #hlrSeasonMain.wide>.hlrSeason-p>*{max-width:100%;overflow-x:auto}
html.ph #hlRoom.season :is(.seg button,.btn,.sz-back,.pcard button,summary,.linkbtn){min-height:44px}html.ph #hlRoom.season .seg{min-height:44px;align-items:stretch}
html.ph #hlRoom.season .teams{padding:12px!important}
html.ph #hlRoom.season .teams .sz-team{min-height:46px}
html.ph #hlRoom.season select{max-width:100%;min-height:44px}







html.phL #hlRoom.season{display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
html.phL #hlrSeasonTop{padding-right:16px}html.phL #hlrSeasonTabs{padding:var(--gt) 10px 0 5px;margin-right:calc(var(--gr) + 48px);align-items:flex-start}
html.phL #hlrSeasonBody{grid-column:1/-1}
html.phL #hlRoom.season #hlrSeasonMain:not(.pick):not(.wide){grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);align-items:start}
html.phL #hlrSeasonMain:not(.pick):not(.wide)>.hlrSeason-col:nth-child(2){grid-column:1;grid-row:1/3}html.phL #hlrSeasonMain:not(.pick):not(.wide)>.hlrSeason-col:nth-child(1){grid-column:2;grid-row:1}html.phL #hlrSeasonMain:not(.pick):not(.wide)>.hlrSeason-col:nth-child(3){grid-column:2;grid-row:2}
html.phL #hlrSeasonMain.pick{align-items:start}
/* Stats */
html.ph #hlrStatsTop{display:flex;min-height:0;height:var(--hh);padding:var(--gt) calc(var(--gr) + 54px) 8px calc(var(--gl) + 56px);gap:10px;justify-content:space-between}
html.ph #hlrStatsTop>div:empty{display:none}html.ph #hlrStatsTop h1{font-size:27px;white-space:nowrap}html.ph #hlrStatsTop h1 small,html.ph #hlrStatsTop small{display:none}
html.ph #hlrStatsTop .hlrStats-sw{padding:0;clip-path:none}html.ph #hlrStatsTop .hlrStats-sw button{font-size:15px;height:42px;padding:0 10px}
html.ph #hlRoom.stats>.hlrStats-reset:not(.sure){display:none}html.ph #hlRoom.stats>.hlrStats-reset.sure{left:var(--gl);right:var(--gr);width:auto;top:var(--hh)}
html.ph #hlrStatsTabs{justify-content:flex-start!important;overflow-x:auto;scrollbar-width:none;padding:0 var(--gr) 8px calc(var(--gl) + 5px)}html.ph #hlrStatsTabs::-webkit-scrollbar{display:none}
html.ph #hlrStatsTabs button{flex:none;min-height:44px;font-size:17px;padding:0 15px;white-space:nowrap}
html.ph #hlrStatsBar{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding:0 var(--gr) 8px var(--gl);gap:8px}html.ph #hlrStatsBar::-webkit-scrollbar{display:none}
html.ph #hlrStatsBar .ms-ctl{flex-wrap:nowrap;max-width:none}html.ph #hlrStatsBar .ms-ask{flex:0 0 300px}html.ph #hlRoom.stats :is(select,.seg button,#hlrStatsBar .ms-ask input){min-height:44px}html.ph #hlrStatsBar .ms-ask input{font-size:16px}
html.ph #hlrStatsMain{display:block!important;overflow-y:auto;overflow-x:hidden;padding:0 var(--gr) calc(var(--gb) + 10px) var(--gl);-webkit-overflow-scrolling:touch}
html.ph #hlrStatsMain>*{margin-bottom:12px;width:auto!important;height:auto!important;max-height:none!important}html.ph #hlRoom.stats .hlrStats-col{overflow:visible}
html.ph #hlRoom.stats .hlrStats-p{overflow-x:auto;scrollbar-width:none}html.ph #hlRoom.stats .tablewrap{overflow-x:auto}
html.ph #hlrStatsMain.wide>.hlrStats-p{overflow-y:visible;padding:12px}
html.ph #hlRoom.stats .chart{overflow:hidden;min-height:0;height:min(520px,calc(var(--vh,100vh) - var(--hh) - 130px))!important}
html.ph #hlRoom.stats .chart .ms-empty{bottom:24px}



html.phL #hlRoom.stats{display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr)}
html.phL #hlrStatsTop{grid-column:1;padding-right:16px}html.phL #hlrStatsTop h1{display:none}html.phL #hlrStatsTabs{grid-column:2;padding:var(--gt) 10px 0 5px;margin-right:calc(var(--gr) + 48px)}
html.phL #hlrStatsBar{grid-column:1/-1;grid-row:2}html.phL #hlrStatsMain{grid-column:1/-1;grid-row:3}
html.phL #hlrStatsMain.over{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);gap:12px;align-content:start;grid-template-rows:none!important}html.phL #hlrStatsMain.over>*{margin:0;min-height:max-content!important}html.phL #hlrStatsMain.over{grid-auto-rows:max-content}html.phL #hlrStatsMain.over>:nth-child(2){grid-row:1/3;grid-column:2}html.phL #hlRoom.stats .chart{height:calc(var(--vh,100vh) - var(--hh) - 74px - var(--gb))!important}
html.ph #hlRoom.stats{background-color:#090b11}html.ph #hlrStatsShade{background:rgba(5,6,10,.84)!important}
/* Challenges */
html.ph #hlRoom.highlight .crm .cr-notes,html.ph #hlRoom.highlight .crm .cr-shoot{display:none}
html.ph #hlRoom.highlight .crm.flow{--hb:var(--hh)!important;padding:var(--hh) max(2px,calc(var(--sr) - 12px)) calc(var(--gb) + 10px) max(2px,calc(var(--sl) - 12px))}
html.ph #hlRoom.highlight .crm.flow::before{content:'';position:fixed;left:0;right:0;top:0;height:var(--hh);background:linear-gradient(#04060c 72%,rgba(4,6,12,0));z-index:4;pointer-events:none}
html.ph #hlRoom.highlight .crm.flow .cr-prog{position:absolute;z-index:5;left:66px;right:auto;top:-52px;height:44px;line-height:44px;background:none;clip-path:none}
html.ph #hlRoom.highlight .crm.flow .cr-tabs,html.ph #hlRoom.highlight .crm.flow .cr-wks{max-width:100%}
html.phL #hlRoom.highlight .crm.flow .cr-in{flex-direction:row}html.phL #hlRoom.highlight .crm.flow .cr-l{flex:0 0 46%;padding:16px 14px 14px 18px}html.phL #hlRoom.highlight .crm.flow .cr-r{flex:1;padding:12px 12px 12px 0;align-self:stretch}html.phL #hlRoom.highlight .crm.flow .cr-cols{grid-template-columns:1fr 1fr}
html.phL #hlRoom.highlight .crm.flow{padding-top:var(--gt)}html.phL #hlRoom.highlight .crm.flow .cr-bar{position:sticky;top:0;z-index:6;flex-direction:row;flex:none;height:44px;align-items:center;padding:0 60px 0 calc(var(--gl) - max(2px,calc(var(--sl) - 12px)) + 54px)}html.phL #hlRoom.highlight .crm.flow .cr-tabs{flex:0 0 auto}html.phL #hlRoom.highlight .crm.flow .cr-tab{padding:0 12px}html.phL #hlRoom.highlight .crm.flow .cr-wks{flex:1 1 0;min-width:0;height:44px}html.phL #hlRoom.highlight .crm.flow .cr-wks span,html.phL #hlRoom.highlight .crm.flow .cr-prog{display:none}
html.ph #hlRoom.highlight .crm .cr-num{display:none}
@media (max-height:352px){html.phL #hlRoom.highlight .crm.flow .cr-field{min-height:84px!important}html.phL #hlRoom.highlight .crm.flow .cr-r{padding:8px 12px 8px 0!important}html.phL #hlRoom.highlight .crm.flow .cr-l .cr-k{display:none}html.phL #hlRoom.highlight .crm.flow .cr-l{padding-top:8px!important;padding-bottom:8px!important}html.phL #hlRoom.highlight .crm.flow .duo.big .helm{width:40px!important}html.phL #hlRoom.highlight .crm.flow .cr-btns .btn{height:44px;min-height:0}}
@media (max-width:900px){html.phL #hlRoom.season .hlrSeason-p.teams{grid-template-columns:1fr 1fr!important}}
html.phL #hlRoom.highlight .crm.flow .cr-in:has(.cr-l){min-height:calc(var(--vh,100vh) - var(--gt) - 44px - 12px - var(--gb))}html.phL #hlRoom.highlight .crm.flow .cr-l{padding:12px 12px 12px 16px}html.phL #hlRoom.highlight .crm.flow .cr-stage h2{font-size:25px!important;margin-bottom:6px}html.phL #hlRoom.highlight .crm.flow .cr-row{margin:6px 0}html.phL #hlRoom.highlight .crm.flow .cr-mid{gap:12px;margin-bottom:4px}html.phL #hlRoom.highlight .crm.flow .duo.big .helm{width:52px}html.phL #hlRoom.highlight .crm.flow :is(.cr-why,.cr-goal){font-size:16px;line-height:1.25;margin-bottom:6px}html.phL #hlRoom.highlight .crm.flow .cr-btns{flex-wrap:nowrap;padding-top:6px}html.phL #hlRoom.highlight .crm.flow .cr-play{font-size:23px;padding:8px 12px;min-height:48px}html.phL #hlRoom.highlight .crm.flow .cr-more{font-size:16px;padding:0 12px}
html.phL #hlRoom.highlight .crm.flow .cr-field{aspect-ratio:auto;flex:1 1 0;min-height:130px}
/* Training */
html.ph #hlRoom.training{--hy:var(--hh)}
html.ph #hlRoom.training .hg-hint{display:none}
html.ph #hlRoom.training .hg-bar{left:var(--gl);right:var(--gr);bottom:var(--gb);gap:10px}

html.ph #hlRoom.training .hg-pl{min-height:62px}html.phL #hlRoom.training .hg-pl{padding:10px 14px 10px 28px}html.phL #hlRoom.training .hg-pl b{font-size:25px}html.phL #hlRoom.training:not(.st) .hg-stage>.hg-scr:first-of-type .t{opacity:0}
html.ph #hlRoom.training .hg-tabs{top:var(--gt);height:44px;padding:0;left:calc(var(--gl) + 56px);right:calc(var(--gr) + 54px);justify-content:flex-start;overflow-x:auto;scrollbar-width:none;pointer-events:auto}html.ph #hlRoom.training .hg-tabs button{flex:none;font-size:17px;padding:0 14px}
html.ph #hlRoom.training.st .hg-scr{visibility:hidden}
html.ph #hlRoom.training[data-st] #playbook .pb-body{padding:0 var(--gr) var(--gb) var(--gl);gap:8px}
html.ph #hlRoom.training[data-st] #playbook :is(.pb-main,.pb-detail){max-height:none;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch;min-width:0}
html.phL #hlRoom.training[data-st] #playbook .pb-body{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:minmax(0,1fr)}html.phL #hlRoom.training[data-st] #playbook .pb-main{grid-column:1;grid-row:1;align-self:stretch;justify-self:stretch}html.phL #hlRoom.training[data-st] #playbook .pb-detail{grid-column:2;grid-row:1;align-self:stretch}


html.ph #hlRoom.training[data-st] #playbook .pb-detail h2{font-size:28px}
html.ph #hlRoom.training[data-st] #playbook :is(button,select,input[type=search]){min-height:44px}
html.ph #hlRoom.training[data-st]:not([data-st=practice]) #playbook #pbMoreBtn,html.phL #hlRoom.training[data-st] #playbook #pbMoreBtn{display:none}
html.phL #hlRoom.training[data-st=practice] #playbook .pb-detail.tabbed>.tabsbar{display:flex!important}html.phL #hlRoom.training[data-st=practice] #playbook .pb-detail.tabbed>:not(.tabsbar):not(.pb-actionbar):not([hidden]){display:block!important}
html.ph #hlRoom.training[data-st=practice] #playbook :is(.searchrow,.sitbar span){display:none}html.phL #hlRoom.training[data-st=practice] #playbook :is(.sitbar,.coachstrip,#pbCoachStrip){display:none}html.ph #hlRoom.training[data-st=practice] #playbook .pb-controls{padding-top:8px}
html.phL #hlRoom.training[data-st=open] #playbook .pb-main{display:none}
html.phL #hlRoom.training[data-st=practice] #playbook .coachcall{display:none}html.ph #hlRoom.training[data-st=practice] #playbook .tabs2{flex-wrap:nowrap!important;overflow-x:auto!important;scrollbar-width:none;max-width:100%}html.ph #hlRoom.training[data-st=practice] #playbook .tabs2>*{flex:none}

/* Updates, Settings, How to play, About */
html.ph #hlRoom.hlp .hlp-top{min-height:0;height:var(--hh);padding:var(--gt) calc(var(--gr) + 54px) 8px calc(var(--gl) + 56px);display:flex;align-items:center;text-align:left}html.ph #hlRoom.hlp h1{font-size:27px;white-space:nowrap}html.ph #hlRoom.hlp h1 small{display:none}
html.ph #hlRoom.hlp .hlp-tabs{justify-content:flex-start;overflow-x:auto;scrollbar-width:none;padding:0 var(--gr) 8px calc(var(--gl) + 5px)}html.ph #hlRoom.hlp .hlp-tabs button{flex:none;min-height:44px;padding:0 15px;font-size:17px}
html.ph #hlRoom.hlp .hlp-main{padding:0 var(--gr) 0 var(--gl)}html.ph #hlRoom.hlp :is(.hlp-pane,.setpane){padding-bottom:calc(var(--gb) + 14px)!important}html.ph #hlRoom.hlp .hlp-tabs button[data-k=keys]{display:none}html.phL #hlRoom.hlp .hlp-list button{min-height:42px}html.ph #hlRoom.hlp #drawer input[type=checkbox]::before{content:'';position:absolute;inset:-10px -4px}
html.ph #hlRoom.hlp .hlp-pane{padding:16px 16px 24px}html.ph #hlRoom.hlp :is(h2,.gd summary){font-size:29px}
html.ph #hlRoom.hlp .hlp-kw{columns:1}html.phL #hlRoom.hlp .hlp-kw{columns:2}






html.ph #hlRoom.hlp[data-pg=settings] #drawer #setFind{top:var(--gt);right:calc(var(--gr) + 54px);width:168px;height:44px;font-size:16px}
html.ph #hlRoom.hlp #drawer .setpane :is(input[type=range],select,.btn){min-height:44px}html.ph #hlRoom.hlp .setpane{padding:12px 14px 4px}html.ph #hlRoom.hlp #drawer .sethelp{display:none}
html.phL #hlRoom.hlp .hlp-main,html.phL #hlRoom.hlp #drawer #drawerBody{grid-template-columns:230px minmax(0,1fr);gap:12px}html.phL #hlRoom.hlp[data-pg=updates] .hlp-main{grid-template-columns:minmax(0,1fr)}html.phL #hlRoom.hlp #drawer .setnav .guidelink{margin:10px 14px 0}html.phL #hlRoom.hlp .why{grid-template-columns:1fr 1fr;gap:14px 0}
/* My locker */
html.ph #hlRoom.clips.sm .hlrC-st{padding-top:var(--hh);padding-bottom:var(--gb)}html.ph #hlRoom.clips.sm .hlrC-top h1{position:absolute;left:calc(var(--gl) + 56px);top:var(--gt);height:44px;align-items:center;font-size:27px}html.ph #hlRoom.clips.sm .hlrC-top h1 small{display:none}
html.ph #hlRoom.clips.sm .hlrC-r{top:var(--gt);right:calc(var(--gr) + 54px)}html.ph #hlRoom.clips.sm .hlrC-r .hlrC-b{min-height:44px}html.ph #hlRoom.clips.sm .hlrC-f button{min-height:44px;padding:0 14px}
html.ph #hlRoom.clips.sm .hlrC-tv.none{display:none}
html.phL #hlRoom.clips.sm .hlrC-st{display:grid;grid-template-columns:minmax(0,1fr) 330px;grid-template-rows:auto minmax(0,1fr) auto;gap:0 14px;padding:var(--hh) var(--gr) var(--gb) var(--gl)}
html.phL #hlRoom.clips.sm .hlrC-top{grid-column:1;padding:0}html.phL #hlRoom.clips.sm .hlrC-r{right:calc(var(--gr) + 344px)}html.phL #hlRoom.clips.sm .hlrC-wl{grid-column:1;grid-row:2;flex-wrap:wrap;overflow-y:auto;overflow-x:hidden;align-content:flex-start;padding:0}html.phL #hlRoom.clips.sm .hlrC-tv{width:calc(33.33% - 4px)!important;height:auto!important;aspect-ratio:16/9}
html.phL #hlRoom.clips.sm .hlrC-ph{grid-column:2;grid-row:1/4;margin-top:calc(var(--gt) - var(--hh))}html.phL #hlRoom.clips.sm .hlrC-dk{grid-column:1;grid-row:3;padding:0}html.phL #hlRoom.clips>#hlkBtn{display:none}
html.phL #hlRoom.clips.sm:has(.hlrC-tv.none) .hlrC-st{grid-template-columns:0 minmax(0,1fr)}
/* messages stay clear of the corners */
html.ph #hlscPan .bx{position:relative;overflow:hidden;display:flex;flex-direction:column;box-sizing:border-box}html.ph #hlscPan .bx>*{flex:none}html.ph #hlscPan .bx>.g{grid-auto-rows:max-content;align-content:start;flex:0 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch}html.ph #hlscPan .x{position:absolute;right:20px;top:14px;height:44px;padding:0 20px;font-size:16px}
html.ph :is(#cerUI,#cine) .cineSkip{height:54px;padding:0 28px;font-size:24px}
html.ph #toast{max-width:calc(100vw - var(--gl) - var(--gr) - 20px)}
`;
{ const s = document.createElement('style'); s.id = 'phCss'; s.textContent = CSS; document.head.appendChild(s); }

/* ---------- looking around ---------- */
const PH = { drag: null, gyro: false, a0: null, by: 0, tip: true };
const half = () => { const f = HLW.pc ? HLW.pc.fov : HLW.F, a = innerWidth / Math.max(1, innerHeight); return Math.atan(Math.tan(f / 2 * HLW_R) * a) / HLW_R; };
const lim = y => { const L = Math.max(0, HLW.LON - half() - 0.6); return Math.max(-L, Math.min(L, y)); };
const near = y => HLW_P.reduce((m, p, i) => Math.abs(lim(p.ly) - y) < Math.abs(lim(HLW_P[m].ly) - y) ? i : m, 0);
const look = (y, now) => { HLW.edge = true; HLW.kf = -1; HLW.sl = 0; HLW.sv = 0; TW.inside = false; HLW.ey = lim(y); if (now) HLW.yaw = HLW.ey; };
const tipOff = () => { if (!PH.tip) return; PH.tip = false; const t = $id('phTip'); if (t) t.classList.add('off'); };
const mine = e => TW.on && HLW.on && e.target && e.target.closest && e.target.closest('#twUI') && !e.target.closest('#hlRoom,#phTop,#phDots,#phMenu,#hlsc,#hlscPan,#jrnMode,#jrnMenu');
/* hold a thumb on the left or right side: the view turns that way until you let go, then slows down and settles on a place. A quick tap there is still a tap */
const HOLD = { on: 0, v: 0, t: 0 };
const holdStart = x => { clearTimeout(HOLD.t); const s = x < innerWidth * .22 ? -1 : x > innerWidth * .78 ? 1 : 0; if (!s || PH.gyro || TW.ph !== 'idle') return; HOLD.t = setTimeout(() => { if (PH.drag && !PH.drag.mv && TW.ph === 'idle') { HOLD.on = s; tipOff(); } }, 240); };
const holdTick = dt => { if (!HOLD.on && !HOLD.v) return; if (TW.ph !== 'idle') { HOLD.on = HOLD.v = 0; return; } HOLD.v += (HOLD.on * 62 - HOLD.v) * (1 - Math.exp(-dt * (HOLD.on ? 5 : 9))); if (!HOLD.on && Math.abs(HOLD.v) < 14) { const v = HOLD.v; HOLD.v = 0; let i = near(HLW.yaw + v * .5); look(HLW_P[i].ly); return; } look(HLW.yaw + HOLD.v * dt, true); };
/* touches on the room itself are ours: a drag turns your head, a tap walks in. The page's own mouse handling never sees them (it would think the pointer rests at the edge) */
addEventListener('touchstart', e => { if (!mine(e)) return; const t = e.touches[0]; PH.drag = e.touches.length > 1 ? null : { x: t.clientX, y: t.clientY, y0: HLW.yaw, x1: t.clientX, t1: e.timeStamp, v: 0, mv: false, id: t.identifier }; holdStart(t.clientX); e.stopPropagation(); }, { capture: true, passive: true });
addEventListener('touchmove', e => { const d = PH.drag; if (!d || !mine(e)) return; e.preventDefault(); e.stopPropagation(); const t = e.touches[0], dx = t.clientX - d.x; if (HOLD.on || !d.mv && Math.abs(dx) < 9) return; clearTimeout(HOLD.t); if (!d.mv) { d.mv = true; d.x = t.clientX; d.x1 = t.clientX; d.t1 = e.timeStamp; tipOff(); return; }
  const dps = 2 * half() / innerWidth, dt = Math.max(1, e.timeStamp - d.t1); d.v = d.v * 0.4 + 0.6 * (-(t.clientX - d.x1) * dps / dt * 1000); d.x1 = t.clientX; d.t1 = e.timeStamp; if (TW.ph !== 'idle') return; if (PH.gyro) { PH.by = d.y0g = (d.y0g == null ? PH.by : d.y0g); PH.off = -dx * dps; } else look(d.y0 - dx * dps, true); }, { capture: true, passive: false });
/* a tap on the Settings or Updates box. The page only knew which box a mouse rests on, so a finger there walked into Training */
const ray = { r: new THREE.Raycaster(), v: new THREE.Vector2() };
function trunkAt(x, y) { const u = TW.ui.getBoundingClientRect(), X = HLW.trx || [-60.6, -49.4]; if (!u.width || !HLW.trk) return -1; ray.r.setFromCamera(ray.v.set((x - u.left) / u.width * 2 - 1, 1 - (y - u.top) / u.height * 2), HLW.pc); const d = ray.r.ray.direction, a = Math.atan2(d.x, -d.z) / HLW_R, el = Math.asin(Math.max(-1, Math.min(1, d.y))) / HLW_R; return a > X[0] && a < X[1] ? HLW.trk.findIndex(q => el >= q.e0 && el < q.e1) : -1; }
const up = e => { clearTimeout(HOLD.t); const d = PH.drag; if (!d) return; PH.drag = null; if (HOLD.on) { HOLD.on = 0; if (e.cancelable) e.preventDefault(); e.stopPropagation(); return; } if (!mine(e)) return; if (e.cancelable) e.preventDefault(); e.stopPropagation(); if (e.type === 'touchcancel') return;
  if (!d.mv && e.target.closest('#phTip')) { tipOff(); $id('phTip').classList.add('off'); return; } /* a tap on the words only puts them away, it never opens the place behind them */
  if (!d.mv) { if (TW.ph === 'idle' && !HLW.set) HLW.tk = trunkAt(d.x, d.y); hlwClick({ clientX: d.x, clientY: d.y }); HLW.tk = -1; return; } if (TW.ph !== 'idle') return; if (PH.gyro) { PH.by += PH.off || 0; PH.off = 0; return; }
  /* it glides on in the direction of the flick and settles on a place */
  const v = e.timeStamp - d.t1 > 90 ? 0 : d.v, i0 = near(d.y0); let i = near(HLW.yaw + v * 0.22); const far = d.x - d.x1; if (i === i0 && (Math.abs(v) > 60 || Math.abs(far) > innerWidth * 0.2)) i = Math.max(0, Math.min(HLW_P.length - 1, i0 + Math.sign(far))); look(HLW_P[i].ly); };
addEventListener('touchend', up, { capture: true, passive: false }); addEventListener('touchcancel', up, { capture: true, passive: false });
['mousemove', 'mousedown', 'mouseup', 'click'].forEach(n => addEventListener(n, e => { if (mine(e) && !(e.target.closest('button'))) e.stopPropagation(); }, true));

/* turn the phone: how far it has been turned since you switched it on, whichever way it is held */
const heading = e => { const r = Math.PI / 180, a = e.alpha * r, b = e.beta * r, g = e.gamma * r; /* where the back of the phone points, on the floor plane */
  const x = -(Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g)), y = -(Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g)); return Math.hypot(x, y) < 0.2 ? null : Math.atan2(x, y) / r; };
const onTurn = e => { if (!PH.gyro || e.alpha == null) return; const h = heading(e); if (h == null) return; if (PH.h == null) { PH.h = h; PH.tot = 0; } let s = h - PH.h; s -= 360 * Math.round(s / 360); PH.h = h; PH.tot += s; if (TW.ph === 'idle' && TW.on) look(PH.by + PH.tot + (PH.off || 0)); };
function turnOn(on) { const b = $id('phTurn'); if (!on) { PH.gyro = false; removeEventListener('deviceorientation', onTurn); if (b) b.classList.remove('on'); if (TW.on) look(HLW_P[near(HLW.yaw)].ly); return; }
  const go = () => { PH.gyro = true; PH.h = null; PH.tot = 0; PH.off = 0; PH.by = HLW.yaw; addEventListener('deviceorientation', onTurn); if (b) b.classList.add('on'); tipOff(); };
  const D = window.DeviceOrientationEvent; if (!D) { say('This phone does not share how it is turned. Swipe works.'); return; } if (typeof D.requestPermission === 'function') D.requestPermission().then(r => { if (r === 'granted') go(); else say('Turning is off. Swipe to look around.'); }).catch(() => say('Turning is off. Swipe to look around.')); else go(); }
function say(tx) { const t = $id('phTip'); if (!t) return; t.textContent = tx; t.classList.remove('off'); clearTimeout(PH.st); PH.st = setTimeout(() => t.classList.add('off'), 3500); }

/* ---------- the few things on top of the room ---------- */
function deck() { const ui = TW.ui; if (!ui || ui.querySelector('#phTop')) return; const mk = (id, h) => { const d = document.createElement('div'); d.id = id; d.innerHTML = h; ui.appendChild(d); return d; };
  const top = mk('phTop', '<button type="button" id="phGo">Play now</button><button type="button" id="phTurn">Turn to look</button><button type="button" id="phMore">Menu</button>'); mk('phDots', HLW_P.map(p => '<button type="button" aria-label="' + p.nm + '"><i></i></button>').join('')).querySelectorAll('button').forEach((b, i) => { b.onclick = e => { e.stopPropagation(); if (TW.ph === 'idle') { if (PH.gyro) turnOn(false); look(HLW_P[i].ly); tipOff(); } }; });
  const tip = mk('phTip', 'Swipe to look around. Tap a place to walk in.'); if (!PH.tip) tip.classList.add('off');
  const m = mk('phMenu', '<button type="button" class="x">Close</button>' + [['settings', 'Settings'], ['guide', 'How to play'], ['updates', 'Updates'], ['about', 'About']].map(a => '<button type="button" data-k="' + a[0] + '">' + a[1] + '</button>').join('')); m.hidden = true;
  m.onclick = e => { e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; m.hidden = true; if (b.dataset.k) hlwPick(-1, b.dataset.k); };
  top.querySelector('#phGo').onclick = e => { e.stopPropagation(); if (TW.ph === 'idle' && window.PHONEPLAY) { if (PH.gyro) turnOn(false); PHONEPLAY.quick(); } }; top.querySelector('#phMore').onclick = e => { e.stopPropagation(); if (TW.ph === 'idle') m.hidden = false; }; top.querySelector('#phTurn').onclick = e => { e.stopPropagation(); turnOn(!PH.gyro); }; if (PH.gyro) top.querySelector('#phTurn').classList.add('on'); HLW.edge = true; look(HLW.yaw || 0); }
const start0 = hlwStart; hlwStart = function () { const r = start0.apply(this, arguments); try { deck(); } catch (e) { console.error(e); } return r; };
if (TW.on && TW.ui) deck();
let dot = -1; const frame0 = hlwFrame; hlwFrame = function (dt) { if (TW.on) holdTick(Math.min(.05, dt || .016)); const r = frame0.call(this, dt); if (TW.on && TW.ph === 'idle') { const i = near(HLW.yaw); const b = $id('phDots'); if (b && (i !== dot || !b.querySelector('.on'))) { dot = i; [...b.children].forEach((c, j) => c.classList.toggle('on', Math.abs(lim(HLW_P[j].ly) - lim(HLW_P[i].ly)) < 1)); } /* on a wide phone Season and Stats share one view: both light up */ } return r; };

/* ---------- lighter: while you stand in the locker room the stadium outside is not drawn at all, and under a page that covers the screen nothing is ---------- */
const draw0 = renderer.render; renderer.render = function (sc, cam) { if (TW.on && HLW.on && HLW.ok && HLW.pre && sc === scene) return; if ((sc === HLW.ps || sc === scene) && !this.getRenderTarget()) { crisp(sc === HLW.ps); if (sc === HLW.ps) trunks(); } return draw0.call(this, sc, cam); };

/* ---------- sharp while you stand in the room ----------
   A play is drawn with half of the screen's dots each way, to keep it smooth. The locker room is only a round picture and a few boards, so it can have nearly all of them: the words on the Challenges screen and the Stats board stay readable from across the room.
   The moment you walk off it is back to what a play uses. Save battery, Performance graphics and a phone that can't keep up stay as they were. */
const CRISP = { max: 2.5, on: false, pr: 0, slow: false, sum: 0, n: 0, t: 0 };
function crisp(room) {
  const now = performance.now(), sv = window.PHONESAVE || {}, pr = renderer.getPixelRatio();
  if (CRISP.on) { const d = now - CRISP.t; if (d < 120 && (sv.gap || 0) < 20 && !sv.low) { CRISP.sum += d; if (++CRISP.n >= 90) { if (CRISP.sum / CRISP.n > 21) CRISP.slow = true; CRISP.sum = CRISP.n = 0; } } } CRISP.t = now;
  const hi = Math.min(CRISP.max, window.devicePixelRatio || 1), want = room && TW.on && HLW.on && HLW.ok && (TW.ph === 'idle' || TW.ph === 'room') && !(window.JRN && JRN.on) && !CRISP.slow && !sv.on && !gfxLow() && hi > curPR;
  if (want ? pr !== hi : CRISP.on) { CRISP.on = want; CRISP.sum = CRISP.n = 0; renderer.setPixelRatio(want ? hi : curPR); resize(); }
}

/* ---------- the Settings and Updates boxes, a good quarter bigger on a phone ----------
   They are part of the room's round picture. hall/trunks.webp is the same pair, larger and with larger words, laid over them on the same wall; the gold reflection on the floor is the room's own, pulled as wide. */
const TRK = { w: 7000, h: 2128, x0: 1707.5, x1: 2126, y0: 1169, ym: 1380, y1: 1566, im: null, done: false };
{ const im = new Image(); im.onload = () => { TRK.im = im; }; im.src = 'hall/trunks.webp'; }
function onWall(x0, y0, x1, y1, u0, v0, u1, v1, near) { /* a piece of the room's wall and floor, in dots of the round picture */
  const nx = 24, ny = 24, pos = [], uv = [], idx = [], v = new THREE.Vector3();
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = i / nx, b = j / ny, lo = ((x0 + (x1 - x0) * a) / TRK.w * 2 - 1) * HLW.LON, la = (1 - (y0 + (y1 - y0) * b) / TRK.h * 2) * HLW.LAT, sl = Math.sin(la * HLW_R);
    hlwDir(lo, la, Math.min(hlkWall(lo) / Math.cos(la * HLW_R), sl < -1e-3 ? 1.68 / -sl : 99) * near, v); pos.push(v.x, v.y, v.z); uv.push(u0 + (u1 - u0) * a, v0 + (v1 - v0) * b); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, c = a + nx + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; }
function trunks() {
  if (TRK.done) { TRK.mat.color.copy(HLW.pm.color); return; } if (!TRK.im || !HLW.pm || !HLW.pm.map || !HLW.trk) return; TRK.done = true;
  const K = TRK, add = (g, m, o) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = o; HLW.ps.add(q); return q; };
  add(onWall(K.x0, K.y1 - 6, K.x1, K.h, 1799 / K.w, 1 - (K.y1 - 6) / K.h, K.x1 / K.w, 0, 1), HLW.pm, .01);
  const t = new THREE.Texture(K.im); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.needsUpdate = true; K.mat = new THREE.MeshBasicMaterial({ map: t, color: HLW.pm.color.clone(), transparent: true, toneMapped: false, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
  add(onWall(K.x0, K.y0, K.x1, K.y1, 0, 1, 1, 0, 1), K.mat, .05);
  const el = y => (1 - y / K.h * 2) * HLW.LAT, lo = x => (x / K.w * 2 - 1) * HLW.LON; HLW.trx = [lo(K.x0 - 12), lo(K.x1 + 12)]; /* where a finger counts: a little past the edges */
  HLW.trk.forEach(q => { const up = q.k === 'settings', a = up ? K.y0 + 20 : K.ym, b = up ? K.ym : K.y1; q.m.geometry.dispose(); q.m.geometry = onWall(K.x0 + 3, a, K.x1 - 3, b, 0, 1, 1, 0, 1); q.m.material.side = THREE.DoubleSide; q.m.position.set(0, 0, 0); q.m.rotation.set(0, 0, 0); q.m.frustumCulled = false; q.e0 = el(up ? K.ym : K.y1 + 30); q.e1 = el(up ? K.y0 - 24 : K.ym); });
}
/* My locker has its own phone layout; sideways it gets the same one, set side by side */
{ const fix = () => { const m = HLW.rm; if (m && m.k === 'clips' && !m.el.classList.contains('sm')) m.el.classList.add('sm'); }; const o0 = hlwRoomOpen; hlwRoomOpen = function (k) { const r = o0.apply(this, arguments); if (k === 'clips') { fix(); const m = HLW.rm; if (m) new MutationObserver(fix).observe(m.el, { attributes: true, attributeFilter: ['class'] }); } return r; }; }
const toast0 = window.toast; if (typeof toast0 === 'function') window.toast = function (tx) { if (TW.on && /^Running slow/.test(String(tx))) return; return toast0.apply(this, arguments); };
/* the tab you pick slides to the middle of its row */
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#hlRoom button'); if (!b) return; const row = b.parentElement, cls = String(row.className).trim().split(/\s+/)[0], id = row.id; const show = () => { const r = id ? $id(id) : row.isConnected ? row : cls && document.querySelector('#hlRoom .' + cls), on = r && r.querySelector(':scope > .on, :scope > .sel, :scope > [aria-selected=true]'); if (on && r.scrollWidth > r.clientWidth + 4) { const a = on.getBoundingClientRect(), q = r.getBoundingClientRect(); r.scrollBy({ left: a.left + a.width / 2 - q.left - q.width / 2, behavior: 'smooth' }); } }; setTimeout(show, 60); setTimeout(show, 600); }, true);
window.PHONE = { PH, look, near, half };
})();
