/* =====================================================================
   MIYA'S PLAYBOOK: BODY CONTROLS (the self-hosted copy only; the artifact page blocks the camera and microphone).
   Two parts, both off until you turn them on in Settings > Camera and voice:
   1. HEAD TRACKING (Prompt 85). The computer's camera follows your face and your head turns the view. Your view is also your eyes, so the
      defense reads it exactly as it reads the mouse (safeties and linebackers turn their hips with your eyes; a held look moves a safety).
      Smooth: turn your head a little, the view turns a lot (x gain), with a dead zone, smoothing and a speed cap.
      Snap looks: a quick head flick jumps the view to the left, middle or right read zone and holds there (flick back to come back).
      The head adds on top of the mouse: the mouse still aims. Once you scramble, the head lets go and the view follows your run.
      Sprinting widens the view a little (+6 degrees). Turn your head far to either side (past about 38 degrees) for a rear-view glance.
      The camera picture never leaves the page: nothing is saved or sent.
   2. VOICE CALLS (Prompt 90). The browser's speech recognition listens while it is on. Your own words for every command (Settings), a reminder
      strip at the bottom of the screen. At the line: snap, hard count, motion (+ which man), flip, kill, or a play's name (an audible; in the
      play screen it calls that play). After the snap: bullet or touch (nothing = normal). The call counts from the snap to the release, the
      latest call wins, and the click (or your arm later) still sets aim and power.
   3. THROW WITH YOUR ARM (Prompt 87, Zach OK Dec 21). Body tracking follows your throwing arm. A practice round first learns your throws (normal, left,
      right, short, deep, bullet, touch, pump fakes). Then in a play: an arm motion that reaches full extension is a throw, one that stops short is a pump fake.
      Your shoulders and the arm's path aim it (the head only looks: a no-look is natural), where the arm points at the release sets the distance, and the
      arm speed sets the type (a voice call of bullet or touch wins). No target lock. Feet off the ground = a jump throw (short, a little less accurate).
      Across your body (arm path far from where your shoulders face) pulls the ball, with a coach line. Every arm throw is logged for your accuracy.
   4. VOICE HOT ROUTES (Prompt 90): "hot" + who + route at the line ("hot Y slant", "hot running back wheel", "hot reset").
   Test hooks (same input path as the camera and the microphone): BODY.feedYaw(deg), BODY.hear(text, final), BODY.feedPose(L, W).
   ===================================================================== */
(function () {
  const LS = 'pocketreads.body';
  const CMDS = [
    ['snap', 'Snap the ball (a cadence like "set, hut" snaps on hut)', 'hut, hike'],
    ['hard', 'Hard count', 'hard count'],
    ['motion', 'Motion (add who: motion slot)', 'motion'],
    ['flip', 'Flip the play', 'flip, flip it'],
    ['kill', 'Kill (the second play)', 'kill'],
    ['hot', 'Hot route (add who and the route: hot Y slant; hot reset)', 'hot, hot route'],
    ['bullet', 'Bullet throw', 'bullet, rocket'],
    ['touch', 'Touch throw', 'touch, soft'],
    ['normal', 'Back to a normal throw', 'normal'],
    ['recenter', 'Recenter your head', 'recenter'],
    ['lookless', 'Head turning less sensitive', 'less sensitive, too sensitive, head slower'],
    ['lookmore', 'Head turning more sensitive', 'more sensitive, head faster'],
    ['back', 'Back (like Esc)', 'back, go back'],
    ['menu', 'Main menu', 'main menu'],
    ['next', 'Next (the next play, or the next step in a window)', 'next, next play'],
    ['redo', 'Redo (do that one again)', 'redo, do it again'],
    ['play', 'Play or start (the main button on the screen)', 'play, start'],
    ['pause', 'Pause, any time', 'pause, time out'],
    ['go', 'Go: move on, like Space (QB view, next play, keep playing after a pause). It never snaps', 'go, resume, keep going'],
    ['plays', 'Open the play screen', 'plays, call a play'],
    ['wrong', 'That body move was not what I did', 'wrong, not that'],
    ['missed', 'It missed my move (add the move: missed spin)', 'missed'],
    ['couch', 'Couch mode: back to keys and mouse', 'couch mode'],
    ['bodymode', 'Body mode back on', 'body mode']];
  const DEF = { head: 'off', hands: true, moves: false, throws: false, hand: 'R', clap: false, gain: 2.5, voice: true, signs: false, strip: true, words: {} };
  CMDS.forEach(c => { DEF.words[c[0]] = c[2]; });
  const load = () => { try { const o = JSON.parse(localStorage.getItem(LS) || '{}'); return Object.assign({}, DEF, o, { words: Object.assign({}, DEF.words, o.words || {}) }); } catch (e) { return JSON.parse(JSON.stringify(DEF)); } };
  const B = window.BODY = { cfg: load(), yaw: null, c0: 0, H: 0, Happ: 0, zone: 0, rear: false, call: null, callAt: -1, heard: '', did: '', face: false, fps: 0, st: null };
  if (!B.cfg.hv) { B.cfg.hv = 1; if (B.cfg.headR) B.cfg.gain = 2.5; } /* the slider did nothing once he had been through setup: start from normal */
  if (!B.cfg.headR && B.cfg.gain > 4) { const d = 4 + 63 / B.cfg.gain; B.cfg.headR = { l: d, r: d }; B.cfg.gain = 2.5; } /* set up before Dec 22's second update: the same comfortable turn, on the steadier curve */
  if (!B.cfg.flight) { B.cfg.flight = 1; B.cfg.afT = Date.now(); } /* Dec 22: throws now come down where they were read. Answers from before that don't count toward a corrected map */
  const save = () => { try { spotSync(); localStorage.setItem(LS, JSON.stringify(B.cfg)); } catch (e) {} };
  const D2R = Math.PI / 180, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  if (!B.cfg.hv1) { const C = B.cfg; C.hv1 = 1; let o = {}; try { o = JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) {} C.vsolo = !!o.voice; C.hsolo = !!o.hands; C.voice = C.hands = true; } /* Dec 22: voice and the hand mouse are on by default. They come on with the camera; vsolo / hsolo = you switched one on yourself, so it also starts alone */
  const canCam = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && window.isSecureContext !== false;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  /* ---------------- the camera: one stream, the trackers you have on (face = head, hand = gestures, pose = Body check) ---------------- */
  let video = null, stream = null, V = null, fsr = null, running = false, lastVT = -1, frames = 0, fpsT = 0; const T = {}, TP = {}; B.T = T; /* the trackers (test hook) */
  const MODEL = { face: 'face_landmarker.task', hand: 'hand_landmarker.task', pose: 'pose_landmarker_lite.task' };
  const wants = () => B.couch ? { face: false, hand: false, pose: !!(VIEW && VIEW.cv) } : ({ face: B.cfg.head !== 'off', hand: !!B.cfg.hands || !!B.cfg.signs, pose: !!B.bodyOn || !!B.cfg.moves || !!B.cfg.throws || !!B.cfg.hands || !!B.cfg.signs });
  /* the whole wide picture (Zach, Dec 22, sitting close: "both arms red"): asking for 640 x 480 makes a Mac camera cut off both sides, right where your arms are */
  const CAMV = { width: { ideal: 960 }, height: { ideal: 540 }, aspectRatio: { ideal: 16 / 9 }, facingMode: 'user' };
  /* everything that reads your body was built on a 4:3 picture. A wider one keeps the same middle, so its points are put on that same scale: 0 to 1 is the old
     picture and your hand out to the side simply goes past it. xk = how much wider this camera sees */
  let xk = 1; const wideK = () => video && video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight * 0.75 : 1;
  const wideL = (L, k) => !L || Math.abs(k - 1) < 0.01 ? L : L.map(p => ({ x: 0.5 + (p.x - 0.5) * k, y: p.y, z: p.z, visibility: p.visibility }));
  async function camStart() {
    if (running) return true; if (!canCam) { B.err = 'This browser page has no camera access.'; return false; }
    try { B.err = 'Starting the camera...'; uiStatus();
      stream = await navigator.mediaDevices.getUserMedia({ video: CAMV, audio: false });
      video = document.createElement('video'); video.muted = true; video.playsInline = true; video.srcObject = stream; await video.play(); B.vid = video; /* the setup window shapes its picture to this */
      B.err = 'Loading tracking...'; uiStatus();
      V = V || await import(new URL('./vision_bundle.mjs', BODY_BASE).href); fsr = fsr || await V.FilesetResolver.forVisionTasks(new URL('./wasm', BODY_BASE).href);
      running = true; B.err = ''; requestAnimationFrame(camLoop); uiStatus(); if (B.cfg.voice && !B.couch) voiceStart(); if (B.cfg.hands && !B.couch) mouseLoad(); return true; /* your free hand and your voice come on with the camera */
    } catch (e) { B.err = 'Camera did not start: ' + ((e && (e.name + ': ' + e.message)) || e); camStop(); uiStatus(); return false; }
  }
  function camStop() { running = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; if (video) video.srcObject = null; }
  function camMaybeStop() { if (B.couch ? !wants().pose : !B.bodyOn && !camWant()) { camStop(); handOff(); if (listening && B.couch) voiceStop(); } } /* closing the camera window leaves voice on (Zach, Dec 22: "it should be turned on since I need voice commands") */
  function ensure(k) { if (T[k]) return Promise.resolve(T[k]); if (TP[k]) return TP[k];
    const C = k === 'face' ? V.FaceLandmarker : k === 'hand' ? V.HandLandmarker : V.PoseLandmarker;
    const opt = gpu => ({ baseOptions: { modelAssetPath: new URL('./models/' + MODEL[k], BODY_BASE).href, delegate: gpu ? 'GPU' : 'CPU' }, runningMode: 'VIDEO', numFaces: 1, numHands: 1, numPoses: 1, outputFacialTransformationMatrixes: true });
    return TP[k] = C.createFromOptions(fsr, opt(true)).catch(() => C.createFromOptions(fsr, opt(false))).then(t => (T[k] = t)); }
  async function mouseLoad() { try { await ensure('pose'); await READER.load(V, fsr, BODY_BASE); } catch (e) { B.err = 'The hand reader did not load: ' + (e.message || e); uiStatus(); } }
  async function trackerOn(k) { if (!await camStart()) return false; try { if (k === 'hand') await mouseLoad(); else await ensure(k); } catch (e) { B.err = 'Tracking did not load: ' + (e.message || e); uiStatus(); return false; } uiStatus(); return true; }
  async function headStart() { B.yaw = null; B.need0 = true; return trackerOn('face'); }
  function headStop() { B.yaw = null; B.face = false; camMaybeStop(); }
  let tsLast = 0;
  function camLoop() {
    if (!running) return; requestAnimationFrame(camLoop);
    if (!video || video.readyState < 2) return; if (video.currentTime !== lastVT) { lastVT = video.currentTime; JOB.pose = JOB.face = true; frames++; }
    if (!JOB.pose && !JOB.face) return; const w = wants(); let ts = Math.max(performance.now(), tsLast + 1); tsLast = ts;
    const now = performance.now(); if (now - fpsT > 1000) { B.fps = Math.round(frames * 1000 / (now - fpsT)); frames = 0; fpsT = now; uiStatus(); }
    /* one tracker for each picture the game draws, never two: the body first, the head and hands on the next one (Zach, Dec 22: "no lag or quality dip"). If the
       computer is behind, the head waits at most 90 ms, but never goes twice in a row while the body is waiting: on a slow stretch that shut the body out completely and no throw was
       read. While your throwing hand is up the body goes first and the head waits longer */
    const armUp = TH.st !== 'idle' || TH.prev && now - TH.prev.t < 500 && (TH.prev.up > -0.15 || HH.hid), pose = JOB.pose && (JOB.last !== 'pose' || !(JOB.face && (w.face || w.hand) && now - JOB.ft > (armUp ? 300 : 90))); JOB.last = pose ? 'pose' : 'face'; if (pose) JOB.pose = false; else { JOB.face = false; JOB.ft = now; } if (!pose && !(w.face || w.hand)) return;
    if (!pose) {
    if (w.face && T.face) { let r = null; try { r = T.face.detectForVideo(video, ts); } catch (e) {}
      vgLips(r && r.faceLandmarks && r.faceLandmarks[0], video.videoWidth || 640, video.videoHeight || 480);
      if (!B.testHold) { const M = r && r.facialTransformationMatrixes && r.facialTransformationMatrixes[0];
        if (!M) B.face = false; else { B.face = true; const d = M.data || M; /* 4x4, column-major: yaw = atan2(R02, R22) */
          feedYaw(-Math.atan2(d[8], d[10]) / D2R); /* checked on a squeezed test face: a face turned to its own right reads +12 */ } } }
    if (w.hand && HM.on && B.lap && now - B.lap.t < 250 && READER.ready()) { const o = READER.handOf(video, B.lap.L, freeHand(), video.videoWidth || 640, video.videoHeight || 480); if (!B.testHold) feedShape(o); }
    else if (w.hand && sigLive() && B.lap && now - B.lap.t < 250 && READER.ready()) { const o = READER.handOf(video, B.lap.L, freeHand(), video.videoWidth || 640, video.videoHeight || 480); if (!B.testHold) sigFeed(wideL(B.lap.L, wideK()), o, now); }
    } else {
    const hm = w.hand && T.pose && mouseOK() && (HM.on || HM.up || now - (HM.look || 0) > 110); if (hm) HM.look = now; else if (w.hand && !B.testHold) mouseOK() || handOff(); /* hand down: about 9 looks a second is enough to see it come up */
    const cn = clapNeed(); if (w.pose && T.pose && (hm || cn || poseNeed() && (B.bodyOn || !phLive()))) { const ph = phLive(); let r = null; const ft = performance.now(); try { r = T.pose.detectForVideo(video, ts + 0.2); } catch (e) {} const L0 = r && r.landmarks && r.landmarks[0] || null, W0 = r && r.worldLandmarks && r.worldLandmarks[0] || null; if (!B.testHold) { B.lap = L0 && W0 ? { L: L0, W: W0, t: ft } : null; if (cn) feedClap(L0, ft, (video.videoWidth || 640) / (video.videoHeight || 480)); if (hm) { feedMouse(L0, ft, video.videoWidth || 640, video.videoHeight || 480); if (S.state === 'presnap' && !PB.open && !drawerKind && !poseNeed() && now - (B.chkT || 0) > 400) { B.chkT = now; partsFeed(L0, now); } } if (!ph && poseNeed()) { useSrc('lap'); feedPose(wideL(L0, wideK()), W0, ft, null, wideK()); } } if (B.bodyOn) bodyDraw(r); }
    else if (w.pose && T.pose && S.state === 'presnap' && !PB.open && !drawerKind && now - (B.chkT || 0) > 400) { B.chkT = now; let r = null; try { r = T.pose.detectForVideo(video, ts + 0.2); } catch (e) {} if (!B.testHold) partsFeed(r && r.landmarks && r.landmarks[0] || null, now); } /* before the snap: a look twice a second, only to tell you if you are in the picture */
    }
    const took = performance.now() - now; JOB.ms += (took - JOB.ms) * 0.1; JOB.owed += took; }
  const JOB = { pose: false, face: false, ft: 0, ms: 0, owed: 0 };
  /* the time tracking took since the last drawn picture. The game leaves it out when it decides if graphics are too heavy, so the camera never makes the picture softer */
  B.took = () => { const v = JOB.owed; JOB.owed = 0; return v; };
  B.perf = () => ({ camera: B.fps, tracking: +JOB.ms.toFixed(1), game: FPSG.v, body: picRate() }); /* pictures a second from the camera, ms each tracker takes, pictures a second the game draws */
  const FPSG = { n: 0, t: 0, v: 0 }; (function tick(t) { FPSG.n++; if (t - FPSG.t > 1000) { FPSG.v = Math.round(FPSG.n * 1000 / (t - FPSG.t)); FPSG.n = 0; FPSG.t = t; } requestAnimationFrame(tick); })(performance.now());
  /* the throw practice field: you stand still and throw. No running, no steps, no hand mouse unless you are pointing at the grass, and only the laptop reads you (Zach, Dec 22: pumping read as a run, walked him off the spot and past the line, where a throw no longer counts) */
  const fieldOn = () => !!(B.RG && B.RG.on) && !B.fieldRun; /* fieldRun: the field's Run side (setup.js) */
  const poseNeed = () => B.bodyOn || runner() || runLive() || spikeOK() || thLive() || stepLive() || B.cfg.room && S.state === 'live' && (B.cfg.throws || B.cfg.moves);
  /* one path for the camera and for tests: degrees, + = you turned to your right */
  function feedYaw(deg) {
    const nowT = performance.now(), dT = B.yT ? cl((nowT - B.yT) / 1000, 0.01, 0.2) : 0.033; B.yT = nowT; if (B.yaw != null) B.yV = (B.yV || 0) + (Math.abs(deg - (B.yR == null ? deg : B.yR)) / dT - (B.yV || 0)) * 0.3; B.yR = deg;
    const a = 1 - Math.exp(-dT * 2 * Math.PI * (0.9 + 0.09 * Math.max(0, (B.yV || 0) - 18))); B.yaw = B.yaw == null ? deg : B.yaw + (deg - B.yaw) * a; /* holding still: smoothed hard, so a small turn can move the view a lot without shaking. Turning: hardly smoothed at all, so it does not lag */
    if (B.need0) { B.c0 = B.yaw; B.need0 = false; }
    if (Math.abs(B.yaw - B.c0) < 3 && (B.yV || 0) < 15) B.c0 += (B.yaw - B.c0) * Math.min(1, dT / 8); /* looking about straight: the middle drifts back to where you look, over several seconds */
    const rel = B.yaw - B.c0, t = performance.now();
    /* snap looks: a flick counts only if it starts near the middle and goes past 10 degrees within 250 ms (the head coming back never counts) */
    if (Math.abs(rel) < 5) B.fl = { t, y: rel };
    else if (B.fl && Math.abs(rel) > 10 && t - B.fl.t < 250 && Math.sign(rel) !== 0) { B.zone = cl(B.zone + Math.sign(rel), -1, 1); B.fl = null; B.flick = t; }
    B.rel = rel; B.rear = Math.abs(rel) > 38;
  }
  B.feedYaw = feedYaw;
  B.recenter = () => { B.need0 = true; B.zone = 0; toastB('Head recentered'); };

  /* the head as an extra layer on S.yaw: take off what it added last frame, add what it adds now. The mouse keeps doing exactly what it did. */
  function active() {
    if (B.couch || B.cfg.head === 'off' || B.yaw == null) return false;
    if (S.state === 'presnap') return S.presnapView === 'eye' && !PB.open && !drawerKind;
    return S.state === 'live' && S.phase === 'pre' && !S.paused && !S.scramble && !S.releaseT;
  }
  /* how far a head turn swings the view. One steady speed all the way (Zach, Dec 22, after trying a curve: "the speeding up is weird", "the speed in the middle right now is
     pretty good"): the middle 3 degrees do nothing, then half his comfortable turn (headR, from setup) looks about 12 degrees over, and it keeps going at that rate up to the
     sideline (63 degrees). cfg.gain is the sensitivity on top: 2.5 is normal */
  const FULL = 1.1; function headCurve(r) { const H = B.cfg.headR || { l: 16, r: 16 }, lim = Math.max(9, r > 0 ? H.r : H.l), k = 24 / (lim - 3) * cl((B.cfg.gain || 2.5) / 2.5, 0.5, 2); return Math.sign(r) * Math.min(FULL, Math.max(0, Math.abs(r) - 3) * k * D2R); }
  B.headCurve = headCurve; B.headRange = (l, r) => { B.cfg.headR = { l: cl(Math.abs(+l) || 14, 7, 20), r: cl(Math.abs(+r) || 14, 7, 20) }; save(); return B.cfg.headR; };
  function headStep(dt, cur) {
    if (!(dt > 0)) dt = 1 / 60;
    if (B.Happ && S.yaw === 0 && B.lastY !== 0) B.Happ = 0; /* the game re-centred your eyes (a new snap, V, X): start the layer from there */
    let want = 0;
    if (active()) {
      if (B.cfg.head === 'snap') want = -B.zone * 0.62; /* S.yaw turns right when it goes DOWN (the mouse: yaw = -x) */
      else want = -headCurve(B.rel || 0);
      if (TH.st === 'stroke' || performance.now() - TH.last < 450 && TH.last > 0) want = B.H; /* your arm is coming through: the view holds still, because a throw moves your head a little. A pump fake lets go the moment it stops. It never touches where the ball goes */
      if (B.rear) want = B.H; /* a rear-view glance holds the view where it was */
    }
    const k = 1 - Math.exp(-dt * 11), step = cl((want - B.H) * k, -4 * dt, 4 * dt); /* smooth, and never faster than 4 rad/s (comfort) */
    B.H += step; if (Math.abs(B.H) < 1e-4 && !want) B.H = 0;
    if (cur) { if (B.Happ) { S.yaw -= B.Happ; B.Happ = 0; } B.lastY = S.yaw; return; } /* cursor aim: the head moves the cursor's target instead (see the wrapper) */
    S.yaw += B.H - B.Happ; B.Happ = B.H; B.lastY = S.yaw;
  }
  /* ---------------- the ball in your view follows your real hand (Zach, Dec 22: "why is that football just floating there") ----------------
     Only what you see: where the ball goes is read from your arm elsewhere. Unseen for a third of a second, it eases back to the usual corner. The depth is squeezed so
     a hand cocked by the ear stays in the picture instead of behind your eyes. The arm is the game's own dive arm, sleeve and glove, bent at your elbow. */
  const BH = { at: 0, wr: null, el: null, m: 1, k: 0, p: null, e: null, arm: null, bg: false }; B.BH = BH;
  const bhMap = v => [0.2 + v[0] * 0.95, -0.3 + v[1] * 0.85, -(0.62 + 0.95 * Math.max(-0.12, v[2]))];
  const phb0 = povHandBall, phbp0 = povHandBallPost;
  povHandBall = function (dt, seen) { const on = handBall.visible && handBall.parent === camera && S.state === 'live' && !S.fall && !S.paused, live = on && !!BH.wr && B.cfg.throws && !B.couch && performance.now() - BH.at < 350; dt = cl(dt || 0.016, 0.001, 0.1);
    BH.k = on ? cl(BH.k + (live ? dt * 6 : -dt * 3), 0, 1) : 0; if (!BH.k) { BH.p = null; if (BH.arm) BH.arm.visible = false; return phb0.call(this, dt, seen); }
    if (BH.wr) { const w = bhMap(BH.wr), e = bhMap(BH.el), a = 1 - Math.exp(-dt * 20); if (!BH.p) { BH.p = w; BH.e = e; } else for (let i = 0; i < 3; i++) { BH.p[i] += (w[i] - BH.p[i]) * a; BH.e[i] += (e[i] - BH.e[i]) * a; } }
    phb0.call(this, dt, false); const k = BH.k * BH.k * (3 - 2 * BH.k); if (!POVB.mv) { POVB.px = handBall.position.x; POVB.py = handBall.position.y; POVB.ps = handBall.scale.x; POVB.mv = true; } BH.z = handBall.position.z; BH.r = handBall.rotation.clone(); BH.mv = true;
    const c = Math.cos(B.H || 0), n = Math.sin(B.H || 0), f = handBall.userData.fk || 1, turn = q => { const x = q[0] * BH.m; return [(x * c - q[2] * n) * f, q[1] * f, q[2] * c + x * n]; } /* your body stays put when the view turns with your head */, P = turn(BH.p), E = turn(BH.e), H = handBall.position;
    H.set(H.x + (P[0] - H.x) * k, H.y + (P[1] - H.y) * k, H.z + (P[2] - H.z) * k); handBall.rotation.set(0.5 - 0.5 * cl(BH.p[1] + 0.3, -0.3, 0.6) * k, -0.5 * BH.m, 0.3 * BH.m);
    if (!BH.arm) { BH.arm = new THREE.Group(); const src = diveArms.arms[0].children; BH.lo = new THREE.Group(); BH.up = new THREE.Group(); const cp = (o, z, sx, sz) => { const m = src[o].clone(); m.position.z = z; m.scale.set(sx, o === 3 ? 0.8 : sx, sz); return m; }; BH.lo.add(cp(1, -0.5, 1, 1), cp(2, -0.88, 0.9, 0.1)); BH.gl = cp(3, 0, 1, 1.4); BH.up.add(cp(0, -0.5, 1, 1)); BH.arm.add(BH.lo, BH.up, BH.gl); camera.add(BH.arm); }
    if (!BH.arm.visible) { BH.arm.visible = true; diveArms.mats.sleeve.color.copy(lin(uniCols('off').jersey)); diveArms.mats.skin.color.copy(lin(COLORS.skin)); }
    const V = THREE.Vector3, h = new V(H.x + 0.045 * BH.m, H.y - 0.035, H.z + 0.05), e = new V(E[0] + 0.06 * BH.m, E[1] - 0.06, E[2] + 0.12), sd = turn([0.3, -0.52, 0.12]), s0 = new V(sd[0], sd[1], sd[2]), lay = (g, a, b) => { const d = b.clone().sub(a), l = Math.max(0.02, d.length()); g.position.copy(a); g.scale.set(1, 1, l); g.quaternion.setFromUnitVectors(new V(0, 0, -1), d.multiplyScalar(1 / l)); };
    if (k < 1) { const off = new V(0.5 * BH.m, -1.1, -0.5); e.lerp(off, 1 - k); s0.lerp(off, 1 - k); } lay(BH.lo, e, h); lay(BH.up, s0, e); BH.gl.position.copy(h); BH.gl.quaternion.copy(BH.lo.quaternion);
    BH.bg = ballGroup.visible; if (POVB.ball) ballGroup.visible = false; /* one ball: yours */ };
  povHandBallPost = function () { if (BH.mv) { BH.mv = false; handBall.position.z = BH.z; handBall.rotation.copy(BH.r); if (POVB.ball) ballGroup.visible = BH.bg; } phbp0.call(this); };
  /* sprinting widens the view a little */
  B.fovAdd = () => (B.cfg.head !== 'off' && B.yaw != null && S.state === 'live' && typeof qbP !== 'undefined' && Math.hypot(qbP.vx || 0, qbP.vz || 0) > 5.5) ? 6 : 0;
  /* the rear-view glance: a small picture of what is behind you, drawn after the main picture */
  let rearCam = null, rearEl = null; const qY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  function rearDraw() {
    const on = B.rear && B.cfg.head !== 'off' && B.yaw != null && (S.state === 'live' || (S.state === 'presnap' && S.presnapView === 'eye')) && !PB.open;
    if (!rearEl) { rearEl = document.createElement('div'); rearEl.id = 'bodyRear'; rearEl.textContent = 'Behind you'; document.getElementById('app').appendChild(rearEl); }
    rearEl.hidden = !on; if (!on) return;
    const sz = renderer.getSize(new THREE.Vector2()), w = Math.round(sz.x * 0.3), h = Math.round(w * 0.42), x = Math.round((sz.x - w) / 2), y = 110; /* three.js scissor counts from the bottom: just above the throw bar */
    if (!rearCam) rearCam = new THREE.PerspectiveCamera(70, 1, 0.3, 400); rearCam.aspect = w / h; rearCam.updateProjectionMatrix();
    rearCam.position.copy(camera.position); rearCam.quaternion.copy(camera.quaternion).multiply(qY);
    const qv = qbP.mesh.visible; qbP.mesh.visible = false;
    try { renderer.setScissorTest(true); renderer.setScissor(x, y, w, h); renderer.setViewport(x, y, w, h); renderer.render(scene, rearCam); } catch (e) {} finally { renderer.setScissorTest(false); renderer.setViewport(0, 0, sz.x, sz.y); qbP.mesh.visible = qv; }
    Object.assign(rearEl.style, { left: x + 'px', bottom: (y + h + 2) + 'px', width: w + 'px' });
  }

  /* ---------------- your free hand is the mouse (Zach, Dec 22: "I should be able to use my left hand and clench to click", "holding my arm down or up ... makes it scroll") ----------------
     The hand you don't throw with, on every screen that is not a live play. Your raised hand moves the pointer: a box about 40 cm wide in front of that shoulder is
     the whole screen, measured in shoulder widths so it feels the same near and far. Closing an open hand clicks what the pointer was on just before the hand
     started to close. The hand held past the top or bottom edge scrolls the panel under it, faster the longer and farther it is held.
     It is off until you squeeze that hand twice, held out at the screen, and the same double squeeze puts it away (Zach, Dec 22: "it's showing up with my left hand as I'm
     throwing"). HM.on = the hand is up and followed; HM.pw = the mouse is switched on. One squeeze clicks once it is clear a second one isn't coming.
     It never clicks while you throw or move: the throwing arm has to be quiet, the hands apart, and the open hand steady first. */
  const freeHand = () => B.cfg.hand === 'L' ? 'R' : 'L';
  const camWant = () => B.cfg.head !== 'off' || !!B.cfg.moves || !!B.cfg.throws || !!B.cfg.hsolo; /* what turns the camera on by itself: the hand mouse joins in, it never starts the camera for a visitor */
  const mouseOK = () => !!B.cfg.hands && !B.couch && (AF.open === 'pick' || RG.on && S.phase !== 'air' || S.state !== 'snapping' && !(S.state === 'live' && !S.paused)) && !(typeof CER !== 'undefined' && CER.on) && !(typeof PG !== 'undefined' && PG.on);
  const HM = { pw: false, sq: null, on: false, up: 0, down: 0, x: null, y: 0, dx: 0, dy: 0, t: 0, sw: 0, sh: [], hist: [], st: 'none', open: 0, shut: 0, shape: null, arm: false, busy: 0, rw: null, edge: 0, dir: 0, over: 0, hot: null, list: [], lt: 0 };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  B.shape = READER.shape;
  let handEl = null; const root = document.documentElement;
  const CLICKY = 'button,a[href],[role=button],[role=tab],[role=switch],.pcard,summary,label,input,select,[onclick],[data-say]';
  function hotSet(el) { if (HM.hot === el) return; if (HM.hot) HM.hot.classList.remove('hand-hot', 'hand-press'); HM.hot = el; if (el) el.classList.add('hand-hot'); }
  function handOff() { if (!HM.on && !handEl) return; HM.on = false; HM.st = 'none'; HM.arm = false; HM.dir = 0; HM.hist.length = 0; HM.x = null; hotSet(null); if (handEl) handEl.hidden = true; clearTimeout(HM.ot); HM.ot = setTimeout(() => { if (!HM.on) root.classList.remove('hand-on'); }, 2000); }
  function clickable(el) { const c = el && el.closest && el.closest(CLICKY); if (c && !c.disabled) return c; for (let e = el, n = 0; e && e !== document.body && n < 4; e = e.parentElement, n++) if (typeof e.onclick === 'function') return e; return null; }
  /* what the pointer means: the thing right under it, or the nearest button within 50 px, and it holds on a little so a shaky hand does not flicker between two */
  function aimAt(x, y, t) { const under = document.elementFromPoint(x, y), c = clickable(under); if (c) return c;
    if (t - HM.lt > 250) { HM.lt = t; HM.list = [...document.querySelectorAll(CLICKY)].filter(e => !e.disabled && e.offsetParent !== null || e.closest && e.closest('#csWin') && e.getClientRects().length); }
    let best = null, bd = 50; HM.list.forEach(e => { const r = e.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return; const nx = cl(x, r.left + 2, r.right - 2), ny = cl(y, r.top + 2, r.bottom - 2), d = Math.hypot(nx - x, ny - y) - (e === HM.hot ? 16 : 0); if (d < bd) { const u = document.elementFromPoint(cl(nx, 0, innerWidth - 1), cl(ny, 0, innerHeight - 1)); if (u && (u === e || e.contains(u))) { bd = d; best = e; } } }); return best; }
  function scroller(x, y, dir) { for (let k = 0; k < 12; k++) { let e = document.elementFromPoint(x, cl(y - dir * k * innerHeight * 0.07, 2, innerHeight - 3)); for (; e && e !== document.documentElement; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) return e; } const d = document.scrollingElement; return d && d.scrollHeight > d.clientHeight + 4 && getComputedStyle(d).overflowY !== 'hidden' ? d : null; }
  /* a click made by code: it counts as yours everywhere except for the mouse lock, which the browser only gives to a real click */
  function pressIt(el, x, y) { const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, detail: 1 };
    B.vSnap = true; B.handT = performance.now();
    try { if (!el) return; if (el.id === 'pResume') { goOn(); return; }
      if (el.classList.contains('pcard') && el.classList.contains('sel')) { el.dispatchEvent(new MouseEvent('dblclick', o)); B.did = 'Called the play'; return; }
      if (el.tagName === 'SELECT') { el.selectedIndex = (el.selectedIndex + 1) % el.options.length; el.dispatchEvent(new Event('change', { bubbles: true })); return; }
      if (el.tagName === 'INPUT' && el.type === 'range') { const r = el.getBoundingClientRect(), a = +el.min || 0, b = el.max === '' ? 100 : +el.max, s = +el.step || 1; el.value = a + Math.round(cl((x - r.left) / r.width, 0, 1) * (b - a) / s) * s; ['input', 'change'].forEach(n => el.dispatchEvent(new Event(n, { bubbles: true }))); return; }
      el.dispatchEvent(new MouseEvent('mousedown', o)); el.dispatchEvent(new MouseEvent('mouseup', o)); el.dispatchEvent(new MouseEvent('click', o)); B.did = 'Clicked ' + (el.dataset.say || (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30));
    } finally { B.vSnap = false; if ((S.state === 'live' || S.state === 'snapping') && settings.aim === 'look' && !S.lockFailed && !document.pointerLockElement) B.vSnapLive = true; HM.lt = 0; uiStrip(); } }
  B.pressIt = pressIt;
  /* the body points of one picture: where the hand is. sizes in pixels so the picture's shape does not matter */
  function feedMouse(L, t, w, h) { t = t || performance.now(); w = w || 640; h = h || 480; if (!mouseOK()) { handOff(); return; }
    const F = freeHand(), iF = F === 'L' ? [11, 15] : [12, 16], iT = F === 'L' ? [12, 16] : [11, 15], seen = p => p && (p.visibility == null || p.visibility > 0.5) && p.x > -0.03 && p.x < 1.03 && p.y > -0.03 && p.y < 1.03;
    if (!L || !L[iF[0]] || !seen(L[iF[1]])) { if (HM.on && t - HM.t > 350) handOff(); return; }
    const P = i => ({ x: L[i].x * w, y: L[i].y * h }), s = P(iF[0]), r = P(iF[1]), s2 = P(iT[0]), r2 = P(iT[1]), hip = L[23] && L[24] && L[23].visibility > 0.5 ? Math.abs((L[23].y + L[24].y) / 2 * h - (s.y + s2.y) / 2) * 0.72 : 0, sw0 = Math.max(dist(s, s2), hip, 20); HM.sw = HM.sw ? HM.sw + (sw0 - HM.sw) * 0.1 : sw0; const sw = HM.sw, dt = cl((t - HM.t) / 1000, 0.008, 0.12); HM.t = t;
    /* the throwing arm: moving fast, or both hands on the ball, and nothing clicks until it has been quiet */
    const md = { x: (s.x + s2.x) / 2, y: (s.y + s2.y) / 2 }; if (HM.rw) { const v2 = dist(r2, HM.rw) / sw / dt, vb = dist(md, HM.md) / sw / dt; if (v2 > 4 && seen(L[iT[1]])) HM.busy = t + 700; if (vb > 2) HM.busy = t + 500; } HM.rw = r2; HM.md = md; if (TH.st === 'stroke' || performance.now() - TH.last < 700 || seen(L[iT[1]]) && r2.y < s2.y + sw * 0.1 /* the ball is up by your ear */) HM.busy = t + 500;
    const two = seen(L[iT[1]]) && dist(r, r2) < sw * 0.5, u = (F === 'L' ? 1 : -1) * (r.x - s.x) / sw, v = (r.y - s.y) / sw; /* u = out to the side, v = down from the shoulder */
    const up = v < 1.2 && !two; if (up) { HM.down = 0; if (!HM.up) HM.up = t; } else { HM.up = 0; if (!HM.down) HM.down = t; }
    if (!HM.on) { if (!HM.up || t - HM.up < 200 || t < HM.busy) return; HM.on = true; HM.x = null; HM.hist.length = 0; HM.arm = false; root.classList.add('hand-on'); if (!handEl) { handEl = document.createElement('div'); handEl.id = 'bodyHand'; document.body.appendChild(handEl); } handEl.hidden = !HM.pw; }
    else if (HM.down && t - HM.down > 250 || t < HM.busy && TH.st === 'stroke') { handOff(); return; }
    { const W = B.lap && B.lap.W; HM.out = !W || W[iF[0]].z - W[iF[1]].z > 0.12; } /* held out toward the screen, not at your chest */
    if (handEl) handEl.hidden = !HM.pw || t < HM.busy; if (!HM.pw || t < HM.busy) hotSet(null);
    /* the box: 1.1 shoulder widths across, 0.9 down, a little to the outside of the shoulder and in front of the chest. Mirrored: your left is the screen's left */
    const nx = 0.5 + (F === 'L' ? -1 : 1) * (u - 0.1) / 1.1, ny = 0.5 + (v - 0.3) / 0.9;
    if (HM.x == null) { HM.x = nx; HM.y = ny; HM.dx = HM.dy = 0; }
    /* steady when the hand is slow, quick when it moves (one euro filter) */
    const al = c => { const q = 2 * Math.PI * c * dt; return q / (q + 1); }, ad = al(0.7); HM.dx += ((nx - HM.x) / dt - HM.dx) * ad; HM.dy += ((ny - HM.y) / dt - HM.dy) * ad; const sp = Math.hypot(HM.dx, HM.dy), a = al(0.6 + 3 * sp); HM.x += (nx - HM.x) * a; HM.y += (ny - HM.y) * a;
    if (!HM.shut) { HM.sx = cl(HM.x, 0, 1) * (innerWidth - 1); HM.sy = cl(HM.y, 0, 1) * (innerHeight - 1); } /* the pointer stays put while the hand is closed */
    HM.over = HM.shut ? 0 : HM.y > 1 ? HM.y - 1 : HM.y < 0 ? HM.y : 0; const dir = HM.pw && t > HM.busy && Math.abs(HM.over) > 0.02 ? Math.sign(HM.over) : 0; if (dir !== HM.dir) { HM.dir = dir; HM.edge = t; if (dir && !HM.rq) HM.rq = requestAnimationFrame(edgeRoll); }
    if (!HM.shut && HM.pw && t > HM.busy) hotSet(aimAt(HM.sx, HM.sy, t)); HM.hist.push({ t, x: HM.sx, y: HM.sy, el: HM.hot, sp }); while (HM.hist.length && t - HM.hist[0].t > 700) HM.hist.shift(); handDraw(); }
  function handDraw() { if (!handEl) return; handEl.style.left = HM.sx + 'px'; handEl.style.top = HM.sy + 'px'; handEl.className = HM.shut ? 'bh-shut' : HM.dir ? 'bh-roll' : HM.arm ? '' : 'bh-wait'; handEl.textContent = HM.dir ? HM.dir > 0 ? '\u25BC' : '\u25B2' : ''; }
  /* past the edge for 0.35 s, then it rolls: 250 px a second at first, up to about 1,800 */
  function edgeRoll(now) { HM.rq = 0; if (!HM.on || !HM.dir) { HM.rt = 0; return; } HM.rq = requestAnimationFrame(edgeRoll); const dt = HM.rt ? Math.min(0.1, (now - HM.rt) / 1000) : 0; HM.rt = now; const held = (performance.now() - HM.edge) / 1000 - 0.35; if (held < 0 || performance.now() - HM.t > 400) return;
    if (!HM.sc || !HM.sc.isConnected || HM.scT !== HM.edge) { HM.sc = scroller(HM.sx, HM.sy, HM.dir); HM.scT = HM.edge; HM.acc = 0; } if (!HM.sc) return; HM.acc += HM.dir * Math.min(1800, (250 + 450 * Math.min(held, 2.5)) * (1 + 2 * Math.min(0.4, Math.abs(HM.over)))) * dt; const px = Math.trunc(HM.acc); if (px) { HM.acc -= px; HM.sc.scrollTop += px; HM.lt = 0; } }
  /* the shape of the hand, read on its own from a cut-out of the picture: { n: fingers out, 0 to 4 } or null when it could not be read */
  function feedShape(o, t) { t = t || performance.now(); if (!HM.on) return; handBeat(t); if (!o) { if (HM.shut && t - HM.seenT > 500) shutEnd(); return; } HM.rd = (HM.rd || 60) + (Math.min(400, t - (HM.seenT || t)) - (HM.rd || 60)) * 0.2; const slow = HM.rd > 90; HM.seenT = t; /* on a slow stretch one clear picture has to be enough, or a quick squeeze is missed */
    if (o.n >= 3) { HM.fist = 0; HM.opens = (HM.opens || 0) + 1; if (HM.shut && HM.opens >= (slow ? 1 : 2)) shutEnd(); if (!HM.open) HM.open = t; if (!HM.arm && t - HM.open > 200) { HM.arm = true; handDraw(); } return; }
    HM.opens = 0; if (o.n > 1 || HM.shut) return; HM.fist = (HM.fist || 0) + (o.n === 0 ? 1 : 0.6); if (HM.fist === 1 || HM.fist === 0.6) HM.fistT = t; if (HM.fist < (slow ? 1 : 1.7)) return; /* two pictures in a row */
    HM.shut = t; HM.open = 0; const ok = HM.arm && t > HM.busy && t - HM.up > 400; HM.arm = false; const b = HM.hist.filter(q => q.t <= HM.fistT - 130).pop() || HM.hist[0]; if (!b) return; HM.sx = b.x; HM.sy = b.y; hotSet(b.el && b.el.isConnected ? b.el : null); if (HM.hot) HM.hot.classList.add('hand-press'); handDraw();
    const two = HM.sq && HM.sq.up && t > HM.busy; /* the second one comes too quickly for the open hand to settle */ if ((ok || two) && HM.out && b.sp < 2.5) { if (HM.sq && HM.sq.up && t - HM.sq.t < 1300 && HM.fistT - HM.sq.up < 600) { HM.sq = null; handPower(!HM.pw); return; } HM.sq = { t: HM.fistT, up: 0 }; } else HM.sq = null;
    HM.go = HM.pw && ok && b.sp <= 1.6 && !HM.dir && HM.hot ? { el: HM.hot, x: b.x, y: b.y, t } : null; }
  /* a click waits a moment: held closed for 0.35 s, or opened again and no second squeeze within 0.45 s */
  function handBeat(t) { const g = HM.go; if (!g) return; if (HM.shut ? t - g.t < 350 : HM.sq && HM.sq.up && t - HM.sq.up < 450) return; HM.go = null; if (HM.shut) HM.sq = null; if (!HM.pw || !g.el.isConnected || t < HM.busy) return; HM.n = (HM.n || 0) + 1; pressIt(g.el, g.x, g.y); }
  /* a word big enough to read from across the room, gone by itself */
  let noteEl = null, noteT = 0; function bigNote(a, b) { if (!noteEl) { noteEl = document.createElement('div'); noteEl.id = 'bodyNote'; noteEl.setAttribute('role', 'status'); noteEl.style.cssText = 'position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:100002;pointer-events:none;text-align:center;padding:18px 40px;background:rgba(10,12,18,.88);border-left:6px solid #ffd34d;color:#fff;font:italic 800 clamp(40px,6vw,84px)/1 "Barlow Condensed",Inter,sans-serif;white-space:nowrap'; document.body.appendChild(noteEl); } noteEl.innerHTML = esc(a) + '<div style="font:600 clamp(18px,2vw,28px)/1.3 Inter,sans-serif;margin-top:6px">' + esc(b) + '</div>'; noteEl.hidden = false; noteEl.style.display = ''; clearTimeout(noteT); noteT = setTimeout(() => { noteEl.style.display = 'none'; }, 1800); }
  function handPower(v, quiet) { HM.pw = !!v; HM.go = null; if (!v) { hotSet(null); HM.dir = 0; } if (handEl) handEl.hidden = !v || !HM.on; if (!quiet) { bigNote(v ? 'Hand mouse on' : 'Hand mouse off', v ? 'Squeeze once to click' : 'Squeeze twice to bring it back'); B.did = v ? 'Hand mouse on' : 'Hand mouse off'; } uiStrip(); }
  B.handPower = handPower;
  function shutEnd() { if (HM.shut && HM.sq && !HM.sq.up) HM.sq.up = HM.seenT; HM.shut = 0; HM.fist = 0; if (HM.hot) HM.hot.classList.remove('hand-press'); handDraw(); }
  setInterval(() => { if (HM.on && (!mouseOK() || performance.now() - HM.t > 600)) handOff(); }, 200);
  B.feedMouse = feedMouse; B.feedShape = feedShape; B.HM = HM;

  /* ---------------- hand signals in the pocket (Zach, Dec 22: "optional gestures too for me that are easy with left hand") ----------------
     Off until he turns them on. The free hand held up in front, away from the ball: a fist = bullet, open = touch. Held over the head for a second = pause.
     No signal = his arm decides. A spoken call wins, and nothing is read while he runs or while the arm is on its way. */
  const SG = { k: '', t: 0, hi: 0 }; const sigLive = () => !!B.cfg.signs && !B.couch && !S.paused && S.state === 'live' && S.phase === 'pre' && !S.crossed && !S.releaseT && !RN.on;
  function sigFeed(L, o, t) { const F = freeHand(), w = L[F === 'L' ? 15 : 16], sh = L[F === 'L' ? 11 : 12], el = L[F === 'L' ? 13 : 14], w2 = L[F === 'L' ? 16 : 15], sw = Math.max(0.06, Math.hypot((L[11].x - L[12].x) * 4 / 3, L[11].y - L[12].y)); if (!sigLive() || w.visibility != null && w.visibility < 0.5) { SG.k = ''; SG.hi = 0; return; }
    if (w.y < L[0].y - sw * 0.35 && w2.y > sh.y) { if (!SG.hi) SG.hi = t; if (t - SG.hi > 1000) { SG.hi = 0; holdOn(); } SG.k = ''; return; } SG.hi = 0;
    const near = Math.hypot((w.x - w2.x) * 4 / 3, w.y - w2.y) < sw * 0.7, up = w.y < el.y - sw * 0.1 && w.y < sh.y + sw * 0.8, k = !up || near || !o || TH.st === 'stroke' ? '' : o.n === 0 ? 'bullet' : o.n >= 4 ? 'touch' : ''; if (!k && up && !near && !o) return; /* one unread picture does not start the count again */
    if (k !== SG.k) { SG.k = k; SG.t = t; return; } if (!k || t - SG.t < 350 || B.call === k || B.callBy === 'voice' && B.call) return; B.call = k; B.callAt = S.t; B.callBy = 'hand'; flash(k.toUpperCase(), k === 'bullet' ? 'orange' : 'green'); B.did = (k === 'bullet' ? 'Fist: bullet' : 'Open hand: touch') + ', your next throw'; uiStrip(); }
  B.sigFeed = sigFeed;

  /* ---------------- "pause" and "go" by voice (Zach, Dec 22: "stop and go like pause so I can walk up to the laptop") ---------------- */
  let holdEl = null, holdN = 0; const inPlay = () => S.state === 'live' || S.state === 'snapping', pausedUp = () => { const p = document.getElementById('pause'); return !!(p && !p.hidden); };
  function holdShow(big, small) { if (!holdEl) { holdEl = document.createElement('div'); holdEl.id = 'bodyHold'; document.body.appendChild(holdEl); } holdEl.hidden = !big; holdEl.innerHTML = big ? '<b>' + big + '</b>' + (small ? '<span>' + small + '</span>' : '') : ''; }
  const word1 = k => esc((B.cfg.words[k] || k).split(',')[0].trim());
  function holdOn() { if (B.hold) return; holdN++; B.hold = true; B.holdPlay = inPlay(); if (B.holdPlay) { if (!S.paused || !pausedUp()) sp0(); if (document.pointerLockElement) document.exitPointerLock(); }
    if (window.SETUP && SETUP.hold && SETUP.on) SETUP.hold({ word: word1('go'), go: goOn }); else holdShow('PAUSED', 'Say <i>' + word1('go') + '</i> to keep going'); B.did = 'Paused'; uiStrip(); }
  function goOn() { if (B.cd) return; if (!B.hold && !(inPlay() && S.paused)) return false; B.cd = true; const n = ++holdN, end = () => { if (n !== holdN) return; B.cd = false; B.hold = false; holdShow(''); if (inPlay() && S.paused) { closeDrawer(); if (settings.aim === 'look' && !S.lockFailed && !document.pointerLockElement) B.vSnapLive = true; S.paused = false; const p = document.getElementById('pause'); if (p) p.hidden = true; updateHud(); } B.did = 'Go'; uiStrip(); };
    if (window.SETUP && SETUP.unhold && SETUP.on && !B.holdPlay) { SETUP.unhold(end); return true; }
    const step = k => { if (n !== holdN) return; if (!k) return end(); holdShow(String(k), ''); setTimeout(() => step(k - 1), 800); }; step(3); return true; }
  B.pause = holdOn; B.go = goOn;
  /* a spoken word clicks the button that says it: first the one marked for that word, then by its text, in the setup window if it is open */
  const SAY = { next: [/^next\b/i, /^continue\b/i, /^got it\b/i, /^done\b/i, /^start playing\b/i, /^go$/i, /^skip\b/i], redo: [/^redo\b/i, /again\b/i, /^restart\b/i, /^run it back\b/i], play: [/^play\b/i, /^start playing\b/i, /^start\b/i, /^call (it|this|the play)\b/i, /^resume\b/i, /^try it\b/i, /^next\b/i], back: [/^back\b/i, /^close\b/i, /^cancel\b/i], go: [/^go$/i, /^resume\b/i] };
  function sayClick(k) { const W = document.getElementById('csWin'), scope = W && !W.hidden && W.getClientRects().length ? W : document, vis = e => { if (e.disabled || !e.getClientRects().length) return false; const r = e.getBoundingClientRect(), u = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!u && (u === e || e.contains(u)); };
    const A = [...scope.querySelectorAll('[data-say],button,.btn,[role=button]')].filter(vis); let el = A.find(e => String(e.dataset.say || '').split(',').some(q => norm(q) === norm(k))); if (!el) for (const re of SAY[k] || []) { el = A.find(e => re.test((e.textContent || '').trim().replace(/^[^\w]+/, ''))); if (el) break; }
    if (!el) return false; const r = el.getBoundingClientRect(); pressIt(el, r.left + r.width / 2, r.top + r.height / 2); return true; }
  B.sayClick = sayClick;

  /* ---------------- Body check (groundwork for 87): your stick figure, and the hips, shoulders and head read live ---------------- */
  let bodyEl = null, bodyCv = null; const VIEW = { cv: null }; /* VIEW.cv = the setup window's own canvas */
  const turnOf = (a, b) => Math.atan2(b.z - a.z, b.x - a.x) / D2R; /* world points, left to right side: 0 = square to the camera */
  function elbow(a, b, c) { const v1 = { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }, v2 = { x: c.x - b.x, y: c.y - b.y, z: c.z - b.z }; const d = (v1.x * v2.x + v1.y * v2.y + v1.z * v2.z) / (Math.hypot(v1.x, v1.y, v1.z) * Math.hypot(v2.x, v2.y, v2.z) || 1); return Math.acos(cl(d, -1, 1)) / D2R; }
  function reads(L, Wd) { const hips = turnOf(Wd[24], Wd[23]), sh = turnOf(Wd[12], Wd[11]); return { hips, sh, armR: elbow(Wd[12], Wd[14], Wd[16]), armL: elbow(Wd[11], Wd[13], Wd[15]),
      feet: Math.max(L[27].y, L[28].y), hipX: (L[23].x + L[24].x) / 2, shY: (L[11].y + L[12].y) / 2, noseY: L[0].y, wristY: Math.max(L[15].y, L[16].y), torso: Math.abs((L[23].y + L[24].y) / 2 - (L[11].y + L[12].y) / 2) || 0.25 }; }
  /* ---------------- how well you are set up (Zach, Dec 21): a check or an X for each part of you, and one line on top that says if you are ready and what to do ---------------- */
  B.pt = {}; const partsFeed = (L, now) => READER.parts(B.pt, L, now, { hand: B.cfg.hand, seated: B.cfg.seated });
  /* the laptop's own view, plus whatever the phone sees better */
  function partsAll() { const a = B.pt, p = PH.up && B.cfg.phoneOn !== false && PH.pt && performance.now() - (PH.got || 0) < 1500 ? PH.pt : null, ok = {}, need = a.need || ['head', 'body', 'R', 'L', 'legs']; ['head', 'body', 'R', 'L', 'hips', 'legs'].forEach(k => { ok[k] = !!(a.ok && a.ok[k] || p && k !== 'head' && p.ok[k]); }); const all = need.every(k => ok[k]); return { ok, need, all, seen: !!(a.seen || p && p.seen), tip: all ? '' : a.tip || p && p.tip || 'Step into the picture' }; }
  function calState() { const P = partsAll(), C = B.cfg, T = C.th && C.th.done, steps = [[!!T && !C.th.starter, 'Practice throws', 'do Practice throws, so I learn your arm'], [!!C.max, 'Fastest throw', 'open Throw spots and throw your fastest three times']]; if (PH.up) steps.push([!!PH.sq, 'Phone squared up', 'open Add phone and square up']); const left = steps.filter(s => !s[0]), n = steps.length - left.length;
    const acc = afWords(); return !P.all ? { c: 'no', h: P.seen ? '\u2717 Not enough of you yet' : '\u2717 I can\u2019t see you', t: P.tip, P } : left.length ? { c: 'mid', h: 'I can see you. ' + n + ' of ' + steps.length + ' set up', t: 'Next: ' + left[0][2], P } : { c: 'ok', h: '\u2713 All good, you\u2019re calibrated', t: acc || 'Ready to play', P }; }
  function calBar() { const e = document.getElementById('bcStat'); if (!e) return; const s = calState(), h = '<div class="cs-h ' + s.c + '"><b>' + esc(s.h) + '</b><span>' + esc(s.t) + '</span></div><div class="cs-p">' + READER.chips(s.P.ok, s.P.need, B.cfg.hand) + '</div>'; if (h !== calBar.h || !e.firstChild) { calBar.h = h; e.innerHTML = h; }
    if (PH.up && (s.h + s.t !== PH.calS)) { PH.calS = s.h + s.t; PH.K.tell({ cal: { c: s.c, h: s.h, t: s.t } }); } }
  /* the same thing, small, while you play: before each snap */
  function camPill() { const on = !B.couch && (B.cfg.throws || B.cfg.moves) && S.state === 'presnap' && !PB.open && !drawerKind && !B.bodyOn && running && B.chkT; let e = document.getElementById('camPill'); if (!on) { if (e) e.hidden = true; return; } if (!e) { e = document.createElement('div'); e.id = 'camPill'; document.getElementById('app').appendChild(e); } const s = calState(), t = s.c === 'no' ? '\u2717 ' + s.t : '\u2713 Camera sees you'; e.hidden = false; e.className = s.c === 'no' ? 'no' : 'ok'; if (e.textContent !== t) e.textContent = t; }
  setInterval(camPill, 250);
  B.calState = calState; B.partsFeed = partsFeed;
  function bodyDraw(r) { const cv = VIEW.cv || bodyCv; if (!cv || !video) return; if (video.videoWidth) { const h = bodyCv && Math.round(bodyCv.width * video.videoHeight / video.videoWidth); if (bodyCv) if (bodyCv.height !== h) bodyCv.height = h; const v = VIEW.cv, r = video.videoWidth / video.videoHeight; if (v && Math.abs(v.width / v.height - r) > 0.03) v.height = Math.round(v.width / r); } const g = cv.getContext('2d'), W = cv.width, H = cv.height;
    const headOn = B.cfg.head !== 'off' && B.face && B.rel != null, RS = READER.read(video, video.videoWidth || 640, video.videoHeight || 480, r, performance.now()); /* with Head on, show exactly what the game uses */
    partsFeed(r && r.landmarks && r.landmarks[0] || null, performance.now()); READER.draw(g, W, H, video, r, { mirror: true, head: headOn ? B.rel : null, parts: B.pt, hand: B.cfg.hand }); calBar();
    const ph = phLive() && PH.out; let L = r && r.landmarks && r.landmarks[0], Wd = r && r.worldLandmarks && r.worldLandmarks[0]; trail(g, W, H, L); ghostFeed(g, W, H, L); if (VIEW.cv && bodyCv && bodyEl && !bodyEl.hidden) bodyCv.getContext('2d').drawImage(cv, 0, 0, bodyCv.width, bodyCv.height); B.hdNow = headOn ? B.rel : RS.head ? RS.head.yaw : null; if (ph) { L = ph.L; Wd = ph.W; } else figDraw(wideL(L, wideK()), Wd, B.hdNow); /* with the phone on, its pictures move the QB */ const out = document.getElementById('bcRead');
    bcMsg(!L || !Wd ? 'I can\u2019t see you. Step into the picture: your head, shoulders and throwing arm.' : ''); if (!L || !Wd) return;
    const R = reads(L, Wd), head = headOn ? B.rel : RS.head ? RS.head.yaw : null, handW = k => RS.hand[k] ? READER.NAME[RS.hand[k].st] : 'not seen', turn = v => Math.abs(v) < 8 ? 'square to the screen' : 'turned ' + Math.round(Math.abs(v)) + ' degrees to your ' + (v > 0 ? 'left' : 'right'); /* + = your left: that shoulder is farther from the camera */
    if (out) out.innerHTML = '<b>Hips</b> (where you run): ' + turn(R.hips) + '<br><b>Shoulders</b> (where you face): ' + turn(R.sh) + '<br><b>Head</b> (where you look): ' + (head == null ? READER.ready() ? 'not seen' : 'loading...' : Math.abs(head) < 8 ? 'straight ahead' : 'turned ' + READER.headWords(head)) + '<br><b>Hands</b>: right ' + handW('R') + ', left ' + handW('L') +
      '<br><b>Throwing arm</b> (' + (B.cfg.hand === 'L' ? 'left' : 'right') + '): ' + ((B.cfg.hand === 'L' ? R.armL : R.armR) > 160 ? 'fully extended' : Math.round(B.cfg.hand === 'L' ? R.armL : R.armR) + ' degrees at the elbow') + '<br><b>Feet</b>: ' + (M.air ? 'off the ground' : 'on the ground');
  }
  /* ---------------- the QB copies you (Zach, Dec 21: "read my movements and put it right into the game") ----------------
     The game's own QB model in a small view of its own, posed straight from the pose tracker's world points: every limb points where yours does, hips and
     shoulders turn with yours, he gets as low as you do and leaves the floor when you do. Seen from behind, so his left is your left. Nothing is triggered here. */
  const FIG = { on: false, c: null }; let figP = null;
  function figMake() { const cv = document.createElement('canvas'); cv.style.cssText = 'width:100%;height:260px;display:block;border-radius:8px'; const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.outputEncoding = THREE.sRGBEncoding; R.setClearColor(0x1d3a29);
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 320 / 260, 0.1, 30); cam.position.set(1.1, 1.75, -4.3); cam.lookAt(0, 0.98, 0); sc.add(new THREE.HemisphereLight(0xffffff, 0x405040, 0.95)); const d = new THREE.DirectionalLight(0xffffff, 0.75); d.position.set(2, 4, -3); sc.add(d);
    const gr = new THREE.GridHelper(8, 8, 0x5f8a6c, 0x35563f); sc.add(gr); const m = makeModel('off', 9); scene.remove(m.root); sc.add(m.root); m.root.rotation.order = 'YXZ'; m.body.frustumCulled = false; Object.assign(FIG, { cv, R, sc, cam, m, on: true, HIPY: m.legL.position.y, leg: Math.abs(m.kneeL.position.y), shin: Math.abs(m.footL.position.y) }); }
  function figHost() { const h = document.getElementById('mtFig'); if (!h || FIG.big) return; try { if (!FIG.on) figMake(); if (FIG.cv.parentNode !== h) h.appendChild(FIG.cv); const w = h.clientWidth || 320; FIG.R.setSize(w, 260, false); FIG.cam.aspect = w / 260; FIG.cam.updateProjectionMatrix(); FIG.R.render(FIG.sc, FIG.cam); } catch (e) { console.error(e); } }
  function figPose(Wd, L, head) { const m = FIG.m, V3 = THREE.Vector3, v = k => { const p = Wd[k]; return new V3(p.x, -p.y, -p.z); }, raw = {}; [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach(k => { raw[k] = v(k); if (figP && figP[k]) raw[k].lerpVectors(figP[k], raw[k], 0.65); }); figP = raw; const q = raw, dir = (a, b) => q[b].clone().sub(q[a]).normalize(), DN = new V3(0, -1, 0);
    const hipM = q[23].clone().add(q[24]).multiplyScalar(0.5), shM = q[11].clone().add(q[12]).multiplyScalar(0.5), up = shM.sub(hipM).normalize();
    const frame = (r, l, u) => { const x = q[l].clone().sub(q[r]).normalize(), z = x.clone().cross(u).normalize(), y = z.clone().cross(x).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); }; /* x = your left, z = the way you face */
    const Y = new V3(0, 1, 0), qh = frame(24, 23, Y), qu = frame(24, 23, up), qc = frame(12, 11, up); const mid = qu.clone().slerp(qc, 0.35);
    /* the model's x < 0 side is his right */
    const th = [dir(24, 26), dir(23, 25)], sn = [dir(26, 28), dir(25, 27)], legs = [[m.legL, m.kneeL, m.footL], [m.legR, m.kneeR, m.footR]], low = th.map((a, i) => -(a.y * FIG.leg + sn[i].y * FIG.shin)); const sole = FIG.HIPY - FIG.leg - FIG.shin, hop = M.air && M.foot0 != null ? cl((M.foot0 - Math.max(L[27].y, L[28].y)) / 0.25 * 0.5, 0, 0.8) : 0, hy = Math.max(low[0], low[1]) + sole + hop;
    m.pelvis.position.y = m.upper.position.y = hy; m.pelvis.quaternion.copy(qh); m.upper.quaternion.copy(mid); m.chest.quaternion.copy(mid.clone().invert().multiply(qc));
    legs.forEach(([a, b, c], i) => { const sx = i ? 0.11 : -0.11, o = new V3(sx, 0, 0).applyQuaternion(qh); a.position.set(o.x, hy + o.y, o.z); const lq = new THREE.Quaternion().setFromUnitVectors(DN, th[i].clone().applyQuaternion(qh.clone().invert())), wq = qh.clone().multiply(lq); a.quaternion.copy(wq); const kq = new THREE.Quaternion().setFromUnitVectors(DN, sn[i].clone().applyQuaternion(wq.clone().invert())); b.quaternion.copy(kq); c.quaternion.copy(wq.multiply(kq).invert().multiply(qh)); });
    [[m.armL, m.elbowL, 12, 14, 16], [m.armR, m.elbowR, 11, 13, 15]].forEach(([a, b, s1, e1, w1]) => { const aq = new THREE.Quaternion().setFromUnitVectors(DN, dir(s1, e1).applyQuaternion(qc.clone().invert())); a.quaternion.copy(aq); const wq = qc.clone().multiply(aq); b.quaternion.setFromUnitVectors(DN, dir(e1, w1).applyQuaternion(wq.invert())); });
    const sh = turnOf(Wd[12], Wd[11]), hd = head == null ? 0 : cl(-head - sh, -75, 75); m.head.quaternion.setFromAxisAngle(Y, hd * D2R); m.shadow.position.set(0, 0.02, 0); FIG.hy = hy; const RO = B.cfg.room, c = RO ? roomMid(RO) : FIG.c || (FIG.c = RM.x != null ? [RM.x, RM.z] : null); if (c && RM.x != null) { m.root.position.x = cl(RM.x - c[0], -1.6, 1.6); m.root.position.z = cl(c[1] - RM.z, -1.6, 1.6); }
    const key = JSON.stringify(RO || 0); if (key !== FIG.rk) { FIG.rk = key; if (FIG.ln) { FIG.sc.remove(FIG.ln); FIG.ln = null; } if (RO) { FIG.ln = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(RO.map(p => new V3(p[0] - c[0], 0.03, c[1] - p[1]))), new THREE.LineBasicMaterial({ color: 0xffd34d })); FIG.sc.add(FIG.ln); } } if (FIG.ln) FIG.ln.material.color.setHex(RM.warn ? 0xff4a3d : 0xffd34d); roomLive(); }
  function figDraw(L, Wd, head) { if (!FIG.on || !FIG.cv.isConnected || !L || !Wd) return; try { figPose(Wd, L, head); if (DG.on) dgPose(FIG.at || performance.now()); else FIG.R.render(FIG.sc, FIG.cam); } catch (e) { if (!FIG.err) console.error(FIG.err = e); } }
  B.FIG = FIG; B.figDraw = figDraw; B.figHost = figHost;
  /* one card: the camera view on the left, and beside it the check, the practice round, the move test or the throw spots */
  const bcMsg = t => { const e = document.getElementById('bcMsg'); if (e) { e.textContent = t || ''; e.hidden = !t; } };
  async function bodyOpen(tab) { if (!bodyEl) { bodyEl = document.createElement('div'); bodyEl.id = 'bodyCheck';
      bodyEl.innerHTML = '<div class="bc-card" role="dialog" aria-label="Camera"><div class="bc-top"><b>Camera</b><span class="bc-tabs">' + [['check', 'What it sees'], ['cal', 'Practice throws'], ['moves', 'Move test'], ['map', 'Throw spots'], ['room', 'Your spot'], ['phone', 'Add phone']].map(([k, t]) => '<button type="button" class="bs-more" data-tab="' + k + '">' + t + '</button>').join('') + '</span><button type="button" class="bs-more" id="bcX">Close</button></div><div id="bcStat" aria-live="polite"></div><div class="bc-main"><div class="bc-view"><canvas width="640" height="480"></canvas><div id="bcMsg">Starting the camera...</div><div id="mtFlash" aria-live="polite"></div></div><div id="bcSide"></div></div></div>';
      document.body.appendChild(bodyEl); bodyCv = bodyEl.querySelector('canvas'); bodyEl.querySelector('#bcX').onclick = bodyClose; bodyEl.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => bodyTab(b.dataset.tab); }); }
    bodyEl.hidden = false; B.bodyOn = true; bodyTab(typeof tab === 'string' ? tab : 'check'); if (!await trackerOn('pose')) { bcMsg(B.err); return; }
    READER.load(V, fsr, BODY_BASE).catch(e => { B.err = 'The head and hand reader did not load: ' + (e.message || e); uiStatus(); }); }
  function bodyTab(k) { const again = k === 'fast'; if (again) k = 'map'; mtStop(); if (k !== 'cal') TH.cal = null; bodyEl.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === k)); document.getElementById('bcSide').innerHTML = k === 'check' ? '<div id="mtFig"></div><div id="bcRead"></div>' : '';
    if (k === 'cal') { TH.cal = { i: 0, got: {} }; TH.lastS = null; calUI(); } if (k === 'moves') mtStart('spam'); if (k === 'map') mtStart(B.cfg.max && !again ? 'map' : 'fast'); B.tab = k; RM.set = null; if (k !== 'room') B.ghost = null; if (k === 'room') roomUI(); phTab(k === 'phone'); figHost(); }
  function bodyClose() { mtStop(); phTab(false); RM.set = null; B.ghost = null; roomClear(); B.bodyOn = !!VIEW.cv; if (TH.cal) TH.cal = null; if (bodyEl) bodyEl.hidden = true; camMaybeStop(); }
  B.bodyOpen = bodyOpen;

  /* ---------------- body moves (Zach, Dec 19): only when you are the runner past the line, so dropback turns and throws never fire one ----------------
     spin = a hop with the shoulders whipped around (90 degrees or more off square during the hop: the camera loses you past about 120, so a full 180 cannot be
     measured); dive = both arms straight out at shoulder height or higher, head dropped to the shoulders; juke = a quick hop sideways (the hips move a tenth of
     the picture in under a quarter second). Each one calls the same move the keys do (qbSpin, qbDive, qbJuke with A or D held). 0.8 s between moves. */
  const runner = () => !!B.cfg.moves && !B.couch && !!B.testRunner || !!B.cfg.moves && !B.cfg.seated && !B.couch && S.state === 'live' && S.carrier === qbP && S.crossed && !S.paused;
  const M = { hist: [], foot0: null, air: false, last: 0, hopT: 0, maxSh: 0, did: null };
  const TUNE = k => cl((B.cfg.tune || {})[k] || 1, 0.6, 1.5); /* 1 = as built; more = the move needs a bigger motion (it learns from "wrong" and "missed") */
  const NAMES = { spin: 'spin', dive: 'dive', juke: 'juke', slide: 'slide', duck: 'duck', spike: 'spike' };
  const locked = kind => performance.now() - M.last < (kind === M.lastK ? 800 : 200);
  function fire(kind, dir, evT) { const t = performance.now(); if (locked(kind)) return; /* back to back moves: only the same move has to wait */ if (MT.on) { M.last = t; M.lastK = kind; LV.dir = dir; LV.soon = false; M.hist.length = 0; mtRead(kind === 'juke' ? (dir > 0 ? 'jukeR' : 'jukeL') : kind, evT || t); return; } if (isOff(kind) || kind === 'hurdle') return; /* no hurdle in the game: the move test only times it */ M.last = t; M.lastK = kind; M.hist.length = 0; M.did = kind; M.didT = t; M.q = null;
    if (!B.testRunner && kind !== 'spike' && !mvOK(kind)) { M.q = { kind, dir, t }; return; } play(kind, dir); }
  /* a move read while the last one is still playing waits for it (0.7 s at most) instead of being lost */
  const mvOK = k => runMoveOK() && (k === 'juke' ? S.t >= (S.mvReady || 0) : k === 'spin' ? S.t >= (S.mvReady || 0) && S.t >= (S.spinReady || 0) : k === 'duck' ? S.t >= (S.trkReady || 0) && S.t >= (S.mvReady || 0) - CONFIG.scramble.cooldown + 0.35 : true);
  function runQ() { const q = M.q; if (!q) return; if (performance.now() - q.t > 700 || !runner()) { M.q = null; return; } if (mvOK(q.kind)) { M.q = null; play(q.kind, q.dir); } }
  function play(kind, dir) {
    if (kind === 'spin') qbSpin(); else if (kind === 'dive') qbDive(); else if (kind === 'slide') qbSlide(); else if (kind === 'duck') qbTruck();
    else if (kind === 'spike') { if (!tmSpike()) return; }
    else if (kind === 'juke') { const k = dir > 0 ? 'd' : 'a'; KEYS[k] = true; try { qbJuke(); } finally { setTimeout(() => { KEYS[k] = false; }, 160); } }
    B.did = 'Body move: ' + kind + (kind === 'juke' ? (dir > 0 ? ' right' : ' left') : '') + ' (say "wrong" if it was not)'; uiStrip(); }
  /* spike: only in the 2-minute drill with the clock running, at the line or on the result card (where B does it) */
  const spikeOK = () => !!B.cfg.moves && !B.cfg.seated && !B.couch && S.mode === 'drive' && S.tm && !S.tm.over && S.tm.run && (S.state === 'presnap' || S.state === 'result') && !drawerKind && !(PB.open && PB.ctx !== 'call');
  /* ball security (Zach, Dec 19): as the runner, both hands tight to your chest = fewer fumbles; one hand out away from your body = more */
  function secureRead(L) { const shW = Math.abs(L[11].x - L[12].x) || 0.1, cx = (L[11].x + L[12].x) / 2, shY = (L[11].y + L[12].y) / 2, hipY = (L[23].y + L[24].y) / 2;
    const near = w => Math.abs(w.x - cx) < shW * 0.75 && w.y > shY - 0.02 && w.y < hipY; const out = w => Math.abs(w.x - cx) > shW * 1.3 || w.y > hipY + 0.05;
    const a = L[15], b = L[16]; return near(a) && near(b) && Math.hypot(a.x - b.x, a.y - b.y) < shW * 0.9 ? 'tight' : out(a) || out(b) ? 'loose' : 'ok'; }
  /* any distance (Zach, Dec 22: "it should just work in general with however far I am from the camera"). Two things happen before anything is read:
     1. sideways and up-and-down motion is measured against the size of your own body in the picture, so a hop is the same hop up close and across the room;
     2. when your feet are out of the picture, jumping is read from your shoulders and hips rising together over where they usually are, instead of your feet. */
  /* 3. when your hips are out of the picture too (sitting close at a desk), your size comes from your shoulders, and only your head, hands and throwing arm are read:
        a hop, a dip or a turn of the hips the camera has to guess at would fire moves you never made. */
  const NB = { k: 1, legs: null, hips: null, hn: 0, sw: 0, n: 0, up: [], st: null };
  const inPic = p => (p.visibility == null || p.visibility > 0.4) && p.y > -0.03 && p.y < 1.03 && Math.abs(p.x - 0.5) < 0.5 * xk + 0.03;
  function nearRead(L, R, t) { if (NB.t == null || t - NB.t > 1000) { NB.st = null; NB.up = []; NB.k = 0; NB.hips = null; NB.sw = 0; } const dt = NB.t == null ? 0 : Math.min(0.2, (t - NB.t) / 1000); NB.t = t;
    { const sw = Math.hypot((L[11].x - L[12].x) * 4 / 3, L[11].y - L[12].y); NB.sw = sw > NB.sw ? NB.sw ? NB.sw + (sw - NB.sw) * (1 - Math.exp(-dt / 0.2)) : sw : NB.sw + (sw - NB.sw) * (1 - Math.exp(-dt / 6)); /* turning sideways does not make you smaller */ const hs = [23, 24].every(i => inPic(L[i]) && L[i].y < 1); if (NB.hips == null) NB.hips = hs; if (hs === NB.hips) NB.hn = 0; else if (++NB.hn > 6) { NB.hips = hs; NB.hn = 0; NB.k = 0; NB.st = null; NB.up = []; M.hist.length = 0; M.sh0 = null; M.low = M.deep = M.dipMax = 0; } if (!NB.hips) { R.torso = Math.max(0.1, NB.sw * 1.35); R.hips = 0; } }
    const T = !NB.hips ? R.torso : Math.hypot((L[11].x + L[12].x - L[23].x - L[24].x) / 2 * 4 / 3, R.torso), k = cl(T / 0.24, 0.5, 3); NB.k = NB.k ? NB.k + (k - NB.k) * (1 - Math.exp(-dt / (k > NB.k ? 0.4 : 2.5))) : k; /* bending over makes you look small for a moment: shrink slowly */
    const see = inPic(L[27]) && inPic(L[28]); if (NB.legs == null) NB.legs = see; if (see === NB.legs) NB.n = 0; else if (++NB.n > 9) { NB.legs = see; NB.n = 0; M.foot0 = null; M.air = false; NB.st = null; NB.up = []; }
    R.hipX = 0.5 + (R.hipX - 0.5) / NB.k; if (!NB.hips) { R.feet = 0.9; return; } if (NB.legs) { R.feet = 0.9 - (0.9 - R.feet) / NB.k; return; }
    /* where they usually are = the highest level held for 0.7 s (longer than any hop), sinking back only slowly, so getting up from a slide is not a jump */
    const hipY = (L[23].y + L[24].y) / 2, U = NB.up; U.push([R.shY, hipY, t]); while (t - U[0][2] > 700) U.shift(); if (U.length < 6) { R.feet = 0.9; return; } const lo = i => Math.max(...U.map(u => u[i])); if (!NB.st) NB.st = [lo(0), lo(1)];
    [0, 1].forEach(i => { const v = lo(i); NB.st[i] = v < NB.st[i] ? v : NB.st[i] + (v - NB.st[i]) * dt / 10; }); R.feet = 0.9 - Math.max(0, Math.min(NB.st[0] - R.shY, NB.st[1] - hipY)) / NB.k; }
  B.NB = NB;
  /* what he can use from where he stands: his arm, head, hops and dips need him from the head to the hips; only pocket steps and running in place need his feet */
  function canRead() { const P = partsAll(), up = !!P.ok.body && !!P.ok[B.cfg.hand === 'L' ? 'L' : 'R'], both = up && P.ok.R && P.ok.L, hips = both && !!P.ok.hips, legs = !!P.ok.legs && hips, need = 'Back up a little to add this', why = { jump: ' (it needs your hips)', moves: ' (it needs your hips and both arms)', low: ' (it needs your hips and both arms)', steps: ' (it needs your feet)' }; const list = [['head', 'Looking around', !!P.ok.head], ['throws', 'Throws', up], ['pump', 'Pump fake', up], ['jump', 'Jump throw', up && !!P.ok.hips], ['moves', 'Juke, spin, duck, dive', hips], ['low', 'Slide', hips], ['steps', 'Pocket steps', legs && up]].map(([k, name, ok]) => ({ k, name, ok: !!ok, need: ok ? '' : up && why[k] ? need + why[k] : P.tip })); return { ok: up, tip: up ? '' : P.tip, list, legs }; }
  B.canRead = canRead;
  /* redo or move on without touching anything: the right hand held over the head for a second = next, the left = redo. Both up, or a throw going by, is neither. Returns a cancel */
  let CH = null; function chooseFeed(L, R, t) { const top = L[0].y - R.torso * 0.12, up = i => (L[i].visibility == null || L[i].visibility > 0.4) && L[i].y < top, r = up(16), l = up(15), k = r === l ? '' : r ? 'next' : 'redo'; if (k !== CH.k) { CH.k = k; CH.t = t; } if (k && t - CH.t >= 900) { const f = CH.cb; CH = null; lvTell(f, k); } }
  B.choose = cb => { const me = CH = { cb, k: '', t: 0 }; return () => { if (CH === me) CH = null; }; };
  /* one path for the camera and for tests: 33 pose points (picture) + 33 world points (meters), or nulls */
  function feedPose(L, Wd, at, pos, k) { xk = k || 1; /* at = when the picture came in; pos = where you stand, when the phone already worked it out */
    if (B.hold) L = null; /* paused: your body does nothing until "go" */
    if (!L || !Wd) { if (RM.warn && !/view/.test(RM.warn)) roomClear(); RM.want = null; M.hist.length = 0; M.sec = null; if (B.hold || !TH.prev || (at || performance.now()) - TH.prev.t > 350) { TH.prev = null; TH.st = 'idle'; } return; } /* losing you for a picture or two, a hand crossing your face, does not drop a throw */ const t = at || performance.now(), R = reads(L, Wd); nearRead(L, R, t);
    { const z0 = RM.x == null || t - RM.t > 1000 ? null : RM.z; if (M.tp == null || t - M.tp > 1000) M.foot0 = M.sh0 = null; M.tp = t; try { roomFeed(L, Wd, t, pos); } catch (e) { console.error(e); } if (z0 && RM.z && !pos && NB.legs) { const k = z0 / RM.z, f = M.foot0 != null ? 0.5 + (M.foot0 - 0.5) * k : null; if (f != null && Math.abs(R.feet - f) <= Math.abs(R.feet - M.foot0)) { M.foot0 = f; if (M.sh0 != null) M.sh0 = 0.5 + (M.sh0 - 0.5) * k; } } /* only when the feet really moved that way: a crouch can fool the size */ } /* walking back makes your feet rise in the picture: that is not a hop, and walking up is not a duck */
    if (M.foot0 == null || R.feet > M.foot0) M.foot0 = R.feet; else M.foot0 += (R.feet - M.foot0) * 0.03; /* the floor: the lowest the feet have been lately */
    const tu = TUNE, air = M.foot0 - R.feet > 0.035 * tu('spin'); if (air && !M.air) { M.hopT = t; M.maxSh = 0; M.hopX = R.hipX; M.hopDone = false; } if (!air && M.air) M.landT = t; M.air = air; /* landing from a hop bends the knees: no duck or slide read for half a second after */ if (air) M.maxSh = Math.max(M.maxSh, Math.abs(R.sh));
    if (M.sh0 == null) M.sh0 = R.shY; else if (M.foot0 - R.feet < 0.015 && t - (M.landT || 0) > 100) M.sh0 = R.shY < M.sh0 ? R.shY : M.sh0 + (R.shY - M.sh0) * 0.01; /* standing height: the highest the shoulders have been lately with the feet down (a jump is not taller) */
    M.hist.push({ t, x: R.hipX, y: R.shY }); while (M.hist.length && t - M.hist[0].t > 400) M.hist.shift();
    const drop = (R.shY - M.sh0) / R.torso; /* how far the shoulders sank, in torso lengths */ M.drop = drop; M.L = L; FIG.at = t;
    if (CH) chooseFeed(L, R, t);
    try { runFeed(L, Wd, R, t); } catch (e) { console.error(e); }
    try { thFeed(Wd, R, t, L); } catch (e) { console.error(e); }
    if (MT.on) { const w = MT.w; const ak = (MT.ask || LV.ask || {}).k; w.body = w.body || (ak && armKind(ak) && ak !== 'jump' ? [0, 11, 12] : [0, 11, 12, 23, 24]).every(k => inPic(L[k])); if (!NB.hips) { } else if (air) { w.air = Math.max(w.air, M.foot0 - R.feet); w.sh = Math.max(w.sh, Math.abs(R.sh)); seen('spin', Math.abs(R.sh) / 90); } else if (t - (M.landT || 0) >= 500) { seen('slide', drop / 0.55); seen('duck', drop / 0.25); }
      const both = Math.min(R.armR, R.armL); if (R.wristY < R.shY + 0.03) { w.ext2 = Math.max(w.ext2, both); if (NB.hips && R.noseY > R.shY - R.torso * 0.25) seen('dive', 1 + (both - 140) / 40); } if (NB.hips) seen('juke', M.hist.length ? Math.abs(R.hipX - M.hist[0].x) / 0.1 : 0);
      { const h = L[B.cfg.hand === 'L' ? 15 : 16]; w.n++; if (h.visibility != null && h.visibility < 0.4 || Math.abs(h.x - 0.5) > 0.5 * xk || h.y < 0) w.lost++; if (TH.st !== 'idle') { w.cock = true; w.vf = Math.max(w.vf, TH.prev && TH.prev.vf || 0); } } if (MT.mode === 'feed') nearFeed(L, R, t); }
    if (!NB.hips) { M.sec = null; return; } /* your hips are under the picture: no body moves, no guessing */
    if (MT.on) { } else if (spikeOK()) { /* the throwing hand goes up past the shoulder, then is slammed straight down below the hip and held there half a second */
      const wr = L[16], hipY = (L[23].y + L[24].y) / 2; if (wr.y < R.shY) M.spUp = t;
      if (wr.y > hipY + 0.02 && R.armR > 150 && M.spUp && t - M.spUp < 1200) { if (!M.spDown) M.spDown = t; if (t - M.spDown > 500 * tu('spike')) { M.spDown = 0; M.spUp = 0; fire('spike'); } } else M.spDown = 0;
      return; }
    if (!runner() && !MT.on) { M.sec = null; M.low = 0; return; }
    if (MT.on && (TH.st === 'stroke' || performance.now() - TH.last < 450)) return; /* the test reads throws and running moves at once: a throw is not also a juke */
    M.sec = RN.arms ? null : secureRead(L); /* pumping your arms is running, not carrying it loose */ if (!MT.on) runQ();
    const ball = MT.on && TH.prev && TH.prev.up > 0.05 && TH.prev.ext < 140 && TH.prev.fwd < 0.1; /* the ball is up by your ear: turning your hips to throw is not a spin or a juke */ if (ball) M.hist.length = 0;
    if (MT.on && !ball && air && !M.hopDone && t - M.hopT >= 90 && M.foot0 - R.feet > 0.055 && M.maxSh < 40) { M.hopDone = true; if (Math.abs(R.hipX - M.hopX) < 0.05) { fire('hurdle', 0, M.hopT); return; } }
    if (!ball && air && M.maxSh >= Math.min(115, 90 * tu('spin')) && t - M.hopT < 600) { fire('spin', 0, M.hopT); return; }
    if (R.armR < 115 || R.armL < 115 || R.wristY > R.shY + 0.12) M.armT = 0; else if (!M.armT) M.armT = t;
    if (R.armR > 140 + (tu('dive') - 1) * 40 && R.armL > 140 + (tu('dive') - 1) * 40 && R.wristY < R.shY + 0.03 / tu('dive') && R.noseY > R.shY - R.torso * 0.25) { if (!M.dived) { M.dived = true; fire('dive', 0, M.armT || t); return; } } else if (!M.armT) M.dived = false; /* arms still out from the last dive: not a second one */
    /* crouch: all the way down and held = slide; a quick dip that pops back up = duck (lower the shoulder) */
    if (air || t - (M.landT || 0) < 500 && M.lastK !== 'hurdle' || t - (M.landT || 0) < 250) { M.low = 0; M.dipMax = 0; }
    else if (drop > 0.25 * tu('duck')) { if (!M.low) M.low = t; M.dipMax = Math.max(M.dipMax || 0, drop); if (drop > 0.55 * tu('slide')) { if (!M.deep) M.deep = t; } else M.deep = 0;
      if (M.deep && t - M.deep > 300 * tu('slide') && !M.dipped) { M.dipped = true; fire('slide', 0, M.deep); return; }
      if (!M.dipped && M.dipMax - drop > 0.1 && t - M.low < 450) { M.dipped = true; fire('duck', 0, M.low); return; } } /* the moment you start back up it is a duck: no need to wait until you are standing */
    else { if (M.low && !M.dipped && t - M.low < 450) { M.dipped = true; fire('duck', 0, M.low); if (drop < 0.15) { M.low = 0; M.dipMax = 0; M.dipped = false; } return; } if (drop < 0.15) { M.low = 0; M.deep = 0; M.dipMax = 0; M.dipped = false; } }
    if (!ball && M.hist.length >= 2 && locked('juke') && MT.mode === 'feed') { const dx = R.hipX - M.hist[0].x; if (Math.abs(dx) > 0.1 * tu('juke')) jukeSoon(dx < 0 ? 1 : -1, t); }
    if (!ball && M.hist.length >= 2 && !locked('juke')) { const dx = R.hipX - M.hist[0].x, hp = M.hist[M.hist.length - 2], v = (R.hipX - hp.x) / Math.max(0.016, (t - hp.t) / 1000); if (Math.abs(dx) > 0.1 * tu('juke') || Math.abs(dx) > 0.065 * tu('juke') && v * Math.sign(dx) > 0.5 * tu('juke')) { /* a fast hop is read before it finishes */ const h0 = M.hist, x0 = h0[0].x, s0 = h0.filter(h => Math.abs(h.x - x0) < 0.015).pop(); M.hist = []; fire('juke', dx < 0 ? 1 : -1, s0 ? s0.t : h0[0].t); } } /* the picture is not mirrored: hips moving to the picture's left = you went right */
  }
  /* fumble odds as the runner: hands tight 0.75x, ball loose and away from the body 1.35x (only while the camera sees you) */
  const fk0 = fumK; fumK = function () { const v = fk0.apply(this, arguments); if (!runner() || !M.sec) return v; return v * (M.sec === 'tight' ? 0.75 : M.sec === 'loose' ? 1.35 : 1); };
  const qf0 = qbFumble; qbFumble = function () { const loose = runner() && M.sec === 'loose', r = qf0.apply(this, arguments);
    if (loose) setTimeout(() => { try { toast('The ball was out away from your body when he hit you. Tuck it high and tight to your chest with both hands in traffic.'); } catch (e) {} }, 900); return r; };
  /* "wrong" right after a move = that move needs a bigger motion next time; "missed" + a move name = it needs a smaller one. Only the move reader learns:
     it never changes where your throw goes or how accurate it is. */
  function learn(k, way) { const tu = B.cfg.tune = B.cfg.tune || {}; tu[k] = cl((tu[k] || 1) * (way > 0 ? 1.12 : 0.9), 0.6, 1.5); save();
    toastB('Got it: ' + k + ' now needs ' + (way > 0 ? 'a bigger' : 'a smaller') + ' motion (' + Math.round(tu[k] * 100) + '% of the start).'); }
  B.learn = learn;
  /* couch mode (Zach, Dec 19): one switch back to plain keys and mouse, any time, even mid-game; your settings are kept for when you come back */
  async function setCouch(on) { B.couch = !!on; B.cfg.couch = B.couch; save();
    if (B.couch) { camStop(); clapStop(); handOff(); B.hold = false; holdShow(''); toastB('Couch mode: keys and mouse only. Press ` or say "' + ((B.cfg.words.bodymode || 'body mode').split(',')[0].trim()) + '" to come back.'); }
    else { toastB('Body mode on.'); if (B.cfg.head !== 'off') await headStart(); if (B.cfg.hsolo && B.cfg.hands) await trackerOn('hand'); if (B.cfg.moves || B.cfg.throws) await trackerOn('pose'); if (B.cfg.clap) await clapStart(); }
    document.querySelectorAll('#bsCouch').forEach(b => { b.classList.toggle('on', B.couch); b.textContent = B.couch ? 'Couch mode (on)' : 'Couch mode'; }); uiStatus(); uiStrip(); }
  B.setCouch = setCouch;
  B.feedPose = feedPose; B.M = M;

  /* ---------------- running (Zach, Dec 22): pump both arms, or jog in place ----------------
     Both arms swinging in turn start a run; they stay low by the ribs, so from the hips up is enough. Jogging in place starts one too when your feet are in the
     picture. Once you run, the free arm alone keeps it going, and so do both hands together at the chest: that is "about to throw", you keep rolling at the same
     speed. Hands down = stop. Faster swings = faster run. Your hips say which way: square = the way you look, turned = that way. */
  const zig = () => ({ x: null, d: 0, tx: 0, f: [] }); /* counts real changes of direction: a swing has to come back by h to count */
  function zag(z, v, h, t) { if (z.x == null) { z.x = v; z.tx = t; } if (!z.d) { if (Math.abs(v - z.x) > h) { z.d = Math.sign(v - z.x); z.x = v; z.tx = t; } } else if ((v - z.x) * z.d > 0) { z.x = v; z.tx = t; } else if ((z.x - v) * z.d > h) { z.f.push(z.tx); z.d = -z.d; z.x = v; z.tx = t; } while (z.f.length && t - z.f[0] > 1500) z.f.shift(); }
  const RN = { on: false, R: zig(), L: zig(), G: zig(), h: [], hip: 0, k: 1, a: 0, keep: 0, src: '', arms: false, t0: 0, t: 0, dt: -1 }; B.RN = RN;
  function runFeed(L, Wd, R, t) { if (fieldOn()) { if (RN.t) { RN.R = zig(); RN.L = zig(); RN.G = zig(); RN.h = []; RN.on = RN.arms = false; RN.src = ''; RN.hip = 0; RN.t = 0; } return; } if (t - RN.t > 700) { RN.R = zig(); RN.L = zig(); RN.G = zig(); RN.h = []; RN.on = false; RN.hip = 0; } const dt = cl((t - RN.t) / 1000, 0.008, 0.2); RN.t = t; { const wind = TH.st === 'stroke' || TH.st === 'cocked' && TH.prev && TH.prev.up > -0.1, slow = RN.on && (wind || RN.src === 'hands' || RN.src === 'throw' || performance.now() - TH.last < 600); if (!(RN.on && wind)) RN.hip += (R.hips - RN.hip) * (1 - Math.exp(-dt / (slow ? 0.7 : 0.12))); } /* turning sideways to load a throw is not turning the run */
    const T = R.torso || 0.24, v = i => (L[i].y - L[i - 4].y) / T, bent = i => elbow(Wd[i - 4], Wd[i - 2], Wd[i]) < 150, see = inPic(L[15]) && inPic(L[16]), a = v(16), b = v(15);
    if (inPic(L[16])) zag(RN.R, a, 0.13, t); if (inPic(L[15])) zag(RN.L, b, 0.13, t); if (NB.legs) zag(RN.G, (L[27].y - L[28].y) / T, 0.16, t);
    RN.h.push([t, a, b]); while (t - RN.h[0][0] > 900) RN.h.shift(); let ma = 0, mb = 0, sa = 0, sb = 0, sc = 0; const n = RN.h.length; RN.h.forEach(q => { ma += q[1] / n; mb += q[2] / n; }); RN.h.forEach(q => { sa += (q[1] - ma) ** 2; sb += (q[2] - mb) ** 2; sc += (q[1] - ma) * (q[2] - mb); }); const turns = sa && sb ? sc / Math.sqrt(sa * sb) : 0; /* near -1 = one arm up while the other is down */
    const age = z => z.f.length ? t - z.f[z.f.length - 1] : 1e9, cnt = (z, w) => z.f.filter(q => t - q < w).length, both = see && cnt(RN.R, 1400) >= 2 && cnt(RN.L, 1400) >= 2 && age(RN.R) < 550 && age(RN.L) < 550 && turns < -0.4 && bent(15) && bent(16) && Math.min(a, b) > -0.15, legs = NB.legs && cnt(RN.G, 1300) >= 4 && age(RN.G) < 550;
    const F = B.cfg.hand === 'L' ? RN.R : RN.L, sw = Math.hypot((L[11].x - L[12].x) * 4 / 3, L[11].y - L[12].y), hands = see && Math.hypot((L[15].x - L[16].x) * 4 / 3, L[15].y - L[16].y) < Math.max(sw, T * 0.5) * 0.6 && Math.max(a, b) < 0.85 && Math.min(a, b) > -0.2, load = TH.st === 'stroke' || TH.st === 'cocked' && TH.prev && TH.prev.up > -0.1;
    if (!RN.on && (both || legs)) { RN.on = true; RN.keep = t; const z = both ? RN.R : RN.G; RN.t0 = z.f[Math.max(0, z.f.length - 4)]; }
    if (RN.on) { const src = both ? 'arms' : legs ? 'legs' : hands ? 'hands' : load ? 'throw' : age(F) < 550 ? 'arm' : age(F === RN.R ? RN.L : RN.R) < 450 ? 'arm' : ''; if (src) { RN.keep = t; RN.src = src; } else if (t - RN.keep > 150) { RN.on = false; RN.src = ''; }
      const z = legs && !both ? RN.G : cnt(F, 1400) >= 2 ? F : null; if (z && (src === 'arms' || src === 'legs' || src === 'arm') && z.f.length >= 3) { const hz = (z.f.length - 1) / 2 / ((z.f[z.f.length - 1] - z.f[0]) / 1000), k = cl(0.55 + 0.45 * (hz - 1.1) / 1.1, 0.5, 1); RN.k += (k - RN.k) * (1 - Math.exp(-dt / 0.25)); } }
    else RN.k = 0.75;
    RN.arms = Math.min(age(RN.R), age(RN.L)) < 500 && (RN.on ? RN.src === 'arms' || RN.src === 'arm' : cnt(RN.R, 1400) + cnt(RN.L, 1400) >= 3 && turns < -0.4);
    const h = Math.abs(RN.hip) < 8 ? 0 : Math.sign(RN.hip) * Math.min(80, (Math.abs(RN.hip) - 8) * 3); RN.a += (h - RN.a) * (1 - Math.exp(-dt / 0.1)); if (MT.on) runTell(R, t); }
  /* the setup window and the move test: name it once when it starts and again when you turn */
  function runTell(R, t) { MT.w.flips = Math.max(MT.w.flips, RN.R.f.length, RN.G.f.length); if (Math.abs(RN.hip) > Math.abs(MT.w.hip) && MT.w.flips > 1) MT.w.hip = RN.hip; if (!RN.on) { RN.k0 = null; return; }
    const k = RN.hip > 15 ? 'runL' : RN.hip < -15 ? 'runR' : 'run'; if (k === RN.k0) return; if (!RN.k0 && k === 'run' && t - RN.t0 < 1500 && (MT.ask && /^run[LR]/.test(MT.ask.k) || LV.ask && /^run[LR]/.test(LV.ask.k))) return; /* give the hips a moment to turn */ RN.k0 = k; mtRead(k, RN.t0); }
  const runLive = () => !!B.cfg.moves && !fieldOn() && !B.cfg.seated && !B.couch && B.cfg.run !== false && S.state === 'live' && !S.paused && !S.planning && !S.rbCarry && (S.phase === 'pre' || S.carrier === qbP);
  B.runK = () => RN.dt === S.t ? RN.k : 1; /* share of his top speed, only while your body is what moves him */

  /* ---------------- where you stand in the room (Zach, Dec 21): the safety line and small steps in the pocket ----------------
     The size of your whole skeleton in the picture gives your distance (crouching or turning does not change it), your hips give left and right. x = meters to
     your left of the camera's middle, z = meters from the camera. Only changes matter, so a camera with a different lens still works. */
  const RM = { x: null, z: null, vx: 0, vz: 0, t: 0, warn: '', set: null };
  function roomPos(L, Wd, asp) { const K = [11, 12, 23, 24, 25, 26, 27, 28].filter(k => L[k].visibility == null || L[k].visibility > 0.5); if (K.length < 4) return null;
    const m = f => K.reduce((a, k) => a + f(k), 0) / K.length, px = m(k => L[k].x * asp), py = m(k => L[k].y), wx = m(k => Wd[k].x), wy = m(k => Wd[k].y); let n = 0, d = 0; K.forEach(k => { const a = Wd[k].x - wx, b = Wd[k].y - wy; n += a * (L[k].x * asp - px) + b * (L[k].y - py); d += a * a + b * b; }); const sc = n / d; if (!(sc > 0.03)) return null;
    return { z: 0.785 * Math.max(1, asp) / sc, x: ((L[23].x + L[24].x) / 2 - 0.5) * asp / sc, sc }; }
  function roomFeed(L, Wd, t, pos) { const q = pos || roomPos(L, Wd, 4 / 3); if (!q) return; const { x, z } = q; if (RM.x == null || t - RM.t > 1000) { Object.assign(RM, { x, z, vx: 0, vz: 0, t, go: 0 }); RM.ax = null; }
    else { const dt = Math.max(0.016, (t - RM.t) / 1000), a = 1 - Math.exp(-dt / 0.08), b = 1 - Math.exp(-dt / 0.13), ox = RM.x, oz = RM.z; RM.x += (x - ox) * a; RM.z += (z - oz) * b; RM.vx += ((RM.x - ox) / dt - RM.vx) * 0.4; RM.vz += ((RM.z - oz) / dt - RM.vz) * 0.4; RM.t = t; }
    if (RM.set) { RM.set.push([RM.x, RM.z]); if (RM.set.length > 1500) RM.set.shift(); } if (NB.legs || pos) steps(t); /* small steps need your feet: from the hips up, turning to throw looks like a step */ safety(L, t, pos); }
  const hull = P => { const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = q => { const h = []; q.forEach(v => { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], v) <= 0) h.pop(); h.push(v); }); h.pop(); return h; }; return half(p).concat(half(p.slice().reverse())); };
  const roomMid = R => [mean(R.map(p => p[0])), mean(R.map(p => p[1]))];
  /* meters to the nearest edge of your space, minus = outside */
  const edge = (R, x, z) => { let m = 1e9; for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; m = Math.min(m, ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / l); } return m; };
  /* a warning on screen, over everything, before you reach the edge of your space or of the camera's picture (a step ahead of where you are heading) */
  function safety(L, t, pos) { if (B.cfg.seated) return; const R = B.cfg.room, x = RM.x + RM.vx * 0.3, z = RM.z + RM.vz * 0.3; let w = '';
    if (R && !RM.set) { const lim = RM.warn ? 0.25 : 0.12, e = Math.min(edge(R, x, z), edge(R, RM.x, RM.z)); if (e < lim) { const c = roomMid(R), dx = c[0] - RM.x, dz = c[1] - RM.z; w = 'Edge of your space: move ' + (Math.abs(dx) > Math.abs(dz) ? dx > 0 ? 'left' : 'right' : dz < 0 ? 'forward' : 'back'); } }
    if (!w && pos && running) { /* the laptop takes over by itself when the phone loses you: nothing to warn about */ } else if (!w && pos) { const h = (pos.L[23].x + pos.L[24].x) / 2, v = RM.warn ? 0.14 : 0.1, k = h < v ? 1 : -1, dx = Math.cos(pos.th) * k, dz = -Math.sin(pos.th) * k; if (h < v || h > 1 - v) w = 'Leaving the phone\u2019s view: move ' + (Math.abs(dx) > Math.abs(dz) ? dx > 0 ? 'left' : 'right' : dz > 0 ? 'back' : 'forward'); }
    else if (!w) { const [i, j] = NB.hips ? [23, 24] : [11, 12], h = 0.5 + ((L[i].x + L[j].x) / 2 + RM.vx * 0.3 * (L[i].x - L[j].x || 0.1) / 0.3 - 0.5) / xk, v = (RM.warn ? 0.14 : 0.1) / xk; if (h < v || h > 1 - v) w = 'Leaving the camera\u2019s view: move ' + (h < v ? 'left' : 'right'); }
    RM.warnAt = performance.now(); if (w || t - (RM.warnT || 0) > 400) { if (w) RM.warnT = t; if (w !== RM.warn) { RM.warn = w; let el = document.getElementById('roomWarn'); if (!el) { el = document.createElement('div'); el.id = 'roomWarn'; el.setAttribute('role', 'alert'); el.style.cssText = 'position:fixed;left:50%;top:15%;transform:translateX(-50%);z-index:100001;padding:14px 26px;border-radius:12px;background:#c62828;color:#fff;font:800 28px/1.2 Inter,system-ui,sans-serif;text-align:center;pointer-events:none;box-shadow:0 0 0 100vmax rgba(198,40,40,.16)'; document.body.appendChild(el); } el.textContent = w; el.style.display = w ? '' : 'none'; } } }
  const roomClear = () => { RM.warn = ''; const el = document.getElementById('roomWarn'); if (el) el.style.display = 'none'; };
  setInterval(() => { if (RM.warn && (performance.now() - (RM.warnAt || 0) > 1000 || B.hold || B.couch)) roomClear(); }, 250); /* nobody is being read any more: an old warning never stays up */
  /* small steps: one real step moves the QB the same way in the pocket. Your room is small, so a 0.6 m step is about a yard and a half. Only after the drop,
     never while you are throwing (the stride into a throw is not a step), and never past the line: running is still on the keys */
  const STEP = { gain: 2.9, dx: 0.17, dz: 0.24 }, stepLive = () => !fieldOn() && B.cfg.steps !== false && !B.cfg.seated && (B.cfg.throws || B.cfg.moves) && !B.couch && S.state === 'live' && S.phase === 'pre' && !S.crossed && !S.paused && !S.rbCarry && !S.planning && !(curPlay() || {}).run;
  function steps(t) { const busy = TH.st === 'stroke' || performance.now() - TH.last < 600 || M.air || M.drop > 0.2, on = B.testSteps || stepLive() && (S.qbCtl || S.t >= DROPS[S.drop].time); if (!on || busy || RM.ax == null) { RM.ax = RM.x; RM.az = RM.z; RM.go = 0; if (!on) RM.want = null; return; }
    const dx = RM.x - RM.ax, dz = RM.z - RM.az, sp = Math.hypot(RM.vx, RM.vz); if (!RM.go && Math.abs(dx) < STEP.dx && Math.abs(dz) < STEP.dz) { if (sp < 0.12) { RM.ax += dx * 0.05; RM.az += dz * 0.05; } return; } /* swaying is not a step */
    if (!RM.go) { RM.go = t; RM.n = (RM.n || 0) + 1; } const W = RM.want = RM.want || { f: 0, s: 0, x: qbP.x, z: qbP.z }; W.s -= dx * STEP.gain; W.f -= dz * STEP.gain; RM.ax = RM.x; RM.az = RM.z; if (sp < 0.12 && t - RM.go > 150) RM.go = 0; } /* once it is a step, he follows all of it until you stop */
  const mi0 = moveInput; moveInput = function () { const k = mi0.apply(this, arguments), W = RM.want; if (RN.on && !PRE.stepping && !(k.f || k.s) && runLive() && RN.t > performance.now() - 500) { const pl = curPlay() || {}; if (!(pl.run && !S.runCtl && Math.abs(RN.a) < 25)) { RM.want = null; RN.dt = S.t; return { f: Math.cos(RN.a * D2R), s: -Math.sin(RN.a * D2R) }; } } /* a called run follows the hole until you turn */
    if (!W || PRE.stepping) return k; if (k.f || k.s || !stepLive()) { RM.want = null; return k; }
    const fx = Math.sin(S.yaw), fz = Math.cos(S.yaw), dx = qbP.x - W.x, dz = qbP.z - W.z; W.f -= dx * fx + dz * fz; W.s -= -dx * fz + dz * fx; W.x = qbP.x; W.z = qbP.z; /* what he has covered since the last look comes off what you asked for */
    const vf = qbP.vx * fx + qbP.vz * fz, vs = -qbP.vx * fz + qbP.vz * fx, go = (w, v) => { const r = w - v * 0.16; return Math.abs(r) > 0.22 ? Math.sign(r) : 0; }; let f = go(W.f, vf), s = go(W.s, vs); if (f > 0 && qbP.z > S.los - 1) f = 0; if (!f && !s && Math.hypot(qbP.vx, qbP.vz) < 0.3) RM.want = null; return { f, s }; };
  B.RM = RM; B.STEP = STEP; B.roomFeed = roomFeed; B.edge = edge;
  /* ---------------- saved spots (Zach, Dec 21: "locations saved like on bed or desk") ----------------
     A spot keeps what depends on where the camera is: your space, how your body turns map to the field, which moves are on, sitting or standing, and where you
     stood in the picture. Your own numbers (fastest throw, arm speeds, how big your moves are) are shared by every spot. Changes save to the spot you are in. */
  const AIMK = ['y0', 'yk', 'ax0', 'l0', 'l1', 't0', 't1', 'far', 'v2', 'aw', 'dist'], FRK = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  const aimPick = th => Object.fromEntries(AIMK.filter(k => th[k] != null).map(k => [k, th[k]])), aimOf = k => { const C = B.cfg; return !C.th || !C.th.done ? null : PH.src === k ? aimPick(C.th) : (C.aims || {})[k] || null; }; /* each camera sees your arm from its own side, so each keeps its own aim */
  const spotNow = old => { const C = B.cfg; return Object.assign({}, old, { room: C.room || null, off: Object.assign({}, C.off), moves: !!C.moves, throws: !!C.throws, steps: C.steps !== false, seated: !!C.seated, aim: aimOf('lap') || old && old.aim || null, aimPh: aimOf('ph') || old && old.aimPh || null }); };
  const frameNow = L => { L = L || B.lap && B.lap.L || PH.src === 'lap' && M.L; return L ? FRK.map(k => [k, +L[k].x.toFixed(3), +L[k].y.toFixed(3), L[k].visibility == null || L[k].visibility > 0.5 ? 1 : 0]) : null; };
  function spotSync() { const C = B.cfg; if (C.spot && C.spots && C.spots[C.spot]) C.spots[C.spot] = spotNow(C.spots[C.spot]); }
  function spotSave(name, seated) { name = String(name || '').trim().slice(0, 24); if (!name) return; const C = B.cfg; C.spots = C.spots || {}; if (seated != null) C.seated = !!seated; C.spots[name] = Object.assign(spotNow(null), { frame: frameNow(), ph: phSpot() }); C.spot = name; save(); toastB('Saved: ' + name); roomUI(); }
  function spotPick(name) { const C = B.cfg, p = (C.spots || {})[name]; if (!p) return; spotSync(); C.spot = null; ['moves', 'throws', 'steps', 'seated'].forEach(k => { C[k] = p[k]; }); C.off = Object.assign({}, p.off); if (p.room) C.room = p.room; else delete C.room; C.aims = { lap: p.aim || undefined, ph: p.aimPh || undefined }; { const a = C.aims[PH.src] || p.aim; if (a && C.th) Object.assign(C.th, a); } C.spot = name; delete C.preOff; RM.warn = ''; roomClear(); save(); B.ghost = p.frame ? { f: p.frame, ok: 0, seated: p.seated } : null; phPick(p); roomUI(); mtFlash(name, p.frame ? 'Line up with the white outline' : 'Ready', p.frame ? 'go' : 'ok'); }
  function spotDrop(name) { const C = B.cfg; delete C.spots[name]; if (C.spot === name) C.spot = null; save(); roomUI(); }
  /* the quick check: are you and the camera where you were? One thing to fix at a time */
  const ghostTip = (f, L, seated) => READER.ghostTip(f, L, seated);
  function ghostFeed(g, W, H, L) { const G0 = B.ghost; if (!G0) return; READER.ghost(g, W, H, G0.f, true);
    if (!L) return; const t = performance.now(), tip = ghostTip(G0.f, L, G0.seated); if (tip !== G0.tip) { G0.tip = tip; G0.ok = t; mtFlash(tip || 'Hold it there', B.cfg.spot || '', tip ? 'go' : 'ok'); } if (!tip && t - G0.ok > 1000) { B.ghost = null; mtFlash('\u2713 Lined up', (B.cfg.spot || '') + ' is ready', 'ok'); } }
  B.spotSave = spotSave; B.spotPick = spotPick; B.ghostTip = ghostTip; B.spotNow = spotNow;
  /* ---------------- the phone as a second camera (Zach, Dec 21) ----------------
     The laptop is the main camera and always works alone. Linked, the phone stands to your side and sends 33 body points a picture; the laptop keeps reading
     your head and hands. "Squaring up" once (face the laptop, stand still) tells how far around you the phone is; every point is then turned by that much, so
     the rest of the code sees you from the front whichever camera is watching. If the phone loses you for 0.7 s the laptop takes over, and back. */
  const PH = { K: null, up: false, src: 'lap', sq: null, seen: -1e9, off: [], n: 0, fps: 0, sc: 0, out: null, L: null, sqr: null, msg: '', scan: 0, tab: false }; B.PH = PH;
  const phLive0 = now => now - (PH.seen0 || now) < 1500;
  function phLive() { return PH.use && !(B.RG && B.RG.on) && PH.up && B.cfg.phoneOn !== false && !!PH.sq && performance.now() - PH.seen < Math.min(1500, Math.max(700, 2500 / (PH.fps || 30))); }
  function useSrc(k) { const o = PH.src; if (o === k) return; const C = B.cfg, th = C.th; if (th && th.done) { C.aims = C.aims || {}; C.aims[o] = aimPick(th); if (C.aims[k]) { delete th.v2; delete th.aw; delete th.dist; Object.assign(th, C.aims[k]); } } PH.src = C.src = k; roomClear(); M.hist.length = 0; M.foot0 = M.sh0 = null; M.air = false; TH.prev = null; TH.st = 'idle'; RM.x = null; RM.want = null; save(); }
  const spin = (x, z, th) => ({ x: x * Math.cos(th) + z * Math.sin(th), z: -x * Math.sin(th) + z * Math.cos(th) });
  /* the phone's picture, turned to the front: a made-up camera 2.5 m in front of you, so every rule tuned on the laptop's picture still holds */
  function phFront(o) { const q = roomPos(o.L, o.W, o.asp); if (!q) return null; const S0 = PH.sq, c = Math.cos(S0.th), n = Math.sin(S0.th); PH.sc = PH.sc && Math.abs(q.sc / PH.sc - 1) < 0.3 ? PH.sc + (q.sc - PH.sc) * 0.3 : q.sc; const p = spin(q.x, q.z, S0.th); p.x += S0.ox; p.z += S0.oz; p.L = o.L; p.th = S0.th;
    const W = o.W.map(w => ({ x: w.x * c + w.z * n, y: w.y, z: -w.x * n + w.z * c })), hx = (W[23].x + W[24].x) / 2, L = W.map((w, k) => ({ x: 0.5 + (p.x + w.x - hx) * 0.4, y: 0.5 + (o.L[k].y - 0.5) / PH.sc * 0.42, visibility: o.L[k].visibility })); return { L, W, pos: p }; }
  function phFast(b) { const o = LINK.unpackPose(b), now = performance.now(); if (!o) return; PH.got = now; PH.n++; PH.off.push([now, now - o.t]); while (now - PH.off[0][0] > 10000) PH.off.shift(); const at = Math.min(now, o.t + Math.min(...PH.off.map(q => q[1]))); /* the phone's clock on ours, from its quickest recent picture */
    if (now - (PH.fT || 0) > 1000) { PH.fps = Math.round(PH.n * 1000 / (now - (PH.fT || now - 1000))); PH.n = 0; PH.fT = now; phLine(); } PH.L = o.L; PH.pt = READER.parts(PH.pt || {}, o.L, now, { hand: B.cfg.hand, side: true, phone: true, seated: B.cfg.seated }); if (!o.L) return; if ([11, 12, 23, 24].some(k => o.L[k].visibility < 0.4)) return; if (PH.sqr) phSquare(o, now); if (!PH.sq || B.cfg.phoneOn === false) return; const f = phFront(o); if (!f) return; PH.seen = now; PH.out = f;
    if (B.RG && B.RG.on) return; /* the phone takes over only after 2.5 seconds of seeing you without a gap, and never in the middle of a throw: going back and forth between the two cameras dropped throws */
    { if (!PH.good || now - PH.goodT > 400) PH.good = now; PH.goodT = now; if (PH.use && !phLive0(now)) PH.use = false; if (!PH.use) { if (now - PH.good < 2500 || TH.st !== 'idle') return; PH.use = true; } PH.seen0 = now; }
    if (B.testHold || !poseNeed()) return; useSrc('ph'); feedPose(f.L, f.W, at, f.pos); if (B.bodyOn) figDraw(f.L, f.W, B.hdNow); }
  /* face the laptop and stand still for 2 seconds: which way your hips and shoulders point in the phone's picture is where the phone stands */
  function squareUp() { if (!PH.up) return; PH.sqr = []; PH.sq = null; mtFlash('Face the laptop', 'Stand still for 2 seconds', 'go'); phUI(); }
  function phSquare(o, now) { const u = [[24, 23], [12, 11]].map(([a, b]) => { const x = o.W[b].x - o.W[a].x, z = o.W[b].z - o.W[a].z, l = Math.hypot(x, z) || 1; return [x / l, z / l]; }), q = roomPos(o.L, o.W, o.asp); if (!q) return; const lp = B.lap && now - B.lap.t < 700 && video ? roomPos(wideL(B.lap.L, wideK()), B.lap.W, 4 / 3) : null, P = PH.sqr; P.push({ t: now, a: Math.atan2(u[0][1] + u[1][1], u[0][0] + u[1][0]), q, lp }); while (now - P[0].t > 2300) P.shift(); if (now - P[0].t < 2000 || P.length < 5) return; /* a slow phone sends 3 a second */
    const mid = Math.atan2(mean(P.map(s => Math.sin(s.a))), mean(P.map(s => Math.cos(s.a)))), dev = P.map(s => Math.abs(Math.atan2(Math.sin(s.a - mid), Math.cos(s.a - mid)))).sort((a, b) => a - b), med = f => { const v = P.map(f).sort((a, b) => a - b); return v[v.length >> 1]; }, mv = Math.max(...P.map(s => s.q.x)) - Math.min(...P.map(s => s.q.x)); if (dev[Math.floor(dev.length * 0.8)] > 12 * D2R || mv > 0.25) return; /* still moving: keep going */
    const p = spin(med(s => s.q.x), med(s => s.q.z), mid), F = P.filter(s => s.lp), both = F.length > P.length * 0.3 && F.length > 2, mf = f => { const v = F.map(f).sort((a, b) => a - b); return v[v.length >> 1]; }, at = both ? { x: mf(s => s.lp.x), z: mf(s => s.lp.z) } : { x: 0, z: 2.5 }; PH.sq = { th: mid, ox: at.x - p.x, oz: at.z - p.z, both }; PH.sqr = null; PH.sc = 0; const C = B.cfg; if (C.spot && C.spots && C.spots[C.spot]) C.spots[C.spot].ph = phSpot(); save(); PH.K.tell({ say: '\u2713 Ready' }); mtFlash('\u2713 Squared up', 'The phone is ' + phWhere(), 'ok'); phUI(); }
  /* where the phone stands, from the way it sees you: + = it sees you turned to your left, so it stands to your right */
  const phWhere = () => { const d = Math.round(PH.sq.th / D2R), a = Math.abs(d); return a < 12 ? 'in front of you' : a > 168 ? 'behind you' : a + '\u00b0 around to your ' + (d > 0 ? 'right' : 'left'); };
  const phSpot = () => PH.up && PH.sq && PH.L ? { sq: PH.sq, frame: frameNow(PH.L) } : B.cfg.spot && (B.cfg.spots[B.cfg.spot] || {}).ph || null;
  function phPick(p) { if (!PH.up) return; if (p && p.ph) { PH.sq = p.ph.sq; PH.sqr = null; PH.K.tell({ ghost: p.ph.frame, seated: p.seated, name: B.cfg.spot }); } else { PH.K.tell({ ghost: null }); squareUp(); } }
  const loadJs = f => (loadJs[f] = loadJs[f] || new Promise((ok, no) => { const e = document.createElement('script'); e.src = new URL('./' + f, BODY_BASE).href; e.onload = ok; e.onerror = () => { delete loadJs[f]; no(new Error(f + ' did not load')); }; document.head.appendChild(e); }));
  async function phOffer() { if (PH.K && !PH.K.dead && !PH.used) return; if (PH.K) PH.K.close(); PH.K = null; PH.used = false; phUI(); try { await loadJs('link.js'); await loadJs('qrcode.js'); if (!LINK.can) throw new Error('This browser cannot link to a phone.');
      const on = { up: () => { PH.up = true; PH.got = performance.now(); PH.off = []; PH.fT = 0; PH.sq = null; PH.sqr = null; PH.msg = ''; phScanStop(); mtFlash('\u2713 Phone linked', 'Stand it up to your side', 'ok'); if (PH.tab) PH.K.tell({ view: 1 }); const s = B.cfg.spot && (B.cfg.spots || {})[B.cfg.spot]; if (s && s.ph) phPick(s); else setTimeout(() => { if (PH.up && !PH.sq && !PH.sqr) squareUp(); }, 4000); phUI(); },
        down: () => { PH.up = false; PH.sq = null; PH.sqr = null; PH.K = null; toastB('Phone camera lost. The laptop is watching on its own.'); if (PH.tab) phOffer(); }, fast: phFast, pic: b => { const e = document.getElementById('phPic'); if (!e && !PH.pcb) return; const u = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })); if (PH.url) URL.revokeObjectURL(PH.url); PH.url = u; if (e) { e.src = u; e.hidden = false; } if (PH.pcb) lvTell(PH.pcb, u); }, msg: m => { if (PH.mcb) lvTell(PH.mcb, m); if (m.af) afAnswer(m.af.id, !!m.af.ok, +m.af.x, +m.af.z); if (m.fix != null) { if (m.fix) afSave(); else afKeep(); } if (m.lined) { mtFlash('\u2713 Phone lined up', B.cfg.spot || '', 'ok'); phUI(); } if (m.flip) { if (PH.sq) squareUp(); } } };
      const K = await LINK.offer(on); PH.K = K; phUI(); } catch (e) { PH.msg = e.message || String(e); phUI(); } }
  const phUrl = () => new URL('../camera.html', BODY_BASE).href + '#o=' + PH.K.code;
  /* look for the phone's answer in the laptop's own camera picture, sharper while it looks */
  const camSize = (w, h) => { const t = stream && stream.getVideoTracks()[0]; if (t && t.applyConstraints) t.applyConstraints({ width: { ideal: w }, height: { ideal: h } }).catch(() => {}); };
  function phScanStop() { if (PH.scan) { clearInterval(PH.scan); PH.scan = 0; camSize(960, 540); } }
  async function phScan() { if (PH.scan || PH.up) return; PH.scan = -1; PH.scan = setInterval(phLook, 250); camSize(1280, 720); if (!window.BarcodeDetector) loadJs('jsQR.js').catch(() => {}); }
  async function phLook() { if (!PH.tab || PH.up || PH.busy || !video || video.readyState < 2 || !PH.K || PH.used) return; PH.busy = true; try { let t = ''; if (window.BarcodeDetector && !PH.noBD) { try { PH.bd = PH.bd || new BarcodeDetector({ formats: ['qr_code'] }); const r = await PH.bd.detect(video); t = r[0] && r[0].rawValue || ''; } catch (e) { PH.noBD = true; loadJs('jsQR.js').catch(() => {}); } }
      else if (window.jsQR) { const c = PH.cv = PH.cv || document.createElement('canvas'), w = c.width = video.videoWidth, h = c.height = video.videoHeight, g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(video, 0, 0); const r = jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' }); t = r && r.data || ''; }
      if (t && t !== PH.bad) await phAnswer(t); } finally { PH.busy = false; } }
  async function phAnswer(t) { const K = PH.K; try { if (/#o=/.test(t)) { PH.bad = t; mtFlash('That is the laptop\u2019s code', 'Tap Start camera on the phone, then hold up the phone\u2019s code', 'bad'); return; } await LINK.accept(K, t); } catch (e) { PH.bad = t; mtFlash(e.message === 'old code' ? 'That code is from an earlier try' : 'That is not the phone\u2019s code', 'Scan the code on this screen again', 'bad'); return; }
    PH.used = true; mtFlash('\u2713 Got it', 'Linking...', 'go'); setTimeout(() => { if (PH.K === K && !PH.up) { PH.msg = 'The two could not reach each other. Put both on the same Wi-Fi. School and hotel Wi-Fi often block this: turn on the phone\u2019s hotspot and join it with the laptop. On a Mac, also allow your browser under System Settings > Privacy & Security > Local Network.'; phOffer(); } }, 12000); }
  function phTab(on) { PH.tab = on; if (PH.up) PH.K.tell({ view: on ? 1 : 0 }); if (!on) { phScanStop(); return; } PH.msg = ''; phUI(); if (!PH.up) { phOffer(); phScan(); } }
  const phLine = () => { if (PH.ucb) phTold(); const e = document.getElementById('phSt'); if (e) e.textContent = phSay(); };
  const phSay = () => { const ago = performance.now() - (PH.got || 0); return ago > 3000 ? 'The phone stopped sending. Unlock it and keep its page open.' : PH.sqr ? 'Face the laptop and stand still.' : !PH.L ? 'The phone can\u2019t see you yet.' : phLive() ? 'Watching your body from ' + phWhere() + ', ' + PH.fps + ' pictures a second.' : B.cfg.phoneOn === false ? 'Off. The laptop is watching on its own.' : 'The phone can\u2019t see your whole body.'; };
  function phUI() { phTold(); const el = document.getElementById('bcSide'); if (!el || !PH.tab) return; const btn = (id, t) => '<button type="button" class="bs-more" id="' + id + '">' + t + '</button>';
    if (PH.up) { el.innerHTML = '<div id="phBox"><img id="phPic" alt="What the phone sees" hidden></div><p class="mt-p" id="phSt" aria-live="polite"></p><label class="mt-p" style="display:block"><input type="checkbox" id="phOn"' + (B.cfg.phoneOn === false ? '' : ' checked') + '> Use the phone for my body and throwing arm</label><div class="row" style="margin:8px 0">' + btn('phSq', 'Square up again') + btn('phX', 'Unlink') + '</div><p class="mt-p">Stand it up on your ' + (B.cfg.hand === 'L' ? 'left' : 'right') + ' side, hip high, with your whole body in its picture. If you move it, square up again. Your spot > Save remembers where it goes.</p>' + (PH.sq && !PH.sq.both && B.cfg.room ? '<p class="mt-p">The laptop could not see you while you squared up, so walk your space line again in Your spot.</p>' : '') + (B.cfg.th && B.cfg.th.done && !(B.cfg.aims || {}).ph ? '<p class="mt-p">Do the practice throws once more with the phone on: it sees your arm from another side.</p>' : ''); phLine();
      document.getElementById('phOn').onchange = e => { B.cfg.phoneOn = e.target.checked; save(); phLine(); }; document.getElementById('phSq').onclick = squareUp; document.getElementById('phX').onclick = () => { const K = PH.K; PH.up = false; PH.sq = PH.sqr = null; PH.K = null; if (K) K.close(); phTab(true); }; return; }
    const host = /^(localhost|127\.|\[::1\])/.test(location.hostname); el.innerHTML = '<p class="mt-p" style="margin-top:0"><b>Your phone as a second camera</b><br>Optional. The laptop works on its own.</p>' + (PH.msg ? '<p class="mt-p" style="color:#ffb0a8">' + esc(PH.msg) + '</p>' : '') + '<p class="mt-p"><b>1.</b> Scan this with the phone\u2019s camera and open the page.</p><div id="phQR">' + (PH.K && window.LINK ? LINK.qr(phUrl()) : 'Making a code...') + '</div><p class="mt-p"><b>2.</b> Tap Start camera. The phone shows a code.</p><p class="mt-p"><b>3.</b> Hold that code up to the laptop camera, about a hand\u2019s length away.</p><p class="mt-p" style="opacity:.75">' + (host ? 'This page is running on this computer only, so the phone can\u2019t open it. Use your website.' : 'Both need to be on the same Wi-Fi, or the laptop on the phone\u2019s hotspot.') + '</p>'; }
  setInterval(() => { if (PH.tab && PH.up) phLine(); }, 1000); if (B.cfg.src === 'ph') { PH.src = 'ph'; setTimeout(() => useSrc('lap'), 0); }
  Object.assign(B, { squareUp, phFast, phAnswer, phFront, useSrc, phLive });
  const spotHTML = () => { const C = B.cfg, N = Object.keys(C.spots || {}); return '<p class="mt-p" style="margin-top:0"><b>Saved spots</b></p><div class="row">' + N.map(n => '<button type="button" class="bs-more' + (C.spot === n ? ' on' : '') + '" data-spot="' + esc(n) + '">' + esc(n) + '</button>').join('') + (C.spot ? '<button type="button" class="bs-more" id="spX">Delete ' + esc(C.spot) + '</button>' : '') + '</div><div class="row" style="margin:6px 0 10px"><input id="spN" list="spL" maxlength="24" placeholder="New spot" aria-label="Name this spot" style="flex:1;min-width:0;width:120px;padding:6px 8px;border-radius:6px;border:1px solid rgba(255,255,255,.25);background:#0b1424;color:inherit;font:inherit"><datalist id="spL"><option value="Bed"><option value="Desk"></datalist><button type="button" class="bs-more" id="spS">Save</button><label style="white-space:nowrap"><input type="checkbox" id="spSit"' + (C.seated ? ' checked' : '') + '> Sitting</label></div>'; };
  function spotBind(el) { el.querySelectorAll('[data-spot]').forEach(b => { b.onclick = () => spotPick(b.dataset.spot); }); const q = k => document.getElementById(k); q('spS').onclick = () => { const v = q('spN').value.trim(); if (!v) { q('spN').focus(); return; } spotSave(v); }; q('spN').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') q('spS').click(); }; q('spSit').onchange = e => { B.cfg.seated = e.target.checked; save(); }; if (q('spX')) q('spX').onclick = () => spotDrop(B.cfg.spot); }
  /* the Your spot tab: saved spots, then walk the edge once */
  function roomUI() { const el = document.getElementById('bcSide'); if (!el || B.tab !== 'room') return; const R = B.cfg.room, w = R ? R.map(p => p[0]) : [], d = R ? R.map(p => p[1]) : []; el.innerHTML = spotHTML() + '<div id="mtFig"></div><p class="mt-p">' + (RM.set ? '<b>Walk the edge of your clear space.</b> Go as far as you can swing an arm without hitting anything, all the way around, then press Done.' : R ? '<b>Your space:</b> about ' + (Math.max(...w) - Math.min(...w)).toFixed(1) + ' m wide and ' + (Math.max(...d) - Math.min(...d)).toFixed(1) + ' m deep. A red warning comes up before you reach the edge, in the tests and in plays.' : 'Teach me your clear space once, and I\u2019ll warn you on screen before you drift into the desk or out of the picture.') + '</p><div class="row"><button type="button" class="bs-more' + (RM.set || !R ? ' on' : '') + '" id="rmGo">' + (RM.set ? 'Done' : R ? 'Walk it again' : 'Start') + '</button>' + (R && !RM.set ? '<button type="button" class="bs-more" id="rmX">Remove</button>' : '') + '</div><p class="mt-p" id="rmPos"></p><p class="mt-p">Moved the camera? Walk it again: the line is measured from the camera.</p><div class="row"><label><input type="checkbox" id="rmSteps"' + (B.cfg.steps !== false ? ' checked' : '') + '> Small steps move the QB in the pocket (a 0.6 m step is about a yard and a half)</label></div>';
    document.getElementById('rmGo').onclick = () => { if (!RM.set) { RM.set = []; roomClear(); } else { const P = RM.set; RM.set = null; const H = P.length > 20 ? hull(P) : []; const wd = H.length > 2 ? Math.max(...H.map(p => p[0])) - Math.min(...H.map(p => p[0])) : 0, dp = H.length > 2 ? Math.max(...H.map(p => p[1])) - Math.min(...H.map(p => p[1])) : 0; if (wd < 0.5 || dp < 0.4) toastB('That was too small to use. Walk all the way around the edge, then press Done.'); else { B.cfg.room = H.map(p => p.map(v => +v.toFixed(2))); save(); } } roomUI(); };
    const x = document.getElementById('rmX'); if (x) x.onclick = () => { delete B.cfg.room; save(); roomClear(); roomUI(); }; document.getElementById('rmSteps').onchange = e => { B.cfg.steps = e.target.checked; save(); }; spotBind(el); figHost(); }
  function roomLive() { const e = document.getElementById('rmPos'); if (!e || RM.x == null) return; const R = B.cfg.room, d = R && !RM.set ? edge(R, RM.x, RM.z) : null; e.innerHTML = '<b>You:</b> about ' + RM.z.toFixed(1) + ' m from the camera' + (d == null ? '' : d < 0 ? ', outside your line' : ', ' + d.toFixed(1) + ' m from the edge'); }

  /* ---------------- throw with your arm (Prompt 87, Zach OK Dec 21; self-hosted copy only) ----------------
     The pose tracker's world points (meters, centred on the hips, z toward the camera is smaller) for the throwing arm. A throw: the wrist is cocked at or
     behind the shoulder with the elbow bent, then drives toward the screen; the stroke ends when the wrist stops moving forward. Full extension (elbow
     nearly straight and the hand well in front of the shoulder) = the ball comes out; stopping short = a pump fake. The release is the frame the hand is
     farthest forward. Aim: half the shoulders' turn and half the arm's path (+ = your left), through the practice round's straight-ahead point and gain.
     Distance: where the arm points at the release (higher = deeper), through the practice round's short and deep throws. Type: a voice call wins, then a
     low elbow = sidearm, then the nearest of your practice bullets, touch and normal throws by arm speed and arm angle. Nothing locks onto a receiver. */
  const TH = { st: 'idle', fr: [], prev: null, cock: null, pend: false, why: '', cal: null, last: 0 };
  const thOn = () => !!B.cfg.throws && !B.couch && !!(B.cfg.th && B.cfg.th.done);
  const thLive = () => thOn() && S.state === 'live' && !S.crossed && !S.paused && !S.rbCarry;
  /* Zach, Dec 22: "sometimes my left hand will block my right hand" and "my hand leaves the top of the screen, but you should be able to tell by elbow". When the
     camera can't see the throwing hand its guess jumps around, which read as pump fakes or nothing. So while the hand is hidden it is placed from the elbow and
     shoulder: over the top of the picture it is loaded above the elbow, and comes straight as the elbow drives forward; anywhere else (two hands on the ball) it
     stays where it was last seen on the forearm. Nothing resets, and the real hand takes over the moment it shows. */
  const HH = { off: null, e0: [], up: false, hid: false, t: 0, n: 0 }; B.HH = HH;
  function handFill(Wd, L, t) { const r = B.cfg.hand !== 'L', iS = r ? 12 : 11, iE = r ? 14 : 13, iW = r ? 16 : 15, S0 = Wd[iS], E = Wd[iE], W = Wd[iW], p = L && L[iW]; if (!p) return Wd; const out = p.y < 0.01, ef = S0.z - E.z, hid = p.visibility != null && p.visibility < 0.5 || out || p.y > 1.02 || Math.abs(p.x - 0.5) > 0.5 * xk + 0.01; HH.e0.push([t, ef, E.x - S0.x, E.y - S0.y, Math.hypot(E.x - S0.x, E.y - S0.y, E.z - S0.z)]); while (t - HH.e0[0][0] > 900) HH.e0.shift(); /* how far back the elbow was when he loaded */
    if (!hid) { HH.off = [W.x - E.x, W.y - E.y, W.z - E.z]; HH.up = W.y < S0.y + 0.02 || W.y < E.y - 0.08 && E.y < S0.y + 0.15; HH.hid = false; HH.t = t; return Wd; }
    if (L[iE].visibility != null && L[iE].visibility < 0.4) return Wd; const top = out || p.y < 0.12 || HH.up && t - HH.t < 700 || HH.hid === 'top'; HH.hid = top ? 'top' : 'held'; let w;
    if (top && E.y < S0.y + 0.22) { const sd = r ? 1 : -1, q0 = HH.e0.reduce((a, q) => q[1] < a[1] ? q : a), e0 = cl(q0[1], -0.2, 0.02), len = Math.max(0.2, ...HH.e0.map(q => q[4])), k = cl((ef - e0) / Math.max(0.12, 0.93 * len - e0), 0, 1); /* k = how far through the throw the elbow is */
      const kk = Math.max(k, 0.3), e = [E.x - S0.x, E.y - S0.y, E.z - S0.z], s0 = [q0[2], q0[3], -e0], end = e.map((v, i) => 2 * (s0[i] + (v - s0[i]) / kk)), a = [q0[2] + 0.07 * sd, q0[3] - 0.24, -e0 + 0.05], b = [S0.x + end[0], S0.y + end[1], S0.z + end[2]]; if (!HH.best || k < 0.12 || t - HH.best.t > 700 || k > HH.best.k) HH.best = { k, t, dir: Math.atan2(end[0] - a[0], -end[2] + a[2]) / D2R }; a[0] += S0.x; a[1] += S0.y; a[2] += S0.z; /* where the elbow is heading is where the hand ends up */ w = a.map((v, i) => v + (b[i] - v) * k); }
    else if (HH.off) w = [E.x + HH.off[0], E.y + HH.off[1], E.z + HH.off[2]]; else return Wd;
    const o = Wd.slice(); o[iW] = { x: w[0], y: w[1], z: w[2], visibility: W.visibility }; return o; }
  /* a throw it did not take says why, and the last ones are kept as text he can copy (Zach: "like 10 in a row, it won't read, I don't know why") */
  const MS = { log: [], cb: null, ef: null, read: 0, pics: [] }; B.onMiss = cb => { MS.cb = cb; return () => { if (MS.cb === cb) MS.cb = null; }; };
  function missNote(why, fix, x) { const t = performance.now(); if (MS.last && t - MS.last < 500) return; MS.last = t; const e = { t: Date.now(), why, fix, x: Object.assign({ fps: picRate(), cam: B.fps, game: FPSG.v, hips: NB.hips, hid: HH.hid || '', st: S.state, run: RN.arms ? 1 : 0, src: PH.src, win: VIEW.cv ? 1 : 0 }, x) }; MS.log.push(e); if (MS.log.length > 12) MS.log.shift(); if (MS.cb) try { MS.cb({ why, fix, t: e.t }); } catch (q) { console.error(q); } if (!VIEW.cv && S.state === 'live' && t - (MS.said || 0) > 3500) { MS.said = t; toastB(why + ' ' + fix); } }
  const picRate = () => { const a = MS.pics; return a.length > 3 ? Math.round((a.length - 1) / (a[a.length - 1] - a[0]) * 1000) : 0; };
  B.misses = () => MS.log.slice(); B.missText = () => { const C = B.cfg.th || {}; return 'Missed throws, ' + new Date().toLocaleString() + '. Needs: arm ' + Math.round(C.extT || 145) + ' deg, reach ' + (C.reachT || 0.25).toFixed(2) + ', hand ' + B.cfg.hand + (B.vid ? ', camera ' + B.vid.videoWidth + 'x' + B.vid.videoHeight : '') + '\n' + (MS.log.map((e, i) => (i + 1) + '. ' + new Date(e.t).toLocaleTimeString() + ' ' + e.why + ' [' + Object.keys(e.x).map(k => k + ' ' + (typeof e.x[k] === 'number' ? +e.x[k].toFixed(2) : e.x[k])).join(', ') + ']').join('\n') || 'None yet.'); };
  /* the arm clearly swung forward: if half a second later nobody has read it as anything, that is a miss */
  function effort(f, t) { const G = (TH.ring || []).filter(q => t - q.t < 420); if (!MS.ef) { if (G.length < 2 || f.vf < 1.1) return; let lo = G[0]; G.forEach(q => { if (q.fwd < lo.fwd) lo = q; }); if (f.fwd - lo.fwd > 0.24 && f.up > -0.22 && !RN.arms) MS.ef = { t, lo, hi: f, n: G.length }; return; } const e = MS.ef; if (f.fwd > e.hi.fwd) e.hi = f; if (t - e.t < 520) return; MS.ef = null; if (MS.read > e.t - 450) return;
    const n = picRate(); if (n && n < 13) { const dark = B.fps && B.fps < 20; missNote(dark ? 'Your camera only gave ' + B.fps + ' pictures a second, too few to see a throw.' : 'I could only read your body ' + n + ' times a second, too few to see a throw.', dark ? 'Add light in front of you.' : 'Close other tabs and apps, or turn graphics down.', {}); } else if (e.lo.ext >= 140) missNote('Your arm was already straight when it started forward.', 'Bend your elbow and bring the ball up by your ear first.', { load: e.lo.ext }); else if (e.lo.up < -0.1) missNote('Your hand started too low for a throw.', 'Bring the ball up to your shoulder or higher first.', { up: e.lo.up }); else missNote('I saw your arm go forward but not where the throw started.', 'Hold the ball up by your ear for a beat, then throw.', { fwd: e.lo.fwd, up: e.lo.up, load: e.lo.ext, n: e.n }); }
  /* a full arm swing while nothing is waiting for one: say what is in the way */
  function idleThrow(s) { const th = B.cfg.th && B.cfg.th.done, C = TC(); if (!isThrow(s, C)) return; const type = th ? typeFor(s) : classify(s), ev = { kind: type, name: KN[type] || type, yd: th ? Math.round(pitchFor(s, 0)) : null }; if (VIEW.cv) { if (window.SETUP && SETUP.threw) { let r = false; try { r = SETUP.threw(ev); } catch (e) { console.error(e); } if (r) return; } missNote('That was a good throw, but this screen was not waiting for one.', 'Say next or redo first.', { kind: type }); return; }
    if (S.state !== 'live' || S.crossed || S.rbCarry || S.phase !== 'pre') return; if (B.hold || S.paused) missNote('The game is paused.', 'Say go first.', {}); else if (!th) missNote('I don\u2019t know your arm yet.', 'Open Camera and do the practice throws.', {}); else if (!B.cfg.throws) missNote('Throwing with your arm is switched off.', 'Turn it on in Camera.', {}); }
  function thFeed(Wd, R, t, L) { MS.pics.push(t); while (MS.pics.length && t - MS.pics[0] > 2000) MS.pics.shift(); Wd = handFill(Wd, L, t);
    if (TH.amb && !thLive()) TH.amb = null; if (!(TH.cal || MT.on || thLive() || B.testTh || !B.couch && (VIEW.cv || S.state === 'live' && !S.rbCarry))) { TH.st = 'idle'; TH.fr.length = 0; TH.prev = null; return; }
    const r = B.cfg.hand !== 'L', sh = Wd[r ? 12 : 11], el = Wd[r ? 14 : 13], wr = Wd[r ? 16 : 15], p = TH.prev;
    { const m = r ? 1 : -1; BH.at = performance.now(); BH.wr = [(sh.x - wr.x) * m, sh.y - wr.y, sh.z - wr.z]; BH.el = [(sh.x - el.x) * m, sh.y - el.y, sh.z - el.z]; BH.m = m; } /* out to the side, up, toward the screen, from the shoulder, in meters */
    const f = { t, ext: elbow(sh, el, wr), fwd: sh.z - wr.z, up: sh.y - wr.y, lat: wr.x - sh.x, eUp: sh.y - el.y, sh: R.sh, hip: R.hips, air: !!M.air };
    const so = Wd[r ? 11 : 12]; f.tl = Math.atan2(sh.y - so.y, Math.hypot(sh.x - so.x, sh.z - so.z) || 0.01) / D2R; /* front shoulder up = + */
    if (p) { const dtp = cl((t - p.t) / 1000, 0.008, 0.3), a = 1 - Math.exp(-dtp / 0.0364), a4 = 1 - Math.exp(-dtp / 0.0653); /* the same smoothing in time whatever the camera's speed: at 15 pictures a second the old one ate half of a throw */ ['fwd', 'up', 'lat'].forEach(k => { f[k] = p[k] + (f[k] - p[k]) * a; }); f.tl = p.tl + (f.tl - p.tl) * a4; ['sh', 'hip'].forEach(k => { const d = ((f[k] - p[k]) % 360 + 540) % 360 - 180; f[k + 'S'] = (p[k + 'S'] == null ? p[k] : p[k + 'S']) + (((f[k] - (p[k + 'S'] == null ? p[k] : p[k + 'S'])) % 360 + 540) % 360 - 180) * a; }); } /* light smoothing of the wrist: camera jitter never costs you */
    TH.prev = f; if (!p) return;
    const dt = Math.max(0.016, (t - p.t) / 1000); f.vf = (f.fwd - p.fwd) / dt; f.sp = Math.hypot(f.vf, (f.up - p.up) / dt, (f.lat - p.lat) / dt);
    ['sh', 'hip'].forEach(k => { f[k + 'V'] = p[k + 'S'] == null ? 0 : (((f[k + 'S'] - p[k + 'S']) % 360 + 540) % 360 - 180) / dt * (r ? 1 : -1); }); /* opening up toward the target = + */
    TH.ring = TH.ring || []; TH.ring.push(f); while (TH.ring.length && t - TH.ring[0].t > 1100) TH.ring.shift(); if (MT.on) mapLive(f); f.est = HH.hid === 'top'; effort(f, t);
    if (TH.amb) { ambFeed(f, t); TH.st = 'idle'; return; }
    if (TH.st !== 'stroke') {
      if (TH.st === 'cocked' && f.vf > 1.0) { TH.st = 'stroke'; TH.fr = [TH.cock, f]; TH.t0 = t; TH.pv = f.vf; return; } /* the hand drives toward the screen */
      if (RN.arms ? f.ext < 140 && (f.up > 0.04 && f.fwd < 0.08 || f.up > -0.3 && f.fwd < 0.05 && Math.abs(f.lat) > 0.36) /* while you pump your arms, only a hand up by the ear or loaded wide out to the side is a throw coming */ : f.ext < 140 && (f.fwd < 0.08 && f.up > -0.1 || f.fwd < 0.2 && f.up > 0.02 && f.ext < 120 || f.fwd < 0.02 && f.up > -0.25 && Math.hypot(f.fwd, f.lat) > 0.22)) { TH.st = 'cocked'; TH.cock = f; TH.tilt = TH.tilt == null || t - (TH.tiltT || 0) > 400 ? f.tl : TH.tilt + (f.tl - TH.tilt) * 0.4; TH.tiltT = t; } /* the ball up by your ear, elbow bent; or lower but well out to the side or behind you, the way a sidearm loads */
      else if (TH.st === 'cocked' && f.up < -0.3) TH.st = 'idle'; /* the arm dropped to your side */
      return; }
    TH.fr.push(f);
    TH.pv = Math.max(TH.pv, f.vf); if (f.vf < Math.max(0.3, TH.pv * 0.35) || t - TH.t0 > 650) /* the hand has slowed to a third: the ball is out, read it now */ { const s = strokeOf(TH.fr); TH.st = 'idle'; TH.fr = []; if (s) onStroke(s); }
  }
  /* which way the hand went, from every picture of the stroke instead of two of them: one shaky picture hardly moves it, a throw that really went elsewhere still shows */
  function pathOf(fr, rel) { const N = fr.slice(1).filter(f => f.t <= rel.t); if (N.length < 3) return null; const mf = mean(N.map(f => f.fwd)), ml = mean(N.map(f => f.lat)); let a = 0, b = 0; N.forEach(f => { a += (f.fwd - mf) ** 2; b += (f.fwd - mf) * (f.lat - ml); }); return a > 0.004 ? Math.atan2(b, a) / D2R : null; }
  /* arm speed for the distance: the fastest tenth of a second of the stroke, start to end, not the fastest single picture, so camera shake hardly counts */
  function spdOf(fr) { let v = 0; for (let i = 0; i < fr.length; i++) for (let j = i + 1; j < fr.length; j++) { const d = (fr[j].t - fr[i].t) / 1000; if (d < 0.085) continue; v = Math.max(v, Math.hypot(fr[j].fwd - fr[i].fwd, fr[j].lat - fr[i].lat, fr[j].up - fr[i].up) / d); break; } return v; }
  /* where the shoulders faced the moment the hand passed 60% of the way out, worked out between pictures. They turn about 13 degrees from one picture to the next, so taking the nearest picture made the same throw read up to 10 degrees apart */
  function shAt(fr, rel, at) { let v = rel.sh; for (let i = 1; i < fr.length && fr[i].t <= rel.t; i++) if (fr[i].fwd >= at && fr[i - 1].fwd < at) { const a = fr[i - 1], b = fr[i]; v = a.sh + (b.sh - a.sh) * (at - a.fwd) / (b.fwd - a.fwd); } return v; }
  function strokeOf(fr) { const c = fr[0], est = fr.filter(f => f.est).length > fr.length / 2 && HH.best && HH.best.k > 0.5; let rel = c; fr.forEach(f => { if (f.fwd > rel.fwd) rel = f; }); const reach = rel.fwd - c.fwd; if (reach < 0.05) return null;
    return { est, ext: Math.max(...fr.map(f => f.ext)), reach, fwd: rel.fwd, peak: Math.max(...fr.map(f => f.sp || 0)), spd: spdOf(fr), arm: est ? HH.best.dir : Math.atan2(rel.lat - c.lat, reach) / D2R, sh: rel.sh,
      arm2: est ? HH.best.dir : fr.some(f => f.est) ? Math.atan2(rel.lat - c.lat, reach) / D2R : pathOf(fr, rel), sh2: shAt(fr, rel, c.fwd + reach * 0.6), loft: Math.atan2(rel.up, Math.max(0.05, rel.fwd)) / D2R, eUp: rel.eUp, relUp: rel.up, t: rel.t, air: fr.some(f => f.air), tl: TH.tilt == null ? c.tl : TH.tilt }; }
  /* how the body came through: the fastest hip turn, shoulder turn and hand speed, and when each one peaked (hips, then shoulders, then arm = a real throw) */
  function chain(s) { const R = (TH.ring || []).filter(f => f.t >= s.t - 750 && f.t <= s.t + 60), top = k => R.reduce((a, f) => (f[k] || 0) > a.v ? { v: f[k], t: f.t } : a, { v: 0, t: s.t }); const h = top('hipV'), o = top('shV'), a = top('sp'); s.hipV = NB.hips === false ? o.v : h.v; /* hips under the picture: go by the shoulders */ s.shV = o.v; s.tHip = h.t - a.t; s.tSh = o.t - a.t; return s; }
  /* a throw or a fake? Your arm has to get straight and your hand far enough forward. With the elbow low (a sidearm) the arm never gets as straight, so a
     quick one passes with 18 degrees less */
  const isThrow = (s, C) => s.reach >= C.reachT * 0.62 && s.ext >= C.extT /* a straight arm is a throw even when it points right at the camera, which makes the reach look short */ || s.reach >= C.reachT * 1.1 && s.ext >= C.extT - 14 || s.reach >= C.reachT && (s.ext >= C.extT || s.eUp < (C.side != null ? C.side : -0.1) && s.ext >= C.extT - 18 && s.peak >= cuts(C)[0]);
  B.strokeOf = strokeOf;
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
  /* maps made since Dec 22 (C.v2) use the whole stroke; an older map keeps the two-picture way it was measured with, until the next practice round */
  const aimW = (s, w) => w * s.sh2 + (1 - w) * (s.arm2 == null ? s.arm : s.arm2);
  const bodyAim = s => { const C = TC(); return C.v2 && s.sh2 != null ? aimW(s, C.aw == null ? 0.5 : C.aw) : 0.5 * s.sh + 0.5 * s.arm; };
  /* how much of his direction to read from the shoulders and how much from the arm: the mix that puts his own straight throws, soft, hard, short and deep, closest together compared with how far apart his left and right ones are. Half and half unless his throws clearly say otherwise */
  function aimMix(st, l, r) { let best = 0.5, bv = 1e9; if (st.length < 5 || l.length < 2 || r.length < 2) return 0.5; for (let w = 0; w < 1.01; w += 0.1) { const v = st.map(s => aimW(s, w)), m = mean(v), sd = Math.sqrt(mean(v.map(x => (x - m) ** 2))), gap = Math.abs(mean(l.map(s => aimW(s, w))) - mean(r.map(s => aimW(s, w)))); if (gap < 4) continue; const q = (sd + 0.5) / gap * (1 + 0.4 * Math.abs(w - 0.5)); if (q < bv) { bv = q; best = +w.toFixed(1); } } return best; }
  /* arm care (Zach OK'd Dec 21): counts today's throws; a hard one is bullet speed. A reminder at 30 hard ones and every 15 after that */
  function armCount(s) { const C = TC(), day = new Date().toDateString(), A = B.cfg.arm && B.cfg.arm.day === day ? B.cfg.arm : B.cfg.arm = { day, all: 0, hard: 0 }; if (!isThrow(s, C)) return; A.all++; if (s.peak >= cuts(C)[1]) { A.hard++; if (A.hard >= 30 && (A.hard - 30) % 15 === 0) toastB(A.hard + ' hard throws today. Give your arm a few minutes, and stop if your shoulder or elbow hurts.'); } save(); }
  const afWords = () => { const N = (B.cfg.af || []).slice(-10); return N.length < 3 ? '' : N.filter(x => x.ok).length + ' of your last ' + N.length + ' throws went where you meant.'; }; const armWords = () => { const A = B.cfg.arm && B.cfg.arm.day === new Date().toDateString() ? B.cfg.arm : { all: 0, hard: 0 }; return 'Today: ' + A.all + ' throw' + (A.all === 1 ? '' : 's') + ', ' + A.hard + ' hard.'; };
  B.armWords = armWords;
  function onStroke(s) { if (RN.arms && !TH.cal && !isThrow(s, TC())) return; /* an arm swing is not a pump fake */ MS.read = performance.now(); chain(s); TH.lastS = s; armCount(s); if (!TH.cal && MT.mode !== 'fast') knowThrow(s);
    if (TH.cal) { calStroke(s); return; }
    if (MT.on) { mtStroke(s); return; }
    if (!thLive() && !B.testTh) { idleThrow(s); return; } const C = B.cfg.th; if (!C || !C.done) return; const now = performance.now(); if (now - TH.last < 700) return; if (S.phase !== 'pre' && !B.testTh) return;
    /* a bent elbow alone never makes it a pump fake: an arm coming at the camera looks bent, and a hidden hand is only a guess (Zach's real throw read 102 degrees). On the
       practice field any real swing counts and teaches where HIS arm finishes. In a play, an unclear one waits up to a quarter second: the hand that comes back is a fake,
       the hand that goes on down and through is a throw */
    if (B.RG && B.RG.on && !B.fieldRun && (isThrow(s, C) || s.peak > 1.8 && s.reach >= Math.min(0.12, C.reachT * 0.5))) { finLearn(s, C); TH.last = now; TH.call = 'throw'; bodyThrow(s); return; }
    if (!(isThrow(s, C) && s.ext >= 120) && s.peak > 1.8 && s.reach >= C.reachT * 0.5 && (isThrow(s, C) || s.est || s.ext >= C.extT - 45)) { TH.amb = { s, t: s.tEnd || TH.prev.t, top: TH.prev.fwd, up: TH.prev.up, sure: s.reach >= C.reachT * (s.est ? 1 : 1.3) && (isThrow(s, C) || s.est || s.ext >= C.extT - 18) }; return; }
    strokeDo(s, isThrow(s, C)); }
  function finLearn(s, C) { const F = C.fin = (C.fin || []).concat(Math.round(s.ext)).slice(-8); if (F.length < 3) return; const q = F.slice().sort((a, b) => a - b); C.extT = Math.min(C.extT, cl(q[q.length > 4 ? 1 : 0] - 8, 85, 165)); save(); }
  function ambFeed(f, t) { const A = TH.amb, back = (A.top - f.fwd) / Math.max(0.1, A.s.reach), fell = A.up - f.up; A.top = Math.max(A.top, f.fwd); const thr = fell > 0.2 ? true : back > 0.4 && fell < 0.12 ? false : t - A.t > 240 ? A.sure : null; if (thr == null) return; TH.amb = null; if (S.phase === 'pre' && !S.releaseT || B.testTh) strokeDo(A.s, thr); }
  function strokeDo(s, thr) { const C = B.cfg.th, now = performance.now(); if (!C) return; TH.call = thr ? 'throw' : 'pump';
    if (thr) { TH.last = now; bodyThrow(s); }
    else if (s.reach >= Math.min(0.08, C.reachT * 0.5)) { if (s.peak > 1.5) missNote('I read that as a pump fake: ' + (s.ext < C.extT ? 'your arm stopped bent, at ' + Math.round(s.ext) + '\u00b0. A throw is over ' + Math.round(C.extT) + '\u00b0.' : 'your hand did not go far enough forward.'), 'Finish the throw all the way out.', { ext: s.ext, reach: s.reach, est: s.est ? 1 : 0 }); if (isOff('pump')) return; TH.last = now; const n = S.pumps; pumpFake(); if (S.pumps > n) { B.did = 'Pump fake (your arm)'; uiStrip(); } } }
    /* before a practice round the move test starts from typical numbers and learns yours */
  const DEFC = () => ({ extT: 145, reachT: 0.25, y0: 0, yk: 1.6, ax0: 0, l0: -12, l1: 20, pk: 5, side: -0.12, cent: { normal: [5, 5], bullet: [8, 2], touch: [3, 18] } });
  const TC = own => B.cfg.th && B.cfg.th.done ? B.cfg.th : B.cfg.thD || (own ? (B.cfg.thD = DEFC()) : DEFC());
  /* how far: 0 = your short throw, 1 = your deep one, from the arm's height or (once you save it in Throw spots) from the front shoulder's tilt */
  /* how far, from his short and deep practice throws (Zach, Dec 22: "I thought the arm speed helps determine the throw"). Three things can carry it: how fast the
     hand went, how far back the shoulders tilt, how high the arm points. Each counts by how clearly it told his own short throws from his deep ones, with speed
     first in line, so one release at every distance works: then only speed differs, and only speed decides. Hips and shoulders count through the speed they add */
  const DK = [['spd', 1, 0.09], ['tl', 0.6, 4], ['loft', 0.3, 5]];
  function distFit(sh, dp, bu) { if (sh.length < 2 || dp.length < 2) return null; const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); }, P = {}; let sum = 0;
    DK.forEach(([k, pr, fl]) => { const a = sh.map(s => s[k]), b = dp.map(s => s[k]), d = mean(b) - mean(a), n = Math.max((sd(a) + sd(b)) / 2 * 1.4, k === 'spd' ? fl * mean(b) : fl), z = d / n; const w = z >= 1.5 ? pr * Math.min(z, 6) ** 2 : 0; P[k] = { a: mean(a), b: mean(b), w }; sum += w; }); if (!sum) return null; DK.forEach(([k]) => { P[k].w = +(P[k].w / sum).toFixed(3); }); P.off = 0;
    /* hips (Zach, Dec 22: "less hips in medium and short throws and more hips in long throws"): how fast the body turned, when his own deep throws clearly turn faster than his short ones. A clue, never a rule: it moves the read by 3 yards at most, so a deep ball without the hips still goes deep. bh = learned from the hips or, up close, the shoulders */
    { const a = sh.map(s => s.hipV || 0), b = dp.map(s => s.hipV || 0), d = mean(b) - mean(a), z = d / Math.max((sd(a) + sd(b)) / 2 * 1.4, 45); if (z >= 1.5) P.turn = { a: Math.round(mean(a)), b: Math.round(mean(b)), w: +(0.25 * Math.min(z, 4) / 4).toFixed(3), bh: NB.hips !== false ? 1 : 0 }; }
    P.r = +mean((bu.length ? bu : dp).map(s => s.spd / Math.max(0.1, s.peak))).toFixed(3); if (bu.length) P.bu = { tl: mean(bu.map(s => s.tl)), loft: mean(bu.map(s => s.loft)) }; return P; }
  B.distFit = distFit;
  const distFr = (s, P, noSpeed) => { let v = 0, w = 0; DK.forEach(([k]) => { const q = P[k]; if (!q.w || noSpeed && k === 'spd') return; let f = (s[k] - q.a) / (q.b - q.a); if (k === 'spd' && f > 1 && B.cfg.max && P.r) { const top = B.cfg.max.arm * P.r; f = 1 + 0.4 * (s.spd - q.b) / Math.max(0.12 * top, 0.95 * top - q.b); } /* harder than his deep throw: his hardest is the far end */ v += q.w * cl(f, -0.4, 2); w += q.w; }); let q = w ? v / w : 0.3; if (P.turn && s.hipV != null && P.turn.bh === (NB.hips !== false ? 1 : 0)) q += cl((cl((s.hipV - P.turn.a) / (P.turn.b - P.turn.a), -0.4, 1.6) - q) * P.turn.w, -0.11, 0.11); return cl(q * (P.gn || 1) + (P.off || 0) / 27, -0.3, 1.6); };
  /* a hard throw is a rope or a deep ball: whichever his arm's angle was closer to in practice. When he throws both the same way it can't be told, so it is a deep ball, and a bullet has to be called */
  const ropeOf = (s, P) => { if (!P.bu) return false; let r = 0, d = 0, n = 0; [['tl', 4], ['loft', 5]].forEach(([k, fl]) => { if (Math.abs(P[k].b - P.bu[k]) < fl * 1.5) return; n++; r += Math.abs(s[k] - P.bu[k]) / fl; d += Math.abs(s[k] - P[k].b) / fl; }); return n > 0 && r < d; };
  const farFr = (s, C, by) => !by && C.dist && s.spd != null ? distFr(s, C.dist, s.rope) : (by || C.far) === 'tilt' && s.tl != null ? cl((s.tl - (C.t0 || 0)) / ((C.t1 - C.t0) || 25), -0.3, 1.6) : cl((s.loft - C.l0) / ((C.l1 - C.l0) || 20), -0.3, 1.6);
  function classify(s, all) { const C = TC(), c = C.cent || {}; let best = 'normal', bd = 1e9;
    Object.keys(c).forEach(k => { if (!c[k] || (!all && k !== 'normal' && isOff(k))) return; const d = Math.hypot((s.peak - c[k][0]) / (C.pk || 3), 0); /* how hard = arm speed only */ if (d < bd) { bd = d; best = k; } }); return best; }
  /* yards from your motion. Short to deep is your practice round's low and high throws (8 to 35). Higher than your deep one keeps climbing: at an easy arm to
     51, and with your hardest arm to the longest ball this quarterback has on the keyboard (Zach: "my longest on the keyboard should be as long as my longest
     on the 360"). Harder than your saved hardest counts as the full distance, no more */
  const farYds = (fr, pk) => { if (fr <= 1) return cl(8 + 27 * fr, 4, 35); const C = TC(), m = B.cfg.max ? B.cfg.max.arm : (C.cent && C.cent.bullet || [C.pk * 1.4])[0], n = (C.cent && C.cent.normal || [C.pk])[0], e = C.dist && C.dist.spd.w > 0.5 ? 1 : cl(((pk || 0) - n) / Math.max(0.3, m * 0.93 - n), 0, 1); return 35 + cl((fr - 1) / 0.4, 0, 1) * (16 + Math.max(0, qbMax() - 51) * e); };
  function qbMax() { const now = performance.now(); if (qbMax.t && now - qbMax.t < 400) return qbMax.v; let v = 55; try { v = aimUp('normal', S.yaw || 0, 200).d; } catch (e) {} qbMax.t = now; return qbMax.v = v; }
  B.qbMax = qbMax;
  function pitchFor(s, cap) { const d = farYds(farFr(s, B.cfg.th), s.peak); return cap ? Math.min(d, cap) : d; }
  /* how high to throw it so it really comes down that far away. The ball drops on its way (a mouse throw makes you aim higher for distance; an arm can't show
     that to a camera), so this tries heights with the game's own ball flight and takes the one that gets there: chest high for a man, on the ground for a
     target board. Past what that throw can reach, it goes as far as it can. No wind and no miss in here: those still move the ball. It knows only the
     distance your body asked for, never where a receiver is (Zach, Dec 22: "accurate, not like I'm getting aim assist") */
  function aimUp(type, yaw, d) { const w0 = S.wind, a0 = handPos.arm, hgt = drillOn() && !(S.arc && S.drill === 'arcade' && S.arc.moving) ? 0.3 : 1.35; let best = null; const go = deg => { const p = deg * D2R, v = launchVel({ x: Math.sin(yaw) * Math.cos(p), y: Math.sin(p), z: Math.cos(yaw) * Math.cos(p) }, type, false, null), h = handPos(), b = { x: h.x, y: h.y, z: h.z, vx: v.vx, vy: v.vy, vz: v.vz }; for (let k = 0; k < 400 && !(b.vy < 0 && b.y <= hgt); k++) ballStep(b, 1 / 60); const r = Math.hypot(b.x - qbP.x, b.z - qbP.z), e = Math.abs(r - d); if (!best || e < best.e - 0.01) best = { e, deg, r }; return r; };
    try { S.wind = { ax: 0, az: 0 }; if (type === 'side') handPos.arm = sideArmPick(); let last = -1; for (let a = -24; a <= 34; a += 2) { const r = go(a); if (r > d + 6 && a > -20 || r < last - 0.5) break; last = r; } const c = best.deg; for (let a = c - 1.75; a < c + 1.8; a += 0.25) go(a); } catch (e) { console.error(e); } finally { S.wind = w0; handPos.arm = a0; }
    return best ? { p: best.deg * D2R, d: best.r } : { p: 0, d }; }
  function typeFor(s) { const C = B.cfg.th; let type = B.callType() || (s.eUp < (C.side != null ? C.side : -0.1) ? 'side' : classify(s)); if (type === 'side' && S.crossed) type = 'normal'; if (C.dist) { if (type === 'bullet' && B.callType() !== 'bullet' && !ropeOf(s, C.dist)) type = 'normal'; s.rope = type === 'bullet'; } return type; }
  /* what the game would do with this throw, without throwing it: type, yards, and degrees off straight ahead (+ = left) */
  B.howFar = s => { const C = B.cfg.th; if (!s || !C || !C.done) return null; const type = typeFor(s); return { type, yd: pitchFor(s, s.air ? 15 : 0), aim: (bodyAim(s) - C.y0) * C.yk }; };
  function bodyThrow(s) { const C = B.cfg.th, why = [];
    const ex = RG.on ? RG.y0 - S.yaw : 0; /* every throw on the practice field is measured from the same straight ahead, even while the view is still coming back */
    let type = typeFor(s);
    let yawD = (bodyAim(s) - C.y0) * C.yk; const ax = s.arm - s.sh - C.ax0;
    if (Math.abs(ax) > 28) { const pull = (Math.abs(ax) - 28) * 0.2 * Math.sign(ax); yawD -= pull * Math.sign(C.yk); why.push('Across your body: your arm went ' + Math.round(Math.abs(ax)) + ' degrees away from where your shoulders faced, so the ball pulled about ' + Math.abs(pull).toFixed(1) + ' degrees. Turn your shoulders to the target.'); }
    const want = pitchFor(s, s.air ? 15 : 0); if (type === 'bullet' && want > 38 && B.callType() !== 'bullet') type = 'normal'; /* hard and high is a deep ball, not a rope: a bullet can't go that far */
    if (s.air) { yawD += (Math.random() * 2 - 1) * 1.5; why.push('Jump throw: both feet off the ground, so it is a short ball (15 yards at most) and a little less accurate.'); }
    /* aim the throw: turn the camera for this one call only (the head layer comes off, so your head only looks), then put it back */
    const q0 = camera.quaternion.clone(), y0 = S.yaw, p0 = S.pitch, dy = yawD * D2R - (B.Happ || 0) + ex; let pf = null;
    try { camera.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dy)); { const a = aimDir(); pf = aimUp(type, Math.atan2(a.x, a.z), want); } camera.rotateX(pf.p - S.pitch); S.pitch = pf.p; S.yaw = y0 + dy;
      const was = S.pending; throwNow(type); if (S.pending && S.pending !== was) { S.pending.hot = null; /* your arm decides: the game's own help on quick throws to a man near your aim stays off */ TH.pend = true; TH.why = why.join(' '); TH.info = { type, yaw: +(yawD).toFixed(1), d: Math.round(pf.d), air: s.air }; afThrow(s, y0 - (B.Happ || 0) + ex, yawD, pf.d); B.did = 'Arm throw: ' + type + ', ' + Math.round(pf.d) + ' yd'; if (RG.on && AF.cur) rgThrow(s, AF.cur); uiStrip(); } }
    finally { camera.quaternion.copy(q0); S.yaw = y0; S.pitch = p0; } }
  B.bodyThrow = bodyThrow;
  /* ---------------- "that's where I meant it" (Zach, Dec 21) ----------------
     After an arm throw the play's end asks if the ball was read the way you meant it: on the laptop (Y or N) and on the phone. If not, you tap where you meant.
     Your answers never change anything by themselves. When enough of them lean the same way it offers a corrected throw map, and only Save uses it. Coming up
     short or late still counts as a miss: this fixes the camera's reading, not your throw. */
  const afName = r => String(r.readNum || r.role || '').slice(0, 2); /* his read number, the way the field shows it */
  const AF = { cur: null, id: Date.now() % 1e6, open: '' }; B.AF = AF;
  function afThrow(s, base, a, d) { afClose(); const at = [qbP.x + Math.sin(base + a * D2R) * d, qbP.z + Math.cos(base + a * D2R) * d]; AF.cur = { id: ++AF.id, src: PH.src, aim: bodyAim(s), tl: s.tl, loft: s.loft, pk: s.peak, spd: s.spd, rope: !!s.rope, air: !!s.air, base, a, d, q: { qb: [+qbP.x.toFixed(1), +qbP.z.toFixed(1)], aim: at.map(v => +v.toFixed(1)), los: S.los, rec: [] }, st: 'wait' }; }
  /* every picture while the ball is in the air, then once more when it lands: where your receivers were */
  setInterval(() => { const c = AF.cur; if (!c) { if (AF.open && ['snapping', 'live'].includes(S.state) && !drillOn()) afClose(); return; } if (c.st === 'wait') { if (S.phase === 'air') c.st = 'air'; else if (S.state !== 'live') AF.cur = null; } if (c.st === 'air') { c.q.rec = (S.recA || []).filter(r => !r.block).map(r => [afName(r), +r.x.toFixed(1), +r.z.toFixed(1)]); if (S.phase !== 'air' || S.state !== 'live') c.st = 'land'; }
    if (AF.open === 'ask' && S.state === 'presnap') { AF.open = ''; afBox().hidden = true; } /* the next play is up: the laptop's buttons step aside, the phone's stay until the snap */
    if (c.st === 'land' && (S.state === 'result' || drillOn())) { c.st = 'ask'; afAsk(); if (drillOn() && TH.why) { const w = TH.why; TH.why = ''; try { toast(w); } catch (e) {} } } else if ((c.st === 'ask' || AF.open) && !['result', 'replay', 'presnap'].includes(S.state) && !drillOn()) afClose(); }, 60);
  /* Open Field and Target Range (his warm-up, Zach Dec 22): the ball lands and you just throw again, there is no result card. So it asks as soon as the ball lands, and your next throw puts the question away */
  const drillOn = () => S.mode === 'training' && (S.drill === 'open' || S.drill === 'arcade') && S.state === 'live';
  const relock = () => { if (drillOn() && settings.aim === 'look' && !S.lockFailed && !document.pointerLockElement) { try { requestLock(); } catch (e) {} } };
  const afBox = () => { let e = document.getElementById('afBox'); if (!e) { e = document.createElement('div'); e.id = 'afBox'; e.setAttribute('role', 'group'); e.setAttribute('aria-label', 'Was that where you meant it?'); document.body.appendChild(e); } return e; };
  function afClose() { AF.cur = null; AF.open = ''; const e = document.getElementById('afBox'); if (e) e.hidden = true; if (PH.up) PH.K.tell({ ask: null }); }
  function afAsk() { AF.open = 'ask'; const e = afBox(), c = AF.cur; e.hidden = false; e.innerHTML = '<b>Did I read that throw right?</b><button type="button" id="afY" class="yes">\u2713 That\u2019s where I meant it <kbd>Y</kbd></button><button type="button" id="afN" class="no">\u2717 Not where I meant it <kbd>N</kbd></button>'; document.getElementById('afY').onclick = () => afAnswer(c.id, true); document.getElementById('afN').onclick = afPick; if (PH.up) PH.K.tell({ ask: { id: c.id, q: c.q } }); }
  function afPick() { const c = AF.cur; if (!c) return; AF.open = 'pick'; if (document.pointerLockElement) document.exitPointerLock(); /* you need the pointer to show where */ const e = afBox(); e.innerHTML = '<b>Click where you meant it</b><canvas width="640" height="460"></canvas><button type="button" id="afX">Skip</button>'; const cv = e.querySelector('canvas'); READER.field(cv, c.q); cv.onclick = v => { const t = READER.fieldPick(cv, c.q, v); READER.field(cv, c.q, t); setTimeout(() => afAnswer(c.id, false, t[0], t[1]), 350); relock(); }; document.getElementById('afX').onclick = () => { afClose(); relock(); }; }
  function afAnswer(id, ok, x, z) { const c = AF.cur; if (!c || c.id !== id) return; let a = c.a, d = c.d; if (!ok) { const dx = x - c.q.qb[0], dz = z - c.q.qb[1]; d = Math.hypot(dx, dz); a = ((Math.atan2(dx, dz) - c.base) / D2R % 360 + 540) % 360 - 180; } const ea = a - c.a, ed = d - c.d, near = Math.abs(ea) < 3.5 && Math.abs(ed) < 3.5;
    (B.cfg.af = B.cfg.af || []).push({ t: Date.now(), s: c.src, aim: +c.aim.toFixed(2), tl: +c.tl.toFixed(2), loft: +c.loft.toFixed(2), peak: +c.pk.toFixed(2), spd: +(c.spd || 0).toFixed(2), rope: c.rope, a: +a.toFixed(1), d: +d.toFixed(1), ok: ok || near ? 1 : 0, air: c.air ? 1 : 0 }); B.cfg.af = B.cfg.af.slice(-60); save(); const off = []; if (Math.abs(ea) >= 3.5) off.push(Math.round(Math.abs(ea)) + '\u00b0 too far ' + (ea > 0 ? 'right' : 'left')); if (Math.abs(ed) >= 3.5) off.push(Math.round(Math.abs(ed)) + ' yards ' + (ed > 0 ? 'short' : 'long'));
    afTell(ok ? 'Good. ' + afWords() : near ? 'I read it where you meant it. The ball itself got away from you.' : 'Got it: I read that ' + off.join(' and ') + '.', afFix()); AF.cur = null; if (PH.up) PH.K.tell({ ask: null }); }
  /* what the answers say about the map: the middle of the misses, for direction and for distance. Offered only when it would have been right clearly more often */
  function afFix() { const C = B.cfg.th; if (!C || !C.done) return null; const N = (B.cfg.af || []).filter(x => x.t > (B.cfg.afT || 0) && x.s === PH.src); if (N.length < 6 || N.length < (B.cfg.afHold || 0)) return null; const med = v => { v = v.slice().sort((a, b) => a - b); return v.length % 2 ? v[v.length >> 1] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2; };
    const A = x => (x.aim - C.y0) * C.yk, D = x => farYds(farFr(x, C), x.peak), G = N.filter(x => !x.air), da = cl(med(N.map(x => x.a - A(x))), -20, 20), dd = G.length > 3 ? cl(med(G.map(x => x.d - D(x))), -15, 15) : 0; const hit = (sa, sd) => N.filter(x => Math.abs(x.a - A(x) - sa) <= 5 && (x.air || Math.abs(x.d - D(x) - sd) <= Math.max(4, x.d * 0.2))).length, was = hit(0, 0), now = hit(da, dd); if (now < was + 2) return N.length >= 8 && was < N.length * 0.5 ? { mixed: true, n: N.length } : null;
    const w = []; if (Math.abs(da) >= 2) w.push(Math.round(Math.abs(da)) + '\u00b0 too far ' + (da > 0 ? 'right' : 'left')); if (Math.abs(dd) >= 2) w.push(Math.round(Math.abs(dd)) + ' yards too ' + (dd > 0 ? 'short' : 'long')); return { da, dd, was, now, n: N.length, w: w.join(' and ') }; }
  const fixWords = F => 'I keep reading you ' + F.w + '. A corrected map would have been right on ' + F.now + ' of ' + F.n + ' throws, not ' + F.was + '.';
  function afSave() { const F = afFix(); if (!F || F.mixed) return; const C = B.cfg.th; B.cfg.thPrev = Object.assign({}, C, { src: PH.src }); C.y0 -= F.da / C.yk; const k = F.dd / 27; if (C.dist) C.dist = Object.assign({}, C.dist, { off: (C.dist.off || 0) + F.dd }); const a = (C.t1 - C.t0) || 25, b = (C.l1 - C.l0) || 20; if (C.far === 'tilt') { C.t0 -= k * a; C.t1 -= k * a; } else { C.l0 -= k * b; C.l1 -= k * b; } B.cfg.afT = Date.now(); B.cfg.afHold = 0; save(); afTell('\u2713 Corrected throw map saved. Undo is in Camera > Throw spots.'); if (MT.on) mtUI(); }
  function afKeep() { const F = afFix(); B.cfg.afHold = (F ? F.n : 6) + 4; save(); afTell('Kept your map as it is.'); if (MT.on) mtUI(); }
  function afUndo() { const P = B.cfg.thPrev; if (!P || !B.cfg.th) return; const src = P.src, C = Object.assign({}, P); delete C.src; if (src === PH.src) Object.assign(B.cfg.th, aimPick(C)); else { B.cfg.aims = B.cfg.aims || {}; B.cfg.aims[src] = aimPick(C); } delete B.cfg.thPrev; save(); toastB('Your earlier throw map is back.'); if (MT.on) mtUI(); }
  function afTell(t, F) { const e = afBox(), off = F && !F.mixed; e.hidden = false; AF.open = off ? 'fix' : 'told'; e.innerHTML = '<b>' + esc(t) + '</b>' + (off ? '<p>' + esc(fixWords(F)) + '</p><button type="button" id="afS" class="yes">Save corrected map</button><button type="button" id="afK">Keep mine</button>' : F ? '<p>Your misses go different ways, so moving the map would not help. Redo Throw spots.</p>' : ''); if (off) { document.getElementById('afS').onclick = afSave; document.getElementById('afK').onclick = afKeep; } else { const id = AF.tk = (AF.tk || 0) + 1; setTimeout(() => { if (AF.tk === id && AF.open === 'told') { AF.open = ''; e.hidden = true; } }, F ? 6000 : 3500); } if (PH.up) PH.K.tell({ told: t + (off ? ' ' + fixWords(F) : F ? ' Your misses go different ways. Redo Throw spots on the laptop.' : ''), offer: !!off }); }
  addEventListener('keydown', e => { if (AF.open !== 'ask' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (k !== 'y' && k !== 'n') return; e.preventDefault(); e.stopImmediatePropagation(); if (k === 'y') afAnswer(AF.cur.id, true); else afPick(); }, true);
  Object.assign(B, { afAsk, afThrow, afAnswer, afFix, afSave, afKeep, afUndo, afPick });
  /* the log: every arm throw and how it ended (complete or not), for your accuracy over time */
  const ep0 = endPlay; endPlay = function (kind) { try { if (TH.pend) { TH.pend = false; if (kind !== 'pi') { const L = B.cfg.thLog = (B.cfg.thLog || []).slice(-199); L.push({ d: Date.now(), c: kind === 'inc' || kind === 'int' ? 0 : 1, i: kind === 'int' ? 1 : 0 }); save(); }
        if (TH.why) { const w = TH.why; TH.why = ''; setTimeout(() => { try { toast(w); } catch (e) {} }, 1400); } } } catch (e) {} return ep0.apply(this, arguments); };
  function thStats() { const L = B.cfg.thLog || []; if (!L.length) return 'No arm throws yet.'; const l20 = L.slice(-20), pc = a => Math.round(100 * a.filter(x => x.c).length / a.length);
    return 'Arm throws: ' + L.length + ', ' + pc(L) + '% complete' + (L.length > 20 ? ' (last 20: ' + pc(l20) + '%)' : '') + ', ' + L.filter(x => x.i).length + ' picked off.'; }
  B.thStats = thStats;
  /* the practice round: shown inside Body check (your stick figure), one step at a time; every stroke is kept, then the fit is saved */
  const CAL = [
    ['n0', 3, 'Throw 3 normal passes straight at the middle of the screen, chest high.'],
    ['nl', 2, 'Throw 2 normal passes at the LEFT edge of the screen.'],
    ['nr', 2, 'Throw 2 normal passes at the RIGHT edge of the screen.'],
    ['sh', 2, 'Throw 2 short passes straight ahead: a receiver 8 yards away. Same motion, just easier.'],
    ['dp', 2, 'Throw 2 deep balls straight ahead: 35 yards downfield. Same motion, more arm.'],
    ['bu', 2, 'Throw 2 bullets: hard and flat at the middle.'],
    ['to', 2, 'Throw 2 touch passes straight ahead: soft, with air under them.'],
    ['pf', 2, 'Make 2 pump fakes: start the throw and stop before your arm is straight.']];
  function calStart() { B.bodyOpen('cal'); }
  function calStroke(s) { const C = TH.cal, st = CAL[C.i]; if (!st) return; (C.got[st[0]] = C.got[st[0]] || []).push(s); if (C.got[st[0]].length >= st[1]) C.i++; if (C.i >= CAL.length) { calFit(); if (C.cb) lvTell(C.cb, { i: CAL.length, n: CAL.length, text: '', got: 0, need: 0, done: true, m: numsOf(s) }); } calUI(); }
  function calFit() { const g = TH.cal.got, thr = ['n0', 'nl', 'nr', 'sh', 'dp', 'bu', 'to'].flatMap(k => g[k] || []), pf = g.pf || [], f = k => (g[k] || []);
    const old = B.cfg.th || {}, C = { done: true, v2: true, t: Date.now(), t0: old.t0, t1: old.t1 };
    const cut = (k, lo, hi, d) => { if (!pf.length) return d; const a = Math.min(...thr.map(s => s[k])), z = Math.max(...pf.map(s => s[k])); return cl(a > z ? (a + z) / 2 : (mean(thr.map(s => s[k])) + mean(pf.map(s => s[k]))) / 2, lo, hi); };
    C.extT = cut('ext', 110, 165, 145); C.reachT = cut('reach', 0.12, 0.5, 0.25); /* halfway between your shortest real throw and your longest pump fake */
    C.aw = aimMix(['n0', 'sh', 'dp', 'bu', 'to'].flatMap(f), f('nl'), f('nr')); const bA = x => aimW(x, C.aw);
    C.y0 = mean(['n0', 'sh', 'dp', 'bu', 'to'].flatMap(f).map(bA)); if (!isFinite(C.y0)) C.y0 = 0;
    const L = mean(f('nl').map(bA)), Rt = mean(f('nr').map(bA)); C.yk = isFinite(L) && isFinite(Rt) && Math.abs(L - Rt) > 4 ? 50 / (L - Rt) : 1.6; C.yk = Math.sign(C.yk) * cl(Math.abs(C.yk), 0.5, 6); /* the screen edges are about 25 degrees each way: this learns your gain and which way is which */
    C.ax0 = mean(f('n0').map(s => s.arm - s.sh)); if (!isFinite(C.ax0)) C.ax0 = 0;
    C.l0 = mean(f('sh').map(s => s.loft)); C.l1 = mean(f('dp').map(s => s.loft)); if (!(C.l1 - C.l0 > 4)) { const m = mean(f('n0').map(s => s.loft)) || 0; C.l0 = m - 10; C.l1 = m + 15; }
    const nn = [...f('n0'), ...f('nl'), ...f('nr')]; C.pk = mean(nn.map(s => s.peak)) || 3;
    C.dist = distFit(f('sh'), f('dp'), f('bu'));
    C.cent = { normal: [C.pk, mean(nn.map(s => s.loft))], bullet: f('bu').length ? [mean(f('bu').map(s => s.peak)), mean(f('bu').map(s => s.loft))] : null, touch: f('to').length ? [mean(f('to').map(s => s.peak)), mean(f('to').map(s => s.loft))] : null };
    C.side = Math.min(-0.1, Math.min(...thr.map(s => s.eUp)) - 0.06); /* lower than any practice throw's elbow = sidearm */
    const smp = a => a.map(s => [s.ext, s.reach, s.peak, s.loft].map(v => +v.toFixed(3))); B.cfg.thS = { normal: smp(nn).slice(-8), bullet: smp(f('bu')), touch: smp(f('to')), pump: smp(pf), eS: (B.cfg.thS || {}).eS || [], eO: thr.map(s => +s.eUp.toFixed(3)).slice(-8) }; /* the move test keeps learning from here */
    { const k = ['ext', 'reach', 'peak', 'spd', 'loft', 'tl', 'arm', 'arm2', 'sh', 'sh2', 'eUp', 'hipV', 'shV']; C.raw = Object.fromEntries(Object.keys(g).map(a => [a, g[a].map(x => k.map(q => x[q] == null ? null : +x[q].toFixed(2)))])); } /* his practice throws as plain numbers, so a better reading later never needs a new round */
    fitSide(C); B.cfg.th = C; B.cfg.throws = true; save(); TH.cal = null; toastB('Practice round saved: arm throws are on.'); }
  B.calStart = calStart; B.CAL = CAL; B.TH = TH;
  function calUI() { calTell(); const host = document.getElementById('bcSide'); if (!host) return; let el = document.getElementById('bcCal');
    if (!el) { el = document.createElement('div'); el.id = 'bcCal'; el.style.cssText = 'padding:8px 10px;border-radius:8px;background:rgba(255,211,77,.08);border:1px solid rgba(255,211,77,.3)'; host.appendChild(el); }
    const C = TH.cal; if (!C) { el.innerHTML = '<b>Practice round done.</b> ' + esc(thStats()); return; }
    const st = CAL[C.i], n = (C.got[st[0]] || []).length, s = TH.lastS;
    el.innerHTML = '<b>Practice round ' + (C.i + 1) + ' of ' + CAL.length + '</b>: ' + esc(st[2]) + ' <span style="opacity:.75">(' + n + ' of ' + st[1] + ')</span>' +
      (s ? '<br><span style="opacity:.75">Last read: elbow ' + Math.round(s.ext) + ' deg, hand ' + Math.round(s.reach * 100) + ' cm forward, speed ' + s.peak.toFixed(1) + ' m/s, arm ' + Math.round(s.loft) + ' deg up' + (s.air ? ', feet off' : '') + '</span>' : '') +
      '<div class="row" style="margin-top:6px"><button type="button" class="bs-more" id="bcRedo">Redo this step</button><button type="button" class="bs-more" id="bcStop">Stop</button></div>';
    el.querySelector('#bcRedo').onclick = () => { delete C.got[st[0]]; calUI(); }; el.querySelector('#bcStop').onclick = () => { TH.cal = null; el.innerHTML = 'Practice round stopped: nothing saved.'; }; }

  /* ---------------- the move test (Zach, Dec 21: "if you can't read and tell me out of game it won't work in game") ----------------
     The same reader the game uses, with every move live at once. Spam: do anything, it names each move as it reads it. Call: it calls a move, scores the
     read, gives one tip after a miss, and tunes that move's threshold to your saved tries. Throw spots: nine called spots, and where each ball goes.
     Only WHICH move it was is tuned here on its own. Where a throw goes changes only when you press Save this map; nothing pulls toward a receiver. */
  const MVK = 'pocketreads.moves', MV = [['normal', 'Normal throw'], ['bullet', 'Bullet'], ['touch', 'Touch pass'], ['pump', 'Pump fake'], ['jukeL', 'Juke left'], ['jukeR', 'Juke right'], ['spin', 'Spin'], ['dive', 'Dive'], ['slide', 'Slide'], ['duck', 'Duck'], ['runL', 'Run left'], ['runR', 'Run right']];
  const COMBO = [['duck+hurdle', 'Duck, hurdle'], ['jukeL+spin', 'Juke left, spin'], ['jukeR+spin', 'Juke right, spin'], ['duck+jukeL', 'Duck, juke left'], ['duck+jukeR', 'Duck, juke right']], MNAME = Object.assign({ side: 'Sidearm', run: 'Run straight', hurdle: 'Hurdle' }, Object.fromEntries(MV), Object.fromEntries(COMBO)), gameKey = k => k === 'jukeL' || k === 'jukeR' ? 'juke' : k, THROWS = ['normal', 'bullet', 'touch', 'side'];
  let tries = {}; try { tries = JSON.parse(localStorage.getItem(MVK) || '{}') || {}; } catch (e) {}
  const saveTries = () => { try { localStorage.setItem(MVK, JSON.stringify(tries)); } catch (e) {} };
  const MT = { on: false, mode: '', log: [], str: {}, w: null, ask: null, q: [], spots: [], timer: 0 };
  const isOff = k => !!(B.cfg.off || {})[k]; /* moves you switched off for the game (the keys still do them) */
  const newWin = () => { MT.str = {}; MT.w = { air: 0, sh: 0, dx: 0, drop: 0, low: 0, ext2: 0, flips: 0, hip: 0, s: null, body: false, n: 0, lost: 0, cock: false, vf: 0 }; };
  const seen = (k, v) => { if (MT.on && v > (MT.str[k] || 0)) MT.str[k] = v; };
  /* everything the test reads comes through here: kind, the moment it happened (the release, the hop, the first step), and the stroke for a throw */
  function mtRead(kind, evT, s) { const now = performance.now(), ms = Math.max(0, Math.round(now - evT)); const e = { kind, ms, s, t: now }; MT.last = e;
    if (MT.mode === 'coach' || MT.mode === 'feed') { e.t0 = evT; if (s && s.air && THROWS.includes(kind)) { e.type = kind; e.kind = 'jump'; } else if (THROWS.includes(kind)) e.type = kind; if (MT.mode === 'coach') coachRead(e); else feedRead(e); return; }
    if (MT.mode === 'spam') { MT.log.unshift(e); MT.log.length = Math.min(MT.log.length, 9); mtFlash(MNAME[kind] + (s && s.air ? ' (jump)' : ''), delayWords(kind, ms) + (s ? ' \u00b7 ' + s.peak.toFixed(1) + ' m/s' : ''), 'ok'); mtUI(); }
    else if (MT.mode === 'combo' && MT.ask && MT.ask.go && evT >= MT.ask.go - 150) comboStep(e);
    else if (MT.mode === 'fast' && s && THROWS.includes(kind)) fastThrow(s);
    else if (MT.mode === 'call' && MT.ask && MT.ask.go && evT >= MT.ask.go - 150) mtScore(e);
    else if (MT.mode === 'map' && s && MT.ask && THROWS.includes(kind)) mapThrow(s, kind); }
  const delayWords = (k, ms) => (ms / 1000).toFixed(2) + ' s after ' + (THROWS.includes(k) ? 'the release' : k === 'pump' ? 'you stopped' : k === 'slide' ? 'you got down' : 'you started');
  function mtStroke(s) { const C = TC(), now = performance.now(); MT.w.s = !MT.w.s || s.reach > MT.w.s.reach ? s : MT.w.s; if (now - TH.last < 500 || now - M.last < 400 && (!isThrow(s, C) || /spin|dive/.test(M.lastK || ''))) { nearStroke(s, true); return; } /* a lean read as a juke never eats a real throw */
    if (isThrow(s, C)) { TH.last = now; mtRead(s.eUp < C.side ? 'side' : classify(s, true), s.t, s); } else if (s.reach >= Math.min(0.08, C.reachT * 0.5)) { TH.last = now; mtRead('pump', s.t, s); } else nearStroke(s); }

  function comboStep(e) { const A = MT.ask, want = A.k.split('+'); A.got = A.got || []; A.got.push(e); const ok = e.kind === want[A.got.length - 1]; if (ok && A.got.length < want.length) { mtFlash('\u2713 ' + MNAME[e.kind], 'Now ' + MNAME[want[A.got.length]].toLowerCase(), 'go'); return; } comboScore(ok); }
  function comboScore(ok) { clearTimeout(MT.timer); const A = MT.ask, k = A.k, want = k.split('+'), got = A.got || [], body = MT.w.body; MT.ask = null; const last = got[got.length - 1], bad = got.length - (ok ? 0 : got.length && last.kind !== want[got.length - 1] ? 1 : 0);
    const ms = got.slice(0, bad).map(g => g.ms); MT.res = { k, ok, ms, tip: ok ? '' : !body ? 'I could not see enough of you. Step back so your head and hips are in the picture.' : got.length > bad ? 'After ' + (bad ? MNAME[want[0]].toLowerCase() : 'Go') + ' I read ' + MNAME[last.kind].toLowerCase() + ' instead of ' + MNAME[want[bad]].toLowerCase() + '.' : 'I never read the ' + MNAME[want[bad]].toLowerCase() + '. ' + mtTip(want[bad], null, null) };
    if (body) { (tries[k] = tries[k] || []).push({ d: Date.now(), ok: ok ? 1 : 0, ms: ok ? ms : null, gap: ok ? Math.round(got[1].t - got[0].t) : null }); tries[k] = tries[k].slice(-20); saveTries(); }
    mtFlash(ok ? '\u2713 ' + MNAME[k] : 'Missed: ' + MNAME[k], ok ? want.map((w, i) => MNAME[w] + ' ' + (ms[i] / 1000).toFixed(2) + ' s').join(', ') : MT.res.tip, ok ? 'ok' : 'bad'); mtUI(); MT.timer = setTimeout(mtNext, ok ? 2200 : 3800); }
  /* calling moves */
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function mtNext() { clearTimeout(MT.timer); const cb = MT.mode === 'combo'; if (!MT.on || !cb && MT.mode !== 'call') return; if (!MT.q.length) MT.q = shuffle((cb ? COMBO : MV).map(m => m[0]).filter(k => !MT.only || MT.only === k)); const k = MT.q.shift(); newWin(); MT.run = null; MT.ask = { k }; MT.res = null; mtFlash('Next: ' + MNAME[k], 'Get set', 'wait'); mtUI();
    MT.timer = setTimeout(() => { newWin(); MT.run = null; M.hist.length = 0; MT.ask.go = performance.now(); mtFlash(MNAME[k] + '!', 'Go', 'go'); MT.timer = setTimeout(() => cb ? comboScore(false) : mtScore(null), cb || /^run|slide/.test(k) ? 4500 : 3500); }, 1500); }
  function mtScore(e) { clearTimeout(MT.timer); const k = MT.ask.k, ok = !!e && e.kind === k, s = e && e.s || MT.w.s, body = MT.w.body; MT.ask = null;
    MT.res = { k, ok, read: e ? e.kind : null, ms: e ? e.ms : null, tip: ok ? '' : body ? mtTip(k, e, s) : 'I could not see enough of you. Step back so your head and hips are in the picture.' };
    if (body) { (tries[k] = tries[k] || []).push({ d: Date.now(), ok: ok ? 1 : 0, r: e ? e.kind : null, ms: ok ? e.ms : null, str: Object.fromEntries(Object.entries(MT.str).map(([a, v]) => [a, +v.toFixed(2)])) }); tries[k] = tries[k].slice(-20); saveTries(); MT.res.tuned = mtTune(k, s); }
    mtFlash(ok ? '\u2713 ' + MNAME[k] : e ? 'I read: ' + MNAME[e.kind] : 'I missed it', ok ? delayWords(k, e.ms) : MT.res.tip, ok ? 'ok' : 'bad'); mtUI(); MT.timer = setTimeout(mtNext, ok ? 1500 : 3800); }
  function mtTip(k, e, s) { const C = TC(), w = MT.w, st = MT.str, pc = v => Math.round(100 * (v || 0) / TUNE(gameKey(k))) + '%';
    if (THROWS.includes(k)) { if (!s) return 'I never saw the ball come up. Start with your elbow bent and your hand up by your ear.'; if (e && e.kind === 'pump' || !e) return s.ext < C.extT ? 'Extend your arm fully: your elbow got to ' + Math.round(s.ext) + '\u00b0, a throw needs ' + Math.round(C.extT) + '\u00b0.' : 'Follow through farther: your hand went ' + Math.round(s.reach * 100) + ' cm forward, a throw needs ' + Math.round(C.reachT * 100) + '.';
      if (e.kind === 'side') return 'Get your elbow up to your shoulder: that one read as a sidearm.'; if (!THROWS.includes(e.kind)) return 'Stand taller and throw with your feet set, so only your arm moves.'; const sp = s.peak.toFixed(1) + ' m/s'; const want = C.cent && C.cent[k] ? C.cent[k][0].toFixed(1) : null;
      return (k === 'bullet' || (k === 'normal' && e.kind === 'touch') ? 'Snap your arm through faster' : 'Slow your arm down') + ': that was ' + sp + (want ? ', your ' + MNAME[k].toLowerCase() + ' is about ' + want : '') + '.'; }
    if (k === 'pump') return !s ? 'Bring the ball up by your ear first, then start the throw and stop.' : THROWS.includes(e && e.kind) ? 'Stop sooner: your elbow got to ' + Math.round(s.ext) + '\u00b0. Keep it under ' + Math.round(C.extT) + '\u00b0.' : 'Start the throw harder, then stop with your elbow still bent.';
    if (k === 'jukeL' || k === 'jukeR') return e && /^juke/.test(e.kind) ? 'That was the other way: hop to your ' + (k === 'jukeL' ? 'left' : 'right') + '.' : 'Hop farther sideways, faster: your hips moved ' + pc(st.juke) + ' of what I need.';
    if (k === 'hurdle') return 'Jump straight up off both feet, knees high.';
    if (k === 'spin') return w.air < 0.035 * TUNE('spin') ? 'Get both feet off the floor when you whip around.' : 'Whip your shoulders farther: they turned ' + Math.round(w.sh) + '\u00b0, I need about ' + Math.round(Math.min(115, 90 * TUNE('spin'))) + '\u00b0.';
    if (k === 'dive') return w.ext2 < 140 + (TUNE('dive') - 1) * 40 ? 'Straighten both arms out in front at shoulder height: your elbows got to ' + Math.round(w.ext2) + '\u00b0.' : 'Drop your head down between your arms.';
    if (k === 'slide') return (st.slide || 0) < TUNE('slide') ? 'Sit lower: you got ' + pc(st.slide) + ' of the way down.' : 'Stay down longer, about a third of a second.';
    if (k === 'duck') return (st.duck || 0) < TUNE('duck') ? 'Dip deeper: you got ' + pc(st.duck) + ' of the way.' : 'Pop back up faster. Staying down reads as a slide.';
    return w.flips < 4 ? 'Swing both arms by your sides, one up while the other is down, like you are jogging.' : 'Turn your hips more to your ' + (k === 'runL' ? 'left' : 'right') + ': I read ' + Math.round(Math.abs(w.hip)) + '\u00b0, I need 15\u00b0.'; }
  /* tuning. Body moves: the threshold that gets the most of your saved tries right (yours count when asked, the other moves must not set it off). Throws: the
     cut between a throw and a pump fake, and your own speeds for bullet, normal and touch. */
  function mtTune(k, s) { const g = gameKey(k);
    if (['juke', 'spin', 'dive', 'slide', 'duck'].includes(g)) { const yes = [], no = []; Object.keys(tries).filter(a => !a.includes('+')).forEach(a => tries[a].slice(-12).forEach(x => { if (!x.str) return; const v = x.str[g] || 0; if (gameKey(a) === g) { if (v > 0.35) yes.push(v); } else if (v > 0 && !(g === 'duck' && a === 'slide')) no.push(v); }));
      if (yes.length < 3) return ''; const old = TUNE(g); let best = old, bs = -1e9; for (let c = 0.6; c <= 1.5001; c += 0.02) { const sc = yes.filter(v => v >= c).length / yes.length * 2 - no.filter(v => v >= c).length / Math.max(6, no.length) * 2 - Math.abs(c - 0.85 * Math.min(1.2, mean(yes))) * 0.15; if (sc > bs) { bs = sc; best = c; } }
      best = +best.toFixed(2); (B.cfg.tune = B.cfg.tune || {})[g] = best; save(); return Math.abs(best - old) > 0.03 ? g[0].toUpperCase() + g.slice(1) + ' tuned to you: it now needs ' + Math.round(best * 100) + '% of the starting motion.' : ''; }
    if (!s || !['normal', 'bullet', 'touch', 'pump'].includes(k) || (k === 'pump' ? s.ext > 168 : s.ext < 105)) return '';
    const P = B.cfg.thS = B.cfg.thS || {}; (P[k] = P[k] || []).push([s.ext, s.reach, s.peak, s.loft].map(v => +v.toFixed(3))); P[k] = P[k].slice(-8); const C = TC(true), a0 = JSON.stringify([C.extT, C.reachT, C.cent]); fitKinds(C); save(); return a0 === JSON.stringify([C.extT, C.reachT, C.cent]) ? '' : 'Your throw speeds were updated from that try.'; }
  function fitKinds(C) { const P = B.cfg.thS || {}, thr = [...(P.normal || []), ...(P.bullet || []), ...(P.touch || [])], pf = P.pump || [];
    const cut = (i, lo, hi) => { const a = Math.min(...thr.map(s => s[i])), z = Math.max(...pf.map(s => s[i])); return cl(a > z ? (a + z) / 2 : (mean(thr.map(s => s[i])) + mean(pf.map(s => s[i]))) / 2, lo, hi); };
    if (pf.length >= 2 && thr.length >= 3) { C.extT = cut(0, 110, 165); C.reachT = cut(1, 0.12, 0.5); }
    C.cent = C.cent || {}; ['normal', 'bullet', 'touch'].forEach(k => { const a = P[k] || []; if (a.length >= 2) C.cent[k] = [mean(a.map(s => s[2])), mean(a.map(s => s[3]))]; }); if (C.cent.normal) C.pk = C.cent.normal[0]; }

  /* ---- Throw spots (Zach, Dec 21): each part of the body controls one thing. How far = your front shoulder's tilt (or your arm's height, whichever reads
     better for you); how hard = your arm speed, measured against your own fastest throw; where = your chest and your arm's path. Where a throw goes only
     changes when you press Save. ---- */
  const SPOT = [['short', 8], ['medium', 18], ['deep', 35]].flatMap(([d, y]) => [['left', 25], ['middle', 0], ['right', -25]].map(([s, a]) => ({ n: d + ' ' + s, d: y, a })));
  const PWR = { touch: 0.42, normal: 0.65, bullet: 0.9 }; /* shares of your fastest throw */
  function fastThrow(s) { const F = MT.fast, cb = MT.fcb; F.push([s.peak, s.hipV, s.shV]); if (cb) lvTell(cb, { i: Math.min(2, F.length), n: 3, text: F.length < 3 ? (3 - F.length) + ' more, as hard as you comfortably can.' : '', got: F.length, need: 3, done: false, m: numsOf(s) }); if (F.length < 3) { mtFlash(s.peak.toFixed(1) + ' m/s', 3 - F.length + ' more, as hard as you comfortably can', 'go'); mtUI(); return; }
    const top = i => { const a = F.map(x => x[i]).sort((x, y) => y - x); return +((a[0] + a[1]) / 2).toFixed(2); }; /* the average of your best two, so one bad read never sets it */
    B.cfg.max = { arm: top(0), hip: Math.max(120, top(1)), sh: Math.max(120, top(2)), t: Date.now() }; const C = TC(true), m = B.cfg.max.arm; C.cent = C.cent || {}; Object.keys(PWR).forEach(k => { C.cent[k] = [m * PWR[k], 0]; }); C.pk = m * PWR.normal; if (B.cfg.thS) ['normal', 'bullet', 'touch'].forEach(k => { delete B.cfg.thS[k]; });
    save(); mtFlash('Your fastest: ' + m.toFixed(1) + ' m/s', 'Everything is measured against that now', 'ok'); if (cb) { lvStop(); lvTell(cb, { i: 3, n: 3, text: '', got: 3, need: 3, done: true, mph: mph(m) }); return; } MT.timer = setTimeout(() => mtStart('map'), 2600); mtUI(); }
  const cuts = C => { const c = C.cent || {}, v = k => (c[k] || [C.pk * (k === 'touch' ? 0.65 : k === 'bullet' ? 1.4 : 1)])[0]; return [(v('touch') + v('normal')) / 2, (v('normal') + v('bullet')) / 2]; };
  const heat = v => { const [a, b] = cuts(TC()), mix = (p, q, k) => p.map((x, i) => Math.round(x + (q[i] - x) * cl(k, 0, 1))), bl = [70, 150, 255], wh = [255, 255, 255], rd = [255, 60, 50], w = (b - a) * 0.35; return 'rgb(' + (v < (a + b) / 2 ? mix(bl, wh, (v - a + w) / (2 * w)) : mix(wh, rd, (v - b + w) / (2 * w))) + ')'; };
  /* how much of the throw came from the hips and shoulders: 1 = as much as in your own fastest throws, 0 = all arm */
  const bodyPart = s => { const m = B.cfg.max; return !m || s.hipV == null ? 1 : cl((s.hipV / m.hip + s.shV / m.sh) / 2 / 0.6, 0, 1); };
  const farCap = k => 32 + 28 * k; /* all arm tops out at 32 yards; short throws do not change */
  const orderWords = s => { if (s.hipV == null || s.hipV < 60 && s.shV < 60) return 'all arm: your hips and shoulders barely turned'; const e = 50, o = [['hips', s.tHip], ['shoulders', s.tSh], ['arm', 0]]; const good = s.tHip <= s.tSh + e && s.tSh <= e; return good ? 'hips, shoulders, arm: the right order' : o.sort((a, b) => a[1] - b[1]).map(x => x[0]).join(', then ') + ': start with your hips'; };
  function mapNext() { if (!MT.on || MT.mode !== 'map') return; if (!MT.q.length) MT.q = shuffle(SPOT.map((_, i) => i)); MT.ask = { i: MT.q.shift(), go: performance.now() }; const s = SPOT[MT.ask.i]; mtFlash('Throw: ' + s.n, s.d + ' yards', 'go'); mtUI(); }
  const landing = (x, C, by) => { const raw = farYds(farFr(x, C, by), x.peak); return { a: (x.aim - C.y0) * C.yk, raw, d: Math.min(raw, farCap(x.bp == null ? 1 : x.bp)) }; };
  function mapThrow(s, kind) { const q = SPOT[MT.ask.i], C = TC(), x = { i: MT.ask.i, aim: bodyAim(s), arm: s.arm, sh: s.sh, loft: s.loft, tl: s.tl, peak: s.peak, up: s.relUp, bp: bodyPart(s), ord: orderWords(s), kind }; MT.spots.push(x); MT.spots = MT.spots.slice(-45); if (MT.load && s.t - MT.load.t < 1500) B.cfg.preOff = B.cfg.preOff == null ? MT.load.dir - x.aim : B.cfg.preOff + (MT.load.dir - x.aim - B.cfg.preOff) * 0.3; /* learns how you load up, so the live spot points where your throws really go */ MT.ask = null; const p = landing(x, C, FAR()), dd = p.d - q.d, da = p.a - q.a, off = [];
    if (Math.abs(dd) > 3) off.push(Math.round(Math.abs(dd)) + ' yards ' + (dd > 0 ? 'long' : 'short')); if (Math.abs(da) > 6) off.push('a little ' + (da > 0 ? 'left' : 'right'));
    mtFlash(MNAME[kind] + ', ' + Math.round(p.d) + ' yards', (off.length ? off.join(', ') : 'right on the spot') + (p.raw - p.d > 2 ? ' (all arm: use your hips to reach ' + Math.round(p.raw) + ')' : ''), 'ok'); mtUI(); clearTimeout(MT.timer); MT.timer = setTimeout(mapNext, 2600); }
  const FAR = () => MT.far || TC().far || 'tilt';
  /* the spot that slides on the field while you hold the ball up: tilt = how far, chest = left and right (side-on, your front shoulder points at the target) */
  function mapLive(f) { MT.tr = MT.tr || []; if (MT.mode !== 'map') return; const e = document.getElementById('mtLive'); if (!e) return; const up = TH.st === 'cocked' && f.up > -0.15 && f.ext < 150; e.style.display = up && MT.ask ? '' : 'none'; const lefty = B.cfg.hand === 'L', side = Math.abs(f.sh) > 45, dir = side ? f.sh + (lefty ? -90 : 90) : f.sh; if (up && side) MT.load = { dir, t: f.t }; if (!up) return;
    const C = TC(), p = landing({ aim: dir - (Math.abs(f.sh) > 45 ? B.cfg.preOff || 0 : 0), tl: TH.tilt, loft: f.up > 0 ? Math.min(30, f.up * 40) : -10 }, C, FAR()), X = MX(p.a, p.raw), Y = MY(p.raw); e.setAttribute('transform', 'translate(' + X + ' ' + Y + ')'); const t = document.getElementById('mtLiveT'); if (t) t.textContent = Math.round(p.raw) + ' yd'; }
  /* a straight line through your own throws, once for the shoulder tilt and once for the arm's height, so the two can be compared fairly. Needs all three columns and depths */
  function mapFit() { const N = MT.spots; const has = f => new Set(N.map(f)).size === 3; if (N.length < 6 || !has(x => x.i % 3) || !has(x => Math.floor(x.i / 3))) return null;
    const line = (X, Y) => { const mx = mean(X), my = mean(Y), v = X.reduce((a, x) => a + (x - mx) ** 2, 0), c = X.reduce((a, x, i) => a + (x - mx) * (Y[i] - my), 0); const b = v > 1e-6 ? c / v : 0; return { b, x0: b ? mx - my / b : mx, at: y => b ? mx + (y - my) / b : mx }; };
    const A = line(N.map(x => x.aim), N.map(x => SPOT[x.i].a)); const F = { y0: A.x0, yk: Math.sign(A.b || 1) * cl(Math.abs(A.b), 0.5, 6), okA: Math.abs(A.b) > 0.25 }; F.ea = mean(N.map(x => Math.abs((x.aim - F.y0) * F.yk - SPOT[x.i].a)));
    const one = k => { const D = line(N.map(x => x[k]), N.map(x => SPOT[x.i].d)), ok = D.b > 0.25, lo = D.at(8), hi = D.at(35), ds = N.map(x => ok ? cl(8 + 27 * cl((x[k] - lo) / (hi - lo), -0.3, 1.6), 4, 60) : 20); const near = d => d < 13 ? 0 : d < 26.5 ? 1 : 2; return { ok, lo, hi, e: mean(ds.map((d, i) => Math.abs(d - SPOT[N[i].i].d))), hit: ds.filter((d, i) => near(d) === Math.floor(N[i].i / 3)).length, n: N.length }; };
    F.tilt = one('tl'); F.arm = one('loft'); F.best = F.tilt.ok && (!F.arm.ok || F.tilt.e <= F.arm.e) ? 'tilt' : F.arm.ok ? 'arm' : null; return F; }
  function mapSave(by) { const F = mapFit(); by = by || F && F.best; if (!F || !F.okA || !by || !F[by].ok) return; const C = TC(true); Object.assign(C, { y0: F.y0, yk: F.yk, far: by, ax0: mean(MT.spots.filter(x => x.i % 3 === 1).map(x => x.arm - x.sh)) || 0, done: true, t: Date.now() }); if (F.tilt.ok) { C.t0 = F.tilt.lo; C.t1 = F.tilt.hi; } delete C.dist; if (F.arm.ok) { C.l0 = F.arm.lo; C.l1 = F.arm.hi; } B.cfg.th = C; delete B.cfg.thD; MT.far = null; save(); toastB('Throw map saved: ' + (by === 'tilt' ? 'your shoulder tilt' : 'your arm height') + ' sets how far.'); mtUI(); }
  const MX = (a, d) => 150 - d * Math.tan(cl(a, -40, 40) * D2R) * 5.2, MY = d => 250 - d * 4.6;
  function mapSVG() { const C = TC(), col = i => ['#5fd4ff', '#ffd34d', '#ff9d5c'][Math.floor(i / 3)]; let h = '<svg viewBox="0 0 300 262" class="mt-map" role="img" aria-label="Where your throws went">'; [0, 10, 20, 30, 40, 50].forEach(d => { h += '<line x1="6" x2="294" y1="' + MY(d) + '" y2="' + MY(d) + '" stroke="rgba(255,255,255,.18)"/><text x="8" y="' + (MY(d) - 3) + '" fill="rgba(255,255,255,.6)" font-size="10">' + d + '</text>'; });
    SPOT.forEach((s, i) => { h += '<circle cx="' + MX(s.a, s.d) + '" cy="' + MY(s.d) + '" r="10" fill="' + (MT.ask && MT.ask.i === i ? 'rgba(255,211,77,.45)' : 'none') + '" stroke="' + col(i) + '" stroke-width="2"/>'; }); MT.spots.slice(-18).forEach((x, j, a0) => { const p = landing(x, C, FAR()), q = SPOT[x.i], a = MX(p.a, p.d), b = MY(p.d); if (j === a0.length - 1) h += '<line x1="' + MX(q.a, q.d) + '" y1="' + MY(q.d) + '" x2="' + a + '" y2="' + b + '" stroke="#fff" stroke-dasharray="3 3"/>'; h += '<circle cx="' + a + '" cy="' + b + '" r="4.5" fill="' + heat(x.peak) + '" stroke="' + col(x.i) + '" stroke-width="1.5"/>'; });
    return h + '<g id="mtLive" style="display:none"><ellipse rx="15" ry="7" fill="rgba(255,255,255,.35)" stroke="#fff" stroke-width="2"/><text id="mtLiveT" x="19" y="4" fill="#fff" font-size="12" font-weight="700"></text></g></svg>'; }
  /* the arm's trail over the camera view: blue = touch, white = normal, red = bullet */
  function trail(g, W, H, L) { if (!MT.on || !TH.prev || !L) return; const w = L[B.cfg.hand === 'L' ? 15 : 16], t = performance.now(), T = MT.tr = MT.tr || []; T.push({ t, x: (1 - w.x) * W, y: w.y * H, v: TH.prev.sp || 0, on: TH.st === 'stroke' || t - TH.last < 250 && TH.last > 0 }); while (T.length && t - T[0].t > 1100) T.shift();
    g.save(); g.lineCap = 'round'; for (let i = 1; i < T.length; i++) { if (!T[i].on) continue; g.globalAlpha = 1 - (t - T[i].t) / 1100; g.strokeStyle = heat(Math.max(T[i].v, T[i - 1].v)); g.lineWidth = W / 64; g.beginPath(); g.moveTo(T[i - 1].x, T[i - 1].y); g.lineTo(T[i].x, T[i].y); g.stroke(); } g.restore(); }

  /* ---- the dodge drill (Zach picked it Dec 21, before any of this goes into plays) ----
     One rusher at a time, seen from behind the QB that copies you. One arm up and wide = he is reaching for your head: get under it. Both arms low and straight
     at you = his body is coming: ducking does nothing, step out of his way. Judged on where you were in the picture at the moment he arrived, so the camera's
     work time never counts against you. He comes a little quicker each time you win, slower when you lose. */
  const DG = { on: false, ARM: 1.72, side: 0.5, near: 0.55, spd: 5.2 };
  function dgMake() { const m = makeModel('def', 56); scene.remove(m.root); m.root.rotation.order = 'YXZ'; m.body.frustumCulled = false; m.root.scale.setScalar(1.03); m.root.visible = false; FIG.sc.add(m.root); const bar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.035, 0.035), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.85 })); bar.visible = false; FIG.sc.add(bar); Object.assign(DG, { m, bar }); }
  const headTop = () => { const v = new THREE.Vector3(0, 0.3, 0); FIG.m.root.updateMatrixWorld(true); return v.applyMatrix4(FIG.m.head.matrixWorld).y; }; /* the top of the QB's helmet, as low as you are */
  function dgStart() { if (!FIG.on) figMake(); if (!DG.m) dgMake(); const vw = bodyEl.querySelector('.bc-view'); let h = document.getElementById('dgView'); if (!h) { h = document.createElement('div'); h.id = 'dgView'; h.style.cssText = 'position:absolute;left:0;top:0'; vw.appendChild(h); } h.hidden = false; h.style.display = ''; h.appendChild(FIG.cv); const w = bodyCv.clientWidth, H = bodyCv.clientHeight; FIG.cv.style.height = H + 'px'; FIG.cv.style.width = w + 'px'; FIG.R.setSize(w, H, false); FIG.cam.aspect = w / H; FIG.cam.fov = 40; FIG.cam.position.set(0.9, 2.15, -4.2); FIG.cam.lookAt(0, 1.05, 1.2); FIG.cam.updateProjectionMatrix(); FIG.big = true;
    DG.on = true; DG.r = null; DG.hist = []; DG.last = ''; DG.next = performance.now() + 2500; mtFlash('Get set', 'One arm up: duck under it. Arms low: step out of his way.', 'wait'); requestAnimationFrame(dgLoop); }
  function dgStop() { if (!DG.on) return; DG.on = false; FIG.big = false; const h = document.getElementById('dgView'); if (h) h.style.display = 'none'; if (DG.m) DG.m.root.visible = DG.bar.visible = false; FIG.cv.style.cssText = 'width:100%;height:260px;display:block;border-radius:8px'; FIG.cam.fov = 32; FIG.cam.position.set(1.1, 1.75, -4.3); FIG.cam.lookAt(0, 0.98, 0); }
  const dgSpd = () => cl(B.cfg.dodge || DG.spd, 3.8, 8);
  function dgSend() { const hi = DG.force ? DG.force === 'high' : Math.random() < 0.6, sd = Math.random() < 0.5 ? 1 : -1, v = dgSpd(), t = performance.now(); DG.r = { hi, sd, v, t0: t, hit: t + (7 - DG.near) / v * 1000, x0: FIG.m.root.position.x, tx: FIG.m.root.position.x, done: false }; DG.hist = []; mtFlash(hi ? 'Duck!' : 'Step away!', hi ? 'One arm up' : 'He is coming low', 'go'); }
  /* called for every picture: how low your head is and where you stand, stamped with the picture's own time */
  function dgPose(t) { if (!DG.on) return; DG.top = headTop(); DG.hist.push({ t, y: DG.top, x: FIG.m.root.position.x }); if (DG.hist.length > 120) DG.hist.shift(); }
  function dgJudge() { const r = DG.r, near = DG.hist.filter(h => h.t >= r.hit - 70 && h.t <= r.hit + 40), at = near.length ? near : DG.hist.slice(-1); r.done = true; if (!at.length) { mtFlash('I lost you', 'Step back until your whole body is in the picture.', 'bad'); r.void = true; return; }
    const y = mean(at.map(h => h.y)), x = mean(at.map(h => h.x)); let ok, tip; if (r.hi) { ok = y < DG.ARM; const lowT = DG.hist.find(h => h.t > r.t0 && h.y < DG.ARM), lo = Math.min(...DG.hist.map(h => h.y)), cm = v => Math.max(1, Math.round(v * 93)); r.early = lowT ? Math.round(r.hit - lowT.t) : null;
      tip = ok ? 'Under his arm by ' + cm(DG.ARM - y) + ' cm, ' + (r.early / 1000).toFixed(2) + ' s early' : lowT && lowT.t > r.hit - 40 ? 'Low enough, but ' + ((lowT.t - r.hit + 40) / 1000).toFixed(2) + ' s late. Go when his arm comes up.' : lowT ? 'You came up too soon. Stay down until he is past.' : DG.top < at[0].y - 0.04 ? 'You were still going down when he got there. Go when his arm comes up.' : 'Get ' + cm(lo - DG.ARM) + ' cm lower: bend your knees, not just your neck.'; }
    else { const off = Math.abs(x - r.tx); ok = off > DG.side; tip = ok ? 'He went right past you' : Math.abs(r.tx - r.x0) > DG.side * 0.7 ? 'You stepped too soon, so he turned with you. Wait until he is about 3 yards away.' : at[0].y < DG.ARM + 0.05 ? 'His body was coming, so ducking does not help. Step to the side.' : 'You moved ' + Math.round(off * 100) + ' cm. You need about ' + Math.round(DG.side * 100) + '.'; }
    r.ok = ok; const k = r.hi ? 'dodgeHi' : 'dodgeLo'; (tries[k] = tries[k] || []).push({ d: Date.now(), ok: ok ? 1 : 0, ms: ok && r.hi ? r.early : null }); tries[k] = tries[k].slice(-20); saveTries(); B.cfg.dodge = +cl(dgSpd() + (ok ? 0.2 : -0.3), 3.8, 8).toFixed(1); save(); mtFlash(ok ? '\u2713 He missed' : 'Sacked', tip, ok ? 'ok' : 'bad'); DG.last = tip; mtUI(); }
  function dgLoop() { if (!DG.on || !FIG.on) return; requestAnimationFrame(dgLoop); const t = performance.now(), r = DG.r, m = DG.m; if (!r) { if (t > DG.next && !MT.hold) dgSend(); }
    else { const px = FIG.m.root.position.x; if (!r.done && r.hit - t > 380) r.tx = px; /* he commits a third of a second before he gets there */ let z = DG.near + (r.hit - t) / 1000 * r.v; if (r.done && !r.ok) z = Math.max(z, DG.near); const k = cl((7 - z) / 2.2, 0, 1), up = cl((r.hit - t) / 1000 < 0.95 ? 1 - ((r.hit - t) / 1000 - 0.55) / 0.4 : 0, 0, 1); m.root.visible = z > -3.4; m.root.position.set(r.tx + (r.hi ? r.sd * 0.72 : 0), 0, z); m.root.rotation.y = Math.PI; const ph = (7 - z) * 2.6, st = r.done && !r.ok ? 0.2 : 1, lean = 0.32;
      m.upper.rotation.x = lean; m.legL.rotation.x = Math.sin(ph) * 0.8 * st; m.legR.rotation.x = -Math.sin(ph) * 0.8 * st; m.kneeL.rotation.x = 0.35 + 0.7 * Math.max(0, -Math.cos(ph)) * st; m.kneeR.rotation.x = 0.35 + 0.7 * Math.max(0, Math.cos(ph)) * st; m.root.position.y = 0.02 - 0.05;
      /* the model faces you, so its x < 0 arm is on your left as you look at him. The arm nearest you goes up and across */
      const A = [[m.armL, m.elbowL, -1], [m.armR, m.elbowR, 1]]; A.forEach(([a, e, sx]) => { if (r.hi) { const reach = sx === r.sd ? up : 0; a.rotation.set(-0.5 * Math.sin(ph) * sx * (1 - reach) - reach * (2.0 + lean), 0, sx * (0.12 + reach * 0.75)); e.rotation.x = -(1 - reach) * 1.2 - reach * 0.1; } else { a.rotation.set(-up * 1.0 - (1 - up) * 0.5 * Math.sin(ph) * sx, 0, sx * (0.12 + up * 0.45)); e.rotation.x = -1.1 + up * 0.4; } });
      DG.bar.visible = r.hi && up > 0.2 && !r.done; DG.bar.position.set(r.tx, DG.ARM, 0); DG.bar.material.color.setHex(DG.top != null && DG.top < DG.ARM ? 0x8fe3a8 : 0xffd34d);
      if (!r.done && t > r.hit + 110) dgJudge(); if (r.done && t > r.hit + (r.ok ? 1700 : 2600)) { DG.r = null; m.root.visible = false; DG.next = t + 700 + Math.random() * 1300; } }
    const c = document.getElementById('dgCam'); if (c && bodyCv) c.height = Math.round(c.width * bodyCv.height / bodyCv.width), c.getContext('2d').drawImage(bodyCv, 0, 0, c.width, c.height); FIG.R.render(FIG.sc, FIG.cam); }
  B.DG = DG; B.dgSend = dgSend;

  /* the screens */
  function mtFlash(a, b, c) { if (B.flashCb) lvTell(B.flashCb, { a, b: b || '', c }); const e = document.getElementById('mtFlash'); if (!e) return; e.className = 'mt-' + c; e.innerHTML = '<b>' + esc(a) + '</b><span>' + esc(b || '') + '</span>'; }
  function mtStart(mode) { lvStop(); clearTimeout(MT.timer); dgStop(); MT.on = true; MT.mode = mode; MT.ask = MT.res = null; MT.q = []; MT.run = null; newWin(); if (mode === 'spam') mtFlash('Go ahead', 'Do any move and I will name it', 'wait'); if (mode === 'call' || mode === 'combo') { if (mode === 'combo') MT.only = null; mtNext(); } if (mode === 'fast') { MT.fast = []; mtFlash('Throw 3 hard ones', 'As hard as you comfortably can in your room', 'go'); } if (mode === 'map') mapNext(); mtUI(); if (mode === 'dodge') dgStart(); }
  function mtStop() { clearTimeout(MT.timer); dgStop(); MT.on = false; MT.mode = ''; MT.ask = null; const e = document.getElementById('mtFlash'); if (e) { e.className = ''; e.innerHTML = ''; } }
  const rate = k => { const a = (tries[k] || []).slice(-10), ok = a.filter(x => x.ok); const ms = ok.map(x => Array.isArray(x.ms) ? Math.max(...x.ms) : x.ms).sort((x, y) => x - y); return { n: a.length, ok: ok.length, pc: a.length ? ok.length / a.length : null, ms: ms.length ? ms[ms.length >> 1] : null }; };
  function mtUI() { const el = document.getElementById('bcSide'); if (!el || !MT.on) return; const btn = (id, t, on) => '<button type="button" class="bs-more' + (on ? ' on' : '') + '" id="' + id + '">' + t + '</button>'; let h = '';
    if (MT.mode === 'fast') h = '<p class="mt-p"><b>Your fastest throw.</b> Three hard throws at the middle of the screen, from a full turn: hips, shoulders, then your arm. How hard you throw in the game is a share of this, so you never have to go all out.</p><ol class="mt-log">' + (MT.fast || []).map((x, i) => '<li><b>Throw ' + (i + 1) + '</b> <span>' + x[0].toFixed(1) + ' m/s</span></li>').join('') + '</ol>' + (B.cfg.max ? '<div class="row">' + btn('mtSkip', 'Keep ' + B.cfg.max.arm.toFixed(1) + ' m/s') + '</div>' : '');
    else if (MT.mode === 'map') { const F = mapFit(), x = MT.spots[MT.spots.length - 1], m = B.cfg.max, far = FAR(), w = { tilt: 'Shoulder tilt', arm: 'Arm height' }; h = mapSVG() + '<p class="mt-p">' + (far === 'tilt' ? '<b>How far:</b> tilt your front shoulder up for deep, level for short.' : '<b>How far:</b> point your arm higher for deep.') + ' <b>How hard:</b> your arm speed. <b>Where:</b> your chest and arm.</p>' +
        (x ? '<p class="mt-p"><b>Last throw:</b> front shoulder ' + Math.round(Math.abs(x.tl)) + '\u00b0 ' + (x.tl >= 0 ? 'up' : 'down') + ', arm ' + Math.round(Math.abs(x.loft)) + '\u00b0 ' + (x.loft >= 0 ? 'up' : 'down') + ', hand ' + Math.abs(Math.round(x.up * 100)) + ' cm ' + (x.up >= 0 ? 'above' : 'below') + ' your shoulder, ' + (m ? Math.round(100 * x.peak / m.arm) + '% of your fastest' : x.peak.toFixed(1) + ' m/s') + '. ' + x.ord[0].toUpperCase() + x.ord.slice(1) + '.</p>' : '') +
        '<p class="mt-p">' + MT.spots.length + ' on this map. ' + armWords() + ' ' + (!F ? 'Throw to every column and every depth (at least 6) to build your map.' : !F.okA ? 'Left and right look the same so far. Turn your chest to the spot.' : 'Left and right: off by about ' + F.ea.toFixed(0) + '\u00b0.') + '</p>' +
        (F ? '<table class="mt-t"><thead><tr><th>Distance from</th><th>Right depth</th><th>Off by</th></tr></thead><tbody>' + ['tilt', 'arm'].map(k => '<tr' + (F.best === k ? ' class="cur"' : '') + '><td>' + w[k] + '</td><td>' + (F[k].ok ? F[k].hit + ' of ' + F[k].n : 'no pattern yet') + '</td><td>' + (F[k].ok ? F[k].e.toFixed(1) + ' yd' : '-') + '</td></tr>').join('') + '</tbody></table>' : '') +
        '<div class="row" style="margin-top:8px">' + (F && F.okA && F.best ? btn('mtSave', 'Save with ' + w[F.best].toLowerCase(), true) + (F[F.best === 'tilt' ? 'arm' : 'tilt'].ok ? btn('mtSave2', 'Save with ' + w[F.best === 'tilt' ? 'arm' : 'tilt'].toLowerCase()) : '') : '') + btn('mtFar', 'Show ' + w[far === 'tilt' ? 'arm' : 'tilt'].toLowerCase()) + btn('mtFast', 'Fastest throw') + btn('mtClear', 'Clear') + '</div>'; const X = afFix(), aw = afWords(); if (aw) h += '<p class="mt-p"><b>In games:</b> ' + aw + '</p>'; if (X && !X.mixed) h += '<p class="mt-p">' + esc(fixWords(X)) + '</p><div class="row">' + btn('afS2', 'Save corrected map', true) + btn('afK2', 'Keep mine') + '</div>'; if (B.cfg.thPrev) h += '<div class="row" style="margin-top:6px">' + btn('afU', 'Undo last correction') + '</div>'; }
    else { h = '<div class="row" style="margin:0 0 8px">' + btn('mtSpam', 'Spam moves', MT.mode === 'spam') + btn('mtCall', 'Call moves', MT.mode === 'call') + btn('mtCombo', 'Back to back', MT.mode === 'combo') + btn('mtDodge', 'Dodge drill', MT.mode === 'dodge') + (MT.only ? btn('mtAll', 'All moves') : '') + '</div>';
      if (MT.mode === 'dodge') { const a = rate('dodgeHi'), b = rate('dodgeLo'), row = (n, r) => '<tr><td>' + n + '</td><td class="' + (r.n < 3 ? '' : r.pc >= 0.8 ? 'good' : r.pc < 0.6 ? 'bad' : 'mid') + '">' + (r.n ? r.ok + ' of ' + r.n : '-') + '</td></tr>'; h += '<canvas id="dgCam" width="320" height="240" style="width:100%;border-radius:8px;display:block;background:#05080e"></canvas><table class="mt-t" style="margin-top:8px"><thead><tr><th>What he does</th><th>You beat it</th></tr></thead><tbody>' + row('Arm up: duck under it', a) + row('Body: step away', b) + '</tbody></table><p class="mt-p"><b>His speed:</b> ' + (dgSpd() * 2.237 * 0.93).toFixed(0) + ' mph. He gets quicker as you win.</p><p class="mt-p">Get under the yellow line before he reaches you: it turns green when you are low enough. At 8 of 10 ducks, this is ready to go into plays.</p>'; }
      else if (MT.mode === 'spam') h += '<div id="mtFig"></div><ol class="mt-log">' + (MT.log.length ? MT.log.map(e => '<li><b>' + esc(MNAME[e.kind]) + '</b> <span>' + (e.ms / 1000).toFixed(2) + ' s' + (e.s ? ', ' + e.s.peak.toFixed(1) + ' m/s' : '') + '</span></li>').join('') : '<li><span>Your moves show up here.</span></li>') + '</ol>';
      else { if (MT.res && MT.res.tuned) h += '<p class="mt-p" style="color:#8fe3a8">' + esc(MT.res.tuned) + '</p>';
        h += '<table class="mt-t"><thead><tr><th>Move</th><th>Read right</th><th>Delay</th><th>In game</th></tr></thead><tbody>' + (MT.mode === 'combo' ? COMBO : MV).map(([k, n]) => { const r = rate(k), g = gameKey(k); return '<tr' + (MT.ask && MT.ask.k === k ? ' class="cur"' : '') + '><td><button type="button" data-only="' + k + '" title="Only call this one">' + n + '</button></td><td class="' + (r.n < 3 ? '' : r.pc >= 0.8 ? 'good' : r.pc < 0.6 ? 'bad' : 'mid') + '">' + (r.n ? r.ok + ' of ' + r.n : '-') + '</td><td>' + (r.ms == null ? '-' : (r.ms / 1000).toFixed(2) + ' s') + '</td><td>' + (MT.mode === 'combo' ? k === 'duck+hurdle' ? '<span title="The game has no hurdle yet">no hurdle</span>' : 'both' : /^run/.test(k) ? '<span title="Running is on the keys in the game for now">keys</span>' : k === 'normal' ? 'on' : '<input type="checkbox" data-off="' + g + '" aria-label="' + n + ' in the game"' + (isOff(g) ? '' : ' checked') + '>') + '</td></tr>'; }).join('') + '</tbody></table><p class="mt-p">' + (MT.mode === 'combo' ? 'Do the second move right off the first. Delay is the slower of the two. The game has no hurdle yet, so that one is only timed here.' : 'Counts your last 10 tries. Under 6 of 10, switch it off in the game and use the key. Delay does not count your camera\u2019s own lag.') + '</p>'; } }
    if ((MT.mode === 'spam' || MT.mode === 'call') && !B.cfg.max && !(B.cfg.th && B.cfg.th.done)) h += '<p class="mt-p">Bullet, normal and touch are guesses until you <button type="button" class="bs-more" id="mtFast">measure your fastest throw</button></p>';
    if (MT.mode !== 'map' && MT.mode !== 'fast' && MT.mode !== 'dodge' || (B.cfg.th && B.cfg.th.done && !B.cfg.throws)) { const need = []; if (!B.cfg.moves && MT.mode !== 'map') need.push('Body moves'); if (!B.cfg.throws) need.push('Arm throws'); if (need.length) h += '<p class="mt-p">' + need.join(' and ') + ' are off in the game right now. Turn them on in Settings, Body, More.</p>'; }
    el.innerHTML = h; const on = (id, f) => { const b = document.getElementById(id); if (b) b.onclick = f; }; on('mtSpam', () => mtStart('spam')); on('mtCall', () => mtStart('call')); on('mtAll', () => { MT.only = null; mtStart('call'); }); on('mtCombo', () => mtStart('combo')); on('mtDodge', () => mtStart('dodge')); on('mtSave', () => mapSave()); on('mtSave2', () => mapSave(mapFit().best === 'tilt' ? 'arm' : 'tilt')); on('mtFar', () => { MT.far = FAR() === 'tilt' ? 'arm' : 'tilt'; mtUI(); }); on('mtFast', () => bodyTab('fast')); on('afS2', afSave); on('afK2', afKeep); on('afU', afUndo); on('mtSkip', () => mtStart('map')); figHost(); on('mtClear', () => { MT.spots = []; mtStart('map'); });
    el.querySelectorAll('[data-only]').forEach(b => { b.onclick = () => { MT.only = b.dataset.only; mtStart('call'); }; }); el.querySelectorAll('[data-off]').forEach(b => { b.onchange = () => { (B.cfg.off = B.cfg.off || {})[b.dataset.off] = !b.checked; save(); mtUI(); }; }); }
  B.MT = MT; B.mtStart = mtStart; B.mtStop = mtStop; B.mtTries = () => tries; B.mapSave = mapSave; B.mapFit = mapFit; B.rate = rate;

  /* ---------------- throw coaching and free practice for the setup window (Zach, Dec 22: "throw a sidearm throw, and like do all these", then "just
     spamming different types of moves ... oh, he did this, oh, he did this") ----------------
     setup.js draws the screens; everything it knows comes from here. BODY.coach asks for one throw or move and says what was read, why, and the one thing to
     change. BODY.feed names every throw and move live, the almost ones too, and whether the game would take it as he has it set up right now. Same reader as
     the game and the move test. One of coach, feed, practice, fastest at a time, and none of them ever plays anything in the game. */
  const KINDS = [['normal', 'Normal throw', 'Ball up by your ear, then throw at your usual speed until your arm is straight.', 1], ['bullet', 'Bullet', 'Same motion, as hard as you comfortably can.', 1], ['touch', 'Touch pass', 'Slow, soft arm. Let it float.', 1],
    ['side', 'Sidearm', 'Drop your elbow well under your shoulder and whip the ball around low.', 1], ['jump', 'Jump throw', 'Jump first, then throw while both feet are off the floor.', 1], ['pump', 'Pump fake', 'Start the throw hard, then stop with your elbow still bent.', 1],
    ['jukeL', 'Juke left', 'One quick hop to your left.'], ['jukeR', 'Juke right', 'One quick hop to your right.'], ['spin', 'Spin', 'Jump and whip your shoulders around in the air.'], ['dive', 'Dive', 'Both arms straight out in front, head down between them.'],
    ['slide', 'Slide', 'Sit all the way down and stay there for a moment.'], ['duck', 'Duck', 'A quick dip, then pop right back up.'], ['hurdle', 'Hurdle', 'Jump straight up off both feet.'], ['runL', 'Run left', 'Pump both arms like you are running, hips turned left. Jogging in place works too.'], ['runR', 'Run right', 'Pump both arms like you are running, hips turned right. Jogging in place works too.']]
    .map(([k, name, how, t]) => ({ k, name, how, throw: !!t })), KN = Object.assign({}, MNAME, { jump: 'Jump throw', throw: 'Throw' }), AN = { normal: 'a normal throw', bullet: 'a bullet', touch: 'a touch pass', side: 'a sidearm', jump: 'a jump throw', pump: 'a pump fake', jukeL: 'a juke left', jukeR: 'a juke right', spin: 'a spin', dive: 'a dive', slide: 'a slide', duck: 'a duck', hurdle: 'a hurdle', run: 'running straight', runL: 'running left', runR: 'running right' };
  const armKind = k => k === 'pump' || k === 'jump' || THROWS.includes(k), mph = v => Math.round(v * 2.237), cm = v => Math.round(Math.abs(v) * 100), LV = { cb: null, ask: null, id: 0, tm: 0, last: null, pk: null, q: null, dir: 0 };
  /* yards the game would give this throw, before the miss. null until the practice throws are done */
  const ydOf = (s, type) => { const C = B.cfg.th; if (!s || !C || !C.done || !type) return null; if (C.dist) s.rope = type === 'bullet' && ropeOf(s, C.dist); return Math.round(Math.min(farYds(farFr(s, C), s.peak), s.air ? 15 : type === 'side' ? 30 : type === 'touch' ? 42 : 99)); };
  const numsOf = s => s ? { ext: Math.round(s.ext), reach: cm(s.reach), mph: mph(s.peak), elbow: Math.round(s.eUp * 100), air: !!s.air } : null; /* elbow bend in degrees, hand forward in cm, hand speed, elbow above (+) or below (-) the shoulder in cm */
  function lvStop() { clearTimeout(LV.tm); LV.cb = LV.ask = LV.pk = LV.q = null; MT.fcb = null; if (TH.cal && TH.cal.cb) TH.cal = null; if (MT.mode === 'coach' || MT.mode === 'feed' || MT.mode === 'fast') { MT.on = false; MT.mode = ''; } }
  function lvStart(mode, cb) { lvStop(); mtStop(); TH.cal = null; TH.st = 'idle'; TH.fr = []; TH.last = M.last = 0; M.lastK = null; M.hist.length = 0; newWin(); MT.run = null; MT.on = true; MT.mode = mode; LV.cb = cb; LV.last = null; LV.t0 = performance.now(); }
  const lvTell = (cb, o) => { try { cb(o); } catch (e) { console.error(e); } };

  /* would the game take it, the way he has it set up now? note = true, but worth knowing */
  function gameTakes(k, type) { const C = B.cfg, no = why => ({ counts: false, why, note: '' }), yes = note => ({ counts: true, why: '', note: note || '' });
    if (/^run/.test(k)) return no('Running is still on the keys in the game.'); if (k === 'hurdle') return no('The game does not hurdle from your body yet. Press V.'); if (B.couch) return no('Couch mode is on, so the game only listens to keys and mouse.');
    if (armKind(k)) { if (!(C.th && C.th.done)) return no('Do the practice throws first, so the game knows your arm.'); if (!C.throws) return no('Arm throws are switched off.'); if (k === 'pump') return isOff('pump') ? no('Pump fakes are switched off.') : yes(); const t = type || k; if (isOff(t)) return yes(KN[t] + ' is switched off, so the game throws it as a normal pass.'); return yes(k === 'jump' ? 'Jump throws go 15 yards at most.' : ''); }
    if (!C.moves) return no('Body moves are switched off.'); if (C.seated) return no('Body moves are off while you play sitting down.'); if (isOff(gameKey(k))) return no(KN[k] + ' is switched off.'); return yes('Works once you are running with the ball.'); }

  /* what he did (why) and the one thing to change (fix) */
  function coachThrow(k, r, s) { const C = TC(), w = MT.w, sd = C.side != null ? C.side : -0.1, [lo, hi] = cuts(C), sp = s && mph(s.peak), el = s && Math.round(s.ext) + '\u00b0';
    const why = r ? 'I read ' + AN[r] + '.' : '';
    if (!s) return w.n && w.lost > w.n * 0.35 ? ['I lost sight of your throwing hand.', 'Step back or move to the middle so your hand stays in the picture the whole way.'] : !w.cock ? ['I never saw the ball come up.', 'Start with your elbow bent and your hand up by your ear.'] : ['I saw you load up, but no throw after it.', 'Drive your hand straight at the screen, faster: it only got to ' + mph(w.vf) + ' mph.'];
    if (k === 'pump') return r === 'pump' ? ['', ''] : r ? ['Your arm went all the way out, so that was a real throw.', 'Stop sooner: your elbow got to ' + el + '. Keep it under ' + Math.round(C.extT) + '\u00b0.'] : ['That was too small to be a fake.', 'Start it harder: your hand moved ' + cm(s.reach) + ' cm forward, I need ' + Math.ceil(Math.min(0.08, C.reachT * 0.5) * 100) + '.'];
    if (r === 'pump' || !r) return s.ext < C.extT ? [r ? 'You stopped short, so I read a pump fake.' : 'Your arm barely came forward.', 'Straighten your arm all the way: your elbow got to ' + el + ', a throw needs ' + Math.round(C.extT) + '\u00b0.'] : [r ? 'Your hand stopped early, so I read a pump fake.' : 'Your hand barely came forward.', 'Follow through: your hand went ' + cm(s.reach) + ' cm forward, a throw needs ' + Math.round(C.reachT * 100) + '.'];
    if (k === 'jump') return ['I read ' + AN[r] + ' with your feet on the floor.', w.air > 0.035 * TUNE('spin') ? 'You did jump, but the ball left before or after it. Let go while you are in the air.' : 'Jump higher and throw on the way up: both feet have to leave the floor.'];
    if (r === 'jump') return ['Your feet were off the floor, so I read a jump throw.', 'Keep a foot on the floor when you let go.'];
    if (k === 'side') return [why, 'Drop your elbow: it was ' + (Math.abs(s.eUp) < 0.02 ? 'level with' : cm(s.eUp) + ' cm ' + (s.eUp > 0 ? 'above' : 'under')) + ' your shoulder. A sidearm needs ' + cm(sd) + ' cm under.'];
    if (r === 'side') return ['Your elbow was ' + cm(s.eUp) + ' cm under your shoulder, so I read a sidearm.', 'Lift your elbow up to your shoulder.'];
    const up = k === 'bullet' || k === 'normal' && r === 'touch', need = up ? Math.max(sp, mph(k === 'bullet' ? hi : lo)) : Math.min(sp, mph(k === 'touch' ? lo : hi));
    return [why, (up ? 'Snap your arm through faster' : 'Slow your arm down') + ': your hand went ' + sp + ' mph, ' + AN[k] + ' is ' + (up ? 'over ' : 'under ') + need + ' for you.']; }
  /* ask for one throw or move: cb gets one answer. The try starts now */
  function coach(k, cb) { if (!AN[k] || k === 'run') throw new Error('coach: no such kind: ' + k); lvStart('coach', cb); const A = LV.ask = { k, cb, t: performance.now(), other: null }; LV.tm = setTimeout(() => { if (LV.ask === A) coachEnd(null); }, /^run/.test(k) ? 4800 : 4000); return () => { if (LV.ask === A) lvStop(); }; }
  function coachRead(e) { const A = LV.ask; if (!A || e.t0 < A.t - 150) return; const arm = armKind(A.k); if (armKind(e.kind) !== arm || /^run/.test(e.kind) && !/^run/.test(A.k)) { A.other = e; return; } coachEnd(e); } /* a step into the throw is not an answer, and neither is an arm swing in a juke */
  function coachEnd(e) { const A = LV.ask, k = A.k, arm = armKind(k), s = e && e.s || (arm ? MT.w.s : null), read = e ? e.kind : null, ok = read === k, body = MT.w.body, P = partsAll(); let why = '', fix = '', learned = '';
    if (!ok) { if (!body && !e) { why = 'I could not see enough of you.'; fix = /^run/.test(k) ? 'Step back so I can see your hips.' : arm && k !== 'jump' && P.all ? 'Keep your head and shoulders in the picture.' : P.all || !P.tip ? 'Step back so I can see you from your head to your hips.' : /[.!]$/.test(P.tip) ? P.tip : P.tip + '.'; } else if (k === 'jump' && NB.hips === false && read) { why = 'I read ' + AN[read] + '. I can\u2019t see a jump from this close.'; fix = 'Step back so I can see your hips.'; } else if (arm) [why, fix] = coachThrow(k, read, s); else { why = read ? 'I read ' + AN[read] + '.' : A.other ? 'I read ' + AN[A.other.kind] + ', but not ' + AN[k] + '.' : 'I did not read ' + AN[k] + '.'; fix = mtTip(k, e, null); } }
    if (body || e) { (tries[k] = tries[k] || []).push({ d: Date.now(), ok: ok ? 1 : 0, r: read, ms: ok ? e.ms : null, str: Object.fromEntries(Object.entries(MT.str).map(([a, v]) => [a, +v.toFixed(2)])) }); tries[k] = tries[k].slice(-20); saveTries(); learned = arm ? learnThrow(k, read, s) : mtTune(k, s); }
    if (ok && s && !s.air && THROWS.includes(k) && B.howFar(s)) { const h = B.howFar(s); repAdd(k, h.aim, h.yd); }
    const out = Object.assign({ ask: k, ok, read, name: read ? KN[read] : null, type: e && e.type || null, ms: e ? e.ms : null, why, fix, learned: learned || '', body: !!body, m: numsOf(s), ang: s && B.howFar(s) ? +B.howFar(s).aim.toFixed(1) : null, yd: read && read !== 'pump' ? ydOf(s, e.type) : null, guess: arm && !B.cfg.max && !(B.cfg.th && B.cfg.th.done), rate: rate(k) }, read ? { counts: gameTakes(read, e.type).counts, gameWhy: gameTakes(read, e.type).why } : { counts: false, gameWhy: '' }); lvStop(); lvTell(A.cb, out); }
  /* the reader learns too, only WHICH throw it was. A try that would push touch, normal and bullet into each other is dropped. Sidearm: halfway between his own low and high elbows */
  function learnThrow(k, read, s) { if (!s || k === 'jump') return ''; const real = read && read !== 'pump', P = B.cfg.thS = B.cfg.thS || {};
    if (real && !s.air && k !== 'pump') { const n = k === 'side' ? 'eS' : 'eO'; (P[n] = P[n] || []).push(+s.eUp.toFixed(3)); P[n] = P[n].slice(-8); const C = TC(true), was = C.side; fitSide(C); save(); if (k === 'side') return Math.abs(was - C.side) > 0.015 ? 'I moved the sidearm line to fit you: elbow ' + cm(C.side) + ' cm under your shoulder.' : ''; }
    if (k === 'side' || s.air || k !== 'pump' && !real || read === 'side') return ''; { const [a, b] = cuts(TC()); if (k === 'bullet' && s.peak < b * 0.88 || k === 'touch' && s.peak > a * 1.12 || k === 'normal' && (s.peak < a * 0.88 || s.peak > b * 1.12)) return ''; } /* a sloppy try is yours to fix, not mine to learn */ const C = TC(true), keep = JSON.stringify([C.extT, C.reachT, C.cent, C.pk, P[k] || null]), out = mtTune(k, s), c = C.cent || {}, v = a => c[a] ? c[a][0] : null;
    if (v('touch') != null && v('normal') != null && v('normal') < v('touch') * 1.15 || v('bullet') != null && v('normal') != null && v('bullet') < v('normal') * 1.15) { const o = JSON.parse(keep); C.extT = o[0]; C.reachT = o[1]; C.cent = o[2]; C.pk = o[3]; if (o[4]) P[k] = o[4]; else delete P[k]; save(); return ''; } return out; }
  function fitSide(C) { const P = B.cfg.thS || {}, a = P.eS || [], b = P.eO || []; if (a.length < 3 || b.length < 3) return; const x = mean(a), y = mean(b); if (y - x < 0.08) return; C.side = +cl((x + y) / 2, -0.3, -0.04).toFixed(3); }

  /* live: every read goes out at once; an almost-move waits a third of a second, in case it turns into a real one */
  function feed(cb) { lvStart('feed', cb); LV.pk = { }; return () => { if (LV.cb === cb && MT.mode === 'feed') lvStop(); }; }
  function feedOut(o) { const cb = LV.cb; if (!cb || MT.mode !== 'feed') return; lvTell(cb, Object.assign({ id: ++LV.id, near: false, note: '', type: null, ms: null, m: null, at: Date.now() }, o)); }
  function feedRead(e) { const arm = armKind(e.kind), g = gameTakes(e.kind, e.type), pump = e.kind === 'pump'; if (arm && LV.armT && e.t - LV.armT < 700 && g.counts) { g.counts = false; g.why = 'Too soon: leave about 0.7 seconds after a throw or a fake.'; } if (arm) LV.armT = e.t; LV.last = e; LV.q = null; knowTry(e.kind, 1.01);
    feedOut({ kind: e.kind, name: KN[e.kind], type: e.type, ms: e.ms, counts: g.counts, why: g.why, yd: arm && !pump ? ydOf(e.s, e.type) : null, note: pump && !g.why ? 'Your elbow got to ' + Math.round(e.s.ext) + '\u00b0. A real throw needs ' + Math.round(TC().extT) + '\u00b0.' : g.note, ang: arm && B.howFar(e.s) ? +B.howFar(e.s).aim.toFixed(1) : null, m: numsOf(e.s) }); }
  const near = (kind, t0, t, why, name, f) => { if (LV.q && LV.q.rank > 0 && !name) return; if (LV.last && LV.last.t > t0 - 500) return; if (LV.nT && t - LV.nT < 900) return; LV.q = { f, kind, t0, due: t + 330, why, name: name || 'Almost ' + AN[kind].replace('throw', 'throw'), rank: name ? 1 : 0 }; };
  /* watches for motions that got close and stopped. One look per picture, only while the live list is on */
  /* ---------------- what it learns about him (Zach, Dec 22: "always learning", one yes or no, "I shouldn't have to tell you myself every single time") ----------------
     While he practices it keeps how far each move got. When he keeps doing a move the same way, just short of what the game needs, it asks once. Yes = that is his
     version of the move and it counts from then on. No = never asked again. It only learns which move he made and how hard he can throw, never where a ball goes.
     Everything stays in this browser (cfg.know), can be taken back one by one, and travels in the My stats file. */
  const KW = () => B.cfg.know = Object.assign({ tries: {}, hard: [], yes: [], no: {}, rep: {} }, B.cfg.know || {});
  const KQ = { n: 0, t: -1e9, cur: null }, TK = { jukeL: 'juke', jukeR: 'juke' }, WHAT = { spin: ['You usually turn about ', '\u00b0 on a spin', v => Math.round(v * 90)], juke: ['Your jukes are usually about ', '% of the full hop', v => Math.round(v * 100)], duck: ['You usually dip about ', '% of the full duck', v => Math.round(v * 100)], dive: ['On a dive your arms usually get to ', '\u00b0', v => Math.round(140 + (v - 1) * 40)] };
  /* f = how far it got, 1 = just enough at the starting size */
  function knowTry(kind, f) { const k = TK[kind] || kind; if (!WHAT[k] || !(f > 0)) return; const T = KW().tries, a = T[k] = T[k] || []; a.push([+f.toFixed(2), Date.now()]); if (a.length > 20) a.shift(); save(); }
  function knowThrow(s) { const C = TC(); if (!B.cfg.max || !isThrow(s, C) || s.peak < B.cfg.max.arm * 1.05 || s.peak > B.cfg.max.arm * 1.6 || Math.abs((bodyAim(s) - C.y0) * C.yk) > 15) return; /* wild to the side is not a controlled throw; far too fast is a camera slip */ const H = KW().hard; H.push([+s.peak.toFixed(2), Date.now()]); if (H.length > 6) H.shift(); save(); }
  /* the one question worth asking now, or null. At most two in one sitting, three minutes apart */
  function knowAsk() { if (KQ.cur) return KQ.cur; if (KQ.n >= 2 || performance.now() - KQ.t < 18e4) return null; const K = KW(), day = Date.now() - 864e5;
    for (const k of Object.keys(WHAT)) { if (K.no[k]) continue; const a = (K.tries[k] || []).filter(x => x[1] > day).slice(-8).map(x => x[0]), now = TUNE(k === 'dive' ? 'dive' : k), miss = a.filter(f => f < now && f >= 0.6); if (miss.length < 5 || miss.length < a.length * 0.6) continue; const m = mean(miss), sd = Math.sqrt(mean(miss.map(f => (f - m) ** 2))); if (sd > 0.09) continue;
      const W = WHAT[k], to = cl(+(Math.min(m - sd, m * 0.96)).toFixed(2), 0.6, now); return KQ.cur = { id: k, kind: k, to, text: W[0] + W[2](m) + W[1] + '. Is that how you do it?', yes: 'Yes, count it', no: 'No, I came up short' }; }
    { const H = K.hard.filter(x => x[1] > day).slice(-3).map(x => x[0]).sort((a, b) => b - a), mph = v => Math.round(v * 2.237); if (!K.no.hard && H.length >= 2 && H[1] > H[0] * 0.9) return KQ.cur = { id: 'hard', kind: 'hard', to: H[1], text: 'You threw harder than your saved best, twice: ' + mph(H[1]) + ' mph, your best was ' + mph(B.cfg.max.arm) + '. Make it your new hardest?', yes: 'Yes, that\u2019s my max', no: 'No, keep the old one' }; }
    return null; }
  function knowSay(yes) { const q = KQ.cur; if (!q) return; KQ.cur = null; KQ.n++; KQ.t = performance.now(); const K = KW(); if (!yes) { K.no[q.id] = Date.now(); if (q.id === 'hard') { K.hard = []; delete K.no.hard; } save(); return; } const e = { id: q.id, t: Date.now(), to: q.to, from: null };
    if (q.id === 'hard') { e.from = B.cfg.max.arm; B.cfg.max = Object.assign({}, B.cfg.max, { arm: q.to }); K.hard = []; e.text = 'Your hardest throw is ' + Math.round(q.to * 2.237) + ' mph'; } else { const t = B.cfg.tune = B.cfg.tune || {}; e.from = t[q.id] || 1; t[q.id] = q.to; K.tries[q.id] = []; e.text = { spin: 'Your spin turns about ' + Math.round(q.to * 90) + '\u00b0', juke: 'Your juke is a short, quick hop', duck: 'Your duck is a shallow dip', dive: 'Your arms stay a little bent on a dive' }[q.id]; }
    K.yes = K.yes.filter(x => x.id !== q.id).concat(e); save(); }
  function knowDrop(id) { const K = KW(), e = K.yes.find(x => x.id === id); if (!e) return; if (id === 'hard') { if (B.cfg.max) B.cfg.max = Object.assign({}, B.cfg.max, { arm: e.from }); } else (B.cfg.tune = B.cfg.tune || {})[id] = e.from; K.yes = K.yes.filter(x => x !== e); save(); }
  /* how alike his asked-for throws are: spread to the side in degrees and in yards, for each type. Only throws asked for straight ahead count */
  function repAdd(type, aim, yd) { if (aim == null || yd == null) return; const r = KW().rep, a = r[type] = r[type] || []; a.push([+aim.toFixed(1), Math.round(yd)]); if (a.length > 12) a.shift(); save(); }
  function repAll() { const o = {}, r = KW().rep; Object.keys(r).forEach(k => { const a = r[k]; if (a.length < 4) return; const s = i => { const m = mean(a.map(x => x[i])); return +Math.sqrt(mean(a.map(x => (x[i] - m) ** 2))).toFixed(1); }; o[k] = { n: a.length, side: s(0), yards: s(1), mid: +mean(a.map(x => x[0])).toFixed(1) }; }); return o; }
  B.know = { ask: knowAsk, answer: knowSay, list: () => KW().yes.map(e => ({ id: e.id, text: e.text, t: e.t })), remove: knowDrop, repeat: repAll };
  try { if (camWant() && navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} /* ask the browser not to clear his numbers when it needs room */
  function nearFeed(L, R, t) { const P = LV.pk; if (!P || !NB.hips) return; if (LV.q && t >= LV.q.due) { const q = LV.q; LV.q = null; if (!(LV.last && LV.last.t > q.t0 - 100)) { LV.nT = t; if (q.f) knowTry(q.kind, q.f); feedOut({ near: true, kind: q.kind, name: q.name, counts: false, why: q.why, ms: null }); } }
    const busy = TH.st === 'stroke' || t - TH.last < 700 && TH.last > 0 || TH.prev && TH.prev.up > 0.05 && TH.prev.ext < 140 && TH.prev.fwd < 0.1, runs = RN.on || RN.arms || RN.G.f.length > 2, sh = Math.abs(R.sh), drop = M.drop || 0, hop = M.foot0 - R.feet;
    /* in the air: a spin that did not get around, or a hurdle that was too low */
    if (hop > 0.02) { if (!P.air) P.air = { t, sh: 0, hop: 0, x: R.hipX, dx: 0 }; P.air.sh = Math.max(P.air.sh, sh); P.air.hop = Math.max(P.air.hop, hop); P.air.dx = Math.max(P.air.dx, Math.abs(R.hipX - P.air.x)); }
    else if (P.air) { const a = P.air, need = Math.min(115, 90 * TUNE('spin')); P.air = null; if (!busy && !runs) { if (a.sh >= need * 0.55) near('spin', a.t, t, a.sh < need ? 'Whip your shoulders farther: they turned ' + Math.round(a.sh) + '\u00b0, it needs ' + Math.round(need) + '\u00b0.' : 'Jump higher while you turn: both feet have to leave the floor.', '', a.sh < need ? a.sh / 90 : 0); else if (a.dx < 0.05 && a.hop <= 0.056 && t - a.t > 120) near('hurdle', a.t, t, 'Jump higher, straight up.'); } }
    if (!P.air && !busy && sh > 100) { P.flat = P.flat || t; P.flatN = (P.flatN || 0) + 1; } else if (P.flat && sh < 60) { if (P.flatN > 2 && !busy) near('spin', P.flat, t, 'Get both feet off the floor when you whip around.'); P.flat = 0; P.flatN = 0; }
    /* a quick step sideways that was too short */
    if (hop < 0.055 && !busy && !runs && M.hist.length > 2) { const dx = R.hipX - M.hist[0].x, a = Math.abs(dx), need = 0.1 * TUNE('juke'); if (a > need * 0.55 && (!P.jk || a > P.jk.a)) P.jk = { a, dir: dx < 0 ? 1 : -1, t: P.jk ? P.jk.t : M.hist[0].t, n: need }; else if (P.jk && a < P.jk.a * 0.5) { const j = P.jk; P.jk = null; near(j.dir > 0 ? 'jukeR' : 'jukeL', j.t, t, 'Hop farther and faster: your hips moved ' + Math.round(100 * j.a / j.n) + '% of what it needs.', '', j.a / 0.1); } } else P.jk = null;
    /* a dip that was too shallow, or too slow for a duck and too high for a slide */
    const nd = 0.25 * TUNE('duck'), ns = 0.55 * TUNE('slide'); if (hop < 0.02 && !busy && !runs && drop > nd * 0.6 && t - (M.landT || 0) > 500) { P.dip = P.dip || { t, m: 0 }; P.dip.m = Math.max(P.dip.m, drop); } else if (P.dip && drop < nd * 0.4) { const d = P.dip; P.dip = null; if (!busy && !runs) near('duck', d.t, t, d.m < nd ? 'Dip deeper: you got ' + Math.round(100 * d.m / nd) + '% of the way.' : d.m < ns ? 'Pop back up faster for a duck, or sit all the way down for a slide.' : 'Stay down a little longer for a slide, or pop up faster for a duck.', '', d.m < nd ? d.m / 0.25 : 0); }
    /* both arms out, but not all the way or with the head still up */
    const both = Math.min(R.armR, R.armL), nv = 140 + (TUNE('dive') - 1) * 40; if (!runs && both > nv - 22 && R.wristY < R.shY + 0.05) { P.dv = P.dv || { t, m: 0, hd: false }; P.dv.m = Math.max(P.dv.m, both); P.dv.hd = P.dv.hd || R.noseY > R.shY - R.torso * 0.25; } else if (P.dv && (both < nv - 30 || R.wristY > R.shY + R.torso * 0.4)) { const d = P.dv; P.dv = null; near('dive', d.t, t, d.m < nv ? 'Straighten both arms: your elbows got to ' + Math.round(d.m) + '\u00b0, it needs ' + Math.round(nv) + '\u00b0.' : 'Drop your head down between your arms.', '', d.m < nv && d.hd ? 1 + (d.m - 140) / 40 : 0); } }
  /* a second juke the other way, sooner than the game allows */
  function jukeSoon(dir, t) { if (MT.mode === 'feed' && M.lastK === 'juke' && dir !== LV.dir && t - M.last > 250 && !LV.soon) { LV.soon = true; feedOut({ near: true, kind: dir > 0 ? 'jukeR' : 'jukeL', name: 'Second juke, too soon', counts: false, why: 'Leave about 0.8 seconds between two jukes.' }); } }
  function nearStroke(s, soon) { if (MT.mode !== 'feed') return; const t = performance.now(); if (LV.nT && t - LV.nT < 500) return; LV.nT = t; feedOut({ near: true, kind: 'throw', name: soon ? 'Throw, too soon' : 'Almost a throw', counts: false, why: soon ? 'Leave about half a second after the last thing you did.' : 'Your hand only came ' + cm(s.reach) + ' cm forward. Drive it straight at the screen until your arm is straight.', m: numsOf(s) }); }

  /* the practice round and the fastest throws, without the old card */
  const practice = { start(cb) { lvStop(); mtStop(); TH.st = 'idle'; TH.lastS = null; TH.cal = { i: 0, got: {}, cb }; calUI(); }, redo() { const C = TH.cal; if (!C) return; if (!(C.got[CAL[C.i][0]] || []).length && C.i > 0) C.i--; delete C.got[CAL[C.i][0]]; TH.lastS = null; calUI(); }, stop() { TH.cal = null; } };
  function calTell() { const C = TH.cal; if (!C || !C.cb) return; const st = CAL[C.i]; if (st) lvTell(C.cb, { i: C.i, n: CAL.length, text: st[2], got: (C.got[st[0]] || []).length, need: st[1], done: false, m: numsOf(TH.lastS) }); }
  function fastest(cb) { lvStart('fast', null); MT.fast = []; MT.fcb = cb; const text = 'Throw 3, as hard as you comfortably can in your room.'; lvTell(cb, { i: 0, n: 3, text, got: 0, need: 3, done: false }); return () => { if (MT.fcb === cb) lvStop(); }; }
  /* the live camera picture, drawn into another canvas; null = stop. Resolves to { ok, err } once he is being tracked */
  async function view(cv) { VIEW.cv = cv || null; if (!cv) { lvStop(); if (TH.cal && TH.cal.cb) TH.cal = null; B.bodyOn = !!(bodyEl && !bodyEl.hidden); camMaybeStop(); return { ok: true, err: '' }; } B.bodyOn = true; const ok = await trackerOn('pose'); if (ok) READER.load(V, fsr, BODY_BASE).catch(e => { B.err = 'The head and hand reader did not load: ' + (e.message || e); uiStatus(); }); return { ok, err: ok ? '' : B.err }; }
  /* adding the phone: cb gets { up, qr, url, msg, line, squared, squaring, live, where } on every change; null = close that screen */
  function phone(cb) { PH.ucb = cb || null; if (cb) phTab(true); else phTab(false); }
  function phTold() { if (PH.ucb) lvTell(PH.ucb, { up: !!PH.up, qr: !PH.up && PH.K && window.LINK ? LINK.qr(phUrl()) : '', url: !PH.up && PH.K ? phUrl() : '', msg: PH.msg || '', line: PH.up ? phSay() : '', squared: !!PH.sq, squaring: !!PH.sqr, live: phLive(), where: PH.sq ? phWhere() : '' }); }
  Object.assign(B, { kinds: KINDS, coach, feed, practice, fastest, view, phone, gameTakes, parts: partsAll, phoneTell: o => { if (PH.up && PH.K) PH.K.tell(o); return !!PH.up; }, onPhone: cb => { PH.mcb = cb; }, phoneSquare: squareUp, phonePic: cb => { PH.pcb = cb || null; }, /* the phone's picture, as an address for an img, each time one comes */
    phoneOff: () => { const K = PH.K; PH.up = false; PH.sq = PH.sqr = null; PH.K = null; if (K) K.close(); if (PH.tab) phTab(true); else phUI(); }, onFlash: cb => { B.flashCb = cb; }, LV });

  /* ---------------- voice hot routes (Prompt 90): "hot" + who + route, at the line, through the game's own hot route editor ---------------- */
  const RT_ALIAS = { fly: 'go', nine: 'go', streak: 'go', vertical: 'go', drag: 'shallow', 'quick out': 'quickOut', 'speed out': 'quickOut', 'stop and go': 'stopGo', 'slant and go': 'sluggo', 'deep in': 'dig', 'curl route': 'curl', 'in route': 'in5', 'out route': 'out', mesh: 'meshHigh', 'stop go': 'stopGo', 'slant go': 'sluggo' };
  function hotVoice(rest) {
    const r = deal(rest).replace(/\b(route|the|to|on|a|run|runs|him)\b/g, ' ').replace(/\s+/g, ' ').trim(), rs = order(), pad = ' ' + r + ' ';
    if (/\b(reset|clear|cancel|off|none)\b/.test(r)) { openHot(); if (!HE.open) return; HE.routes = {}; closeHot(true); B.did = 'Hot routes off'; uiStrip(); return; }
    let role = null, rw = '';
    Object.keys(ROLEW).sort((a, b) => b.length - a.length).some(w => { if (pad.indexOf(' ' + w + ' ') >= 0) { role = ROLEW[w]; rw = w; return true; } return false; });
    if (!role) rs.some(x => { const pn = String(posName(x) || '').toLowerCase(); if (pn && pad.indexOf(' ' + pn + ' ') >= 0) { role = x.role; rw = pn; return true; } return false; });
    if (!role) { const n = +(r.match(/\b([1-5])\b/) || [])[1]; if (n && rs[n - 1]) { role = rs[n - 1].role; rw = String(n); } }
    const rest2 = rw ? pad.replace(' ' + rw + ' ', ' ') : pad; const names = ROUTE_TREE.map(([k, l]) => [k, norm(l.replace('&', 'and')).trim()]).concat(Object.keys(RT_ALIAS).map(a => [RT_ALIAS[a], a]));
    let key = null; names.sort((a, b) => b[1].length - a[1].length).some(([k, l]) => { if (rest2.indexOf(' ' + l + ' ') >= 0 && ROUTES[k]) { key = k; return true; } return false; });
    if (!role || !rs.some(x => x.role === role)) { toastB('Hot route: say who (X, Z, Y, slot, running back or 1 to 5) and the route.'); return; }
    if (!key) { toastB('Hot route: say the route too (slant, flat, go, out, curl...).'); return; }
    const rb = role === 'RB', okK = rb ? ['flat', 'swing', 'angle', 'check', 'wheel', 'block', 'slant', 'shallow', 'stick', 'go'].includes(key) : !['swing', 'angle', 'check'].includes(key);
    if (!okK) { toastB((rb ? 'The running back' : 'A receiver') + ' can\'t run that one.'); return; }
    openHot(); if (!HE.open) return; HE.sel = role; HE.routes[role] = key; if (key === specKey(HE.base.routes[role])) delete HE.routes[role]; closeHot(true);
    const lab = (ROUTE_TREE.find(([k]) => k === key) || [key, key])[1], who = posName(rs.find(x => x.role === role)) || role; flash('HOT ' + String(who).toUpperCase(), 'gold'); B.did = 'Hot route: ' + who + ' ' + lab; uiStrip(); }
  B.hotVoice = hotVoice;

  /* ---------------- the hands-free Space (Zach, Dec 22): a clap the camera sees, or the word "go" ---------------- */
  const winUp = () => { const W = document.getElementById('csWin'); return !!W && !W.hidden && W.getClientRects().length > 0; };
  const spaceOK = () => !B.hold && !S.paused && !drawerKind && !winUp() && (PB.open ? PB.ctx === 'call' : ['presnap', 'result', 'replay', 'dead'].includes(S.state));
  /* what Space does right now. "go" passes noSnap: it never snaps the ball */
  function spaceNow(noSnap) { if (!spaceOK()) return ''; if (S.state === 'presnap' && !PB.open) { if (S.presnapView === 'sky') { if (S.hotSeq) return ''; if (S.camT) { const c = S.camT; S.camT = null; camera.position.copy(c.to); camera.quaternion.copy(c.toQ); if (c.done) c.done(); } toEyeView(); return 'QB view'; } if (noSnap && !isOpen()) return ''; if (!isOpen()) { doCmd('snap', ''); return 'Snap'; } } key(' '); return 'Go'; }
  const CP = { on: false, t: 0, far: null, near: 0, ns: 0, v: 0, last: 0 }; B.CP = CP;
  const clapNeed = () => B.cfg.clapc !== false && (B.cfg.moves || B.cfg.throws) && !B.couch && !B.testHold && spaceOK();
  /* both wrists clearly apart, then quickly together in front of the chest. A hard clap counts as the hands meet; a softer one counts when they come apart again, so
     bringing both hands to the ball (slower, and they stay there) is not a clap. d is in shoulder widths */
  function feedClap(L, t, asp) { const P = L && [L[11], L[12], L[15], L[16]]; if (!P || P.some(q => !q) || (P[0].visibility ?? 1) < 0.5 || (P[1].visibility ?? 1) < 0.5) { CP.far = null; return false; }
    const D = (a, b) => Math.hypot((a.x - b.x) * asp, a.y - b.y), sw = D(P[0], P[1]); if (sw < 0.03) return false; if (t - CP.t > 400) { CP.far = null; CP.ns = 0; } CP.t = t;
    const d = D(P[2], P[3]) / sw, my = ((P[2].y + P[3].y) - (P[0].y + P[1].y)) / 2 / sw, seen = Math.min(P[2].visibility ?? 1, P[3].visibility ?? 1) > 0.35; CP.d = d;
    if (t - CP.last < 900) { if (d > 0.7) CP.far = [t, d]; CP.ns = 0; return false; }
    if (d > 0.8 && my < 1.7) { if (CP.ns && CP.v >= 2.2 && t - CP.ns < 700 && t - CP.ns > 50) return clapDone(t); CP.far = [t, d]; CP.top = !CP.top || t - CP.top[0] > 450 || d >= CP.top[1] ? [t, d] : CP.top; CP.ns = 0; return false; }
    if (d < 0.5 && my > -1 && my < 1.35) { if (!CP.ns) { if (!CP.far || t - CP.far[0] > 420) return false; CP.v = (CP.far[1] - d) / Math.max(0.02, (t - CP.far[0]) / 1000); CP.ns = t; CP.wide = CP.top ? CP.top[1] : CP.far[1]; return false; } if (seen && CP.v >= 4 && CP.wide >= 0.95 && t - CP.ns < 200) return clapDone(t); return false; }
    if (CP.ns && t - CP.ns > 700) CP.ns = 0; return false; }
  function clapDone(t) { CP.last = t; CP.ns = 0; CP.far = null; const d = spaceNow(); if (d) { B.did = 'Clap: ' + d; B.claps = (B.claps || 0) + 1; uiStrip(); } return !!d; }
  B.feedClap = feedClap; B.spaceNow = spaceNow;

  /* ---------------- clap to snap ---------------- */
  /* listens to the mic for one sharp clap at the line (opt-in). Nothing is played or saved. A clap = a loud, bright spike
     (mostly high sound: hf = how much of it is fast wiggle) that dies away inside ~90 ms; a word like "hut" is darker and lasts longer. */
  const CL = { on: false, floor: 0.004, spike: null, last: -9, n: 0 };
  function clapStep(m, now) { /* m = { rms, peak, hf } for ~20 ms of sound; now in seconds */
    if (CL.spike) { const dt = now - CL.spike.t;
      if (dt > 0.035 && dt < 0.13 && m.rms < CL.spike.rms * 0.3) { CL.spike = null; if (now - CL.last > 1.5) { CL.last = now; CL.n++; return true; } return false; }
      if (dt >= 0.13) CL.spike = null; return false; }
    if (m.peak > 0.3 && m.rms > CL.floor * 8 && m.hf > 0.3) CL.spike = { t: now, rms: m.rms };
    else CL.floor = Math.max(0.002, CL.floor * 0.98 + m.rms * 0.02);
    return false;
  }
  function clapFire() { if (B.couch || clapNeed() && B.lap && performance.now() - B.lap.t < 500 /* the camera sees it: never both */) return; B.claps = (B.claps || 0) + 1; if (pre()) { B.did = 'Clap: snap'; doCmd('snap', ''); } uiStrip(); }
  async function clapStart() {
    if (CL.st) return true;
    try { CL.st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { B.err3 = 'The mic is blocked for this page.'; return false; }
    const ac = CL.ac = new (window.AudioContext || window.webkitAudioContext)(), src = ac.createMediaStreamSource(CL.st), mute = ac.createGain(); mute.gain.value = 0; mute.connect(ac.destination); /* silent: nothing is ever played */
    const take = m => { if (B.testLog) B.testLog.push([+m.t.toFixed(3), +m.rms.toFixed(4), +m.peak.toFixed(3), +m.hf.toFixed(2)]); if (clapStep(m, m.t)) clapFire(); };
    try { /* sound is measured on the audio thread in 512-sample blocks, so a slow game frame never misses a clap */
      const code = "registerProcessor('clap-ear',class extends AudioWorkletProcessor{constructor(){super();this.p=0;this.n=0;this.s=0;this.d=0;this.k=0}process(i){const x=i[0]&&i[0][0];if(!x)return true;for(let j=0;j<x.length;j++){const v=x[j],q=v-this.p;this.p=v;this.s+=v*v;this.d+=q*q;const a=v<0?-v:v;if(a>this.k)this.k=a;if(++this.n===512){this.port.postMessage({rms:Math.sqrt(this.s/512),peak:this.k,hf:Math.min(1,this.d/(2*this.s+1e-12)),t:currentTime});this.n=0;this.s=0;this.d=0;this.k=0}}return true}})";
      const url = URL.createObjectURL(new Blob([code], { type: 'application/javascript' })); await ac.audioWorklet.addModule(url);
      const node = CL.node = new AudioWorkletNode(ac, 'clap-ear'); node.port.onmessage = e => take(e.data); src.connect(node); node.connect(mute);
    } catch (e) { /* older browsers: read the mic from the page every 12 ms instead */
      const an = CL.an = ac.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = 0; src.connect(an); const td = new Float32Array(512);
      const loop = () => { if (!CL.st) return; an.getFloatTimeDomainData(td); let s2 = 0, d2 = 0, pk = 0, pv = td[0]; for (let k = 0; k < td.length; k++) { const v = td[k], q = v - pv; pv = v; s2 += v * v; d2 += q * q; if (Math.abs(v) > pk) pk = Math.abs(v); }
        take({ rms: Math.sqrt(s2 / 512), peak: pk, hf: Math.min(1, d2 / (2 * s2 + 1e-12)), t: ac.currentTime }); CL.raf = setTimeout(loop, 12); }; loop(); }
    if (ac.state !== 'running') { try { await ac.resume(); } catch (e) {} } /* after a reload the browser holds the mic sound until your first click or key */
    if (ac.state !== 'running') { const go = () => { ac.resume(); removeEventListener('pointerdown', go, true); removeEventListener('keydown', go, true); }; addEventListener('pointerdown', go, true); addEventListener('keydown', go, true); }
    return true;
  }
  function clapStop() { if (!CL.st) return; clearTimeout(CL.raf); if (CL.node) { CL.node.port.onmessage = null; CL.node = null; } CL.st.getTracks().forEach(t => t.stop()); try { CL.ac.close(); } catch (e) {} CL.st = null; CL.spike = null; }
  B.CL = CL; B.clapStep = clapStep; B.clapFire = clapFire;

  /* ---------------- voice ---------------- */
  let rec = null, listening = false;
  const norm = s => (' ' + String(s).toLowerCase().replace(/[-_/]/g, ' ').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim() + ' ');
  const words = k => String(B.cfg.words[k] || '').split(',').map(norm).filter(w => w.trim());
  const ALIAS = { why: 'y', wise: 'y', ex: 'x', eggs: 'x', zee: 'z', zed: 'z', tee: 't', tea: 't', be: 'b', bee: 'b', for: '4', four: '4', two: '2', to: '2', too: '2', one: '1', won: '1', three: '3', five: '5', six: '6', seven: '7', eight: '8', nine: '9' };
  const deal = s => norm(s).trim().split(' ').map(w => ALIAS[w] || w).join(' ');
  /* Zach, Dec 22: "verbal doesn't work". Chrome ends the listener after every silence, about once a minute anyway, and sometimes for no reason. So each time it
     ends a new one starts, with its own list of what was already done (Chrome counts phrases from 0 again), and a check every second brings back one that died.
     The microphone is asked for by name first: that shows Chrome's question, says plainly when it is blocked or missing, and gives the level bar. */
  const VC = { sid: 0, up: false, st: 'off', err: '', lvl: 0, got: 0, loud: 0, t0: 0, wait: 0, bad: 0, next: 0, asking: null, mic: null };
  const MICW = { blocked: 'Chrome is blocking the microphone. Click the icon at the left of the address bar, turn Microphone on, then press Try again.', nomic: 'No microphone found. Plug one in or pick one in your Mac\u2019s Sound settings, then press Try again.', nosr: 'This browser cannot turn speech into words. Use Chrome.' };
  async function micOpen() { if (VC.mic && VC.mic.st.getAudioTracks().some(t => t.readyState === 'live')) return ''; micClose(); if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return '';
    try { const st = await navigator.mediaDevices.getUserMedia({ audio: { autoGainControl: false } }); if (!listening) { st.getTracks().forEach(t => t.stop()); return ''; } let ac = null, an = null; try { ac = new (window.AudioContext || window.webkitAudioContext)(); an = ac.createAnalyser(); an.fftSize = 4096; ac.createMediaStreamSource(st).connect(an); /* only measured, never played */ if (ac.state !== 'running') ac.resume().catch(() => {}); } catch (e) {} VC.mic = { st, ac, an, buf: new Float32Array(4096) }; return ''; }
    catch (e) { return e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'blocked' : e.name === 'NotFoundError' || e.name === 'OverconstrainedError' ? 'nomic' : ''; } } /* anything else: let the listener try by itself */
  function micClose() { const m = VC.mic; VC.mic = null; VC.lvl = 0; if (!m) return; m.st.getTracks().forEach(t => t.stop()); try { m.ac && m.ac.close(); } catch (e) {} }
  function micLevel() { const m = VC.mic; if (!m || !m.an) return; if (m.ac.state !== 'running') { VC.lvl = -1; return; } m.an.getFloatTimeDomainData(m.buf); let q = 0; m.buf.forEach(v => { q += v * v; }); const r = cl((20 * Math.log10(Math.sqrt(q / m.buf.length) + 1e-6) + 60) / 45, 0, 1); VC.lvl = Math.max(r, (VC.lvl > 0 ? VC.lvl : 0) * 0.8); vgLevel(20 * Math.log10(Math.sqrt(q / m.buf.length) + 1e-6)); if (r > 0.35) VC.loud = performance.now(); if (m.buf.some(v => Math.abs(v) > 1e-5)) VC.any = performance.now(); } /* a quiet room still has a little noise; a muted microphone is exactly zero */
  function voiceStart() {
    if (listening) return true; if (!SR) { VC.st = 'error'; VC.err = MICW.nosr; B.err2 = VC.err; uiStatus(); return false; }
    listening = true; VC.st = 'asking'; VC.bad = 0; VC.t0 = performance.now(); B.err2 = ''; uiStatus();
    const me = VC.asking = {}; micOpen().then(w => { if (VC.asking !== me || !listening) return; VC.asking = null; if (w) { micBad(w); return; } VC.t0 = VC.any = performance.now(); recNew(); }); return true;
  }
  function micBad(w) { listening = false; VC.st = w; VC.err = MICW[w]; B.err2 = VC.err; recDrop(); micClose(); uiStatus(); uiStrip(); }
  function recDrop() { const r = rec; rec = null; VC.up = false; if (r) { r.onresult = r.onerror = r.onend = r.onstart = null; try { r.abort ? r.abort() : r.stop(); } catch (e) {} } }
  function recNew() { if (!listening) return; recDrop(); const sid = ++VC.sid; Object.keys(fired).forEach(k => { if (k[0] !== 'x') delete fired[k]; }); VC.wait = performance.now() + 4000;
    try { const r = rec = new SR(); r.lang = 'en-US'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 5;
      r.onstart = () => { VC.up = true; if (!B.cfg.vsolo) { B.cfg.vsolo = true; save(); } /* the microphone is allowed now: next time it is on from the start */ VC.st = 'on'; VC.err = ''; B.err2 = ''; uiStatus(); };
      r.onresult = e => { VC.up = true; VC.bad = 0; VC.got = performance.now(); for (let i = e.resultIndex; i < e.results.length; i++) { const q = e.results[i], alt = []; for (let k = 0; k < q.length; k++) alt.push(q[k].transcript); gate(bestAlt(alt, q.isFinal), q.isFinal, sid + ':' + i); } };
      r.onerror = e => { if (rec !== r) return; const k = e.error; if (k === 'not-allowed' || k === 'service-not-allowed') { micBad('blocked'); return; } if (k === 'no-speech' || k === 'aborted') return; VC.bad++; if (k === 'audio-capture') micClose(); /* never let the level bar be what keeps the microphone busy */ VC.err = k === 'network' ? 'Chrome could not reach its speech service. Check your internet. I keep trying.' : k === 'audio-capture' ? 'The microphone gave no sound. Close other apps that use it. I keep trying.' : 'Voice stopped (' + k + '). I keep trying.'; if (VC.bad > 1) { VC.st = 'error'; B.err2 = VC.err; uiStatus(); } };
      r.onend = () => { if (rec !== r) return; rec = null; VC.up = false; if (listening) setTimeout(() => { if (listening && !rec) recNew(); }, Math.min(5000, 120 * 2 ** Math.min(VC.bad, 6))); };
      r.start(); } catch (e) { rec = null; VC.bad++; VC.err = 'Voice did not start: ' + (e.message || e); }
  }
  setInterval(() => { if (!listening || VC.asking) return; if (!B.cfg.voice) { voiceStop(); return; } micLevel(); }, 100);
  setInterval(() => { if (!listening || VC.asking) return; const t = performance.now(); if (!rec && t > VC.wait) recNew(); else if (rec && !VC.up && t > VC.wait) { VC.bad++; recNew(); }
    else if (rec && VC.up && VC.loud > VC.got + 9000 && VC.loud > t - 1500 && t - VC.wait > 9000) recNew(); /* he has been talking for a while and not one word came back: that listener is dead */ }, 1000);
  function voiceStop() { listening = false; VC.asking = null; VC.st = 'off'; recDrop(); micClose(); }
  /* for the camera window: is it listening, how loud is he, what did it hear and what came of it */
  /* ---------------- the practice field (Zach, Dec 22: "I'm not actually able to see where the ball's going and actually aiming anywhere") ----------------
     Open Field with your arm on, before any calibration too: it starts from typical numbers. Every throw is told to the screen (what it was, how far, where it
     landed next to the target). It learns from two answers only: "that's where I meant it" and "I meant here". Both teach how YOUR motion maps to the field, by
     fitting all of today's answers at once with the map you came in with, so one odd throw can't swing it and undo is exact. A target never pulls a ball: a throw
     you say nothing about is just a miss and teaches nothing. */
  const RG = { on: false, cb: null, S: [], base: null, log: [], tg: [], ti: -1, pick: false, starter: false, mk: null, dot: null }; B.RG = RG;
  const rgSnap = () => JSON.parse(JSON.stringify(aimPick2(B.cfg.th))), aimPick2 = th => Object.fromEntries(['y0', 'yk', 'l0', 'l1', 't0', 't1', 'far', 'aw', 'dist', 'cent', 'pk'].map(k => [k, th[k] === undefined ? null : th[k]]));
  function rgPut(o) { const C = B.cfg.th; Object.keys(o).forEach(k => { if (o[k] == null) delete C[k]; else C[k] = JSON.parse(JSON.stringify(o[k])); }); }
  const rgTell = o => { if (RG.cb) try { RG.cb(o); } catch (e) { console.error(e); } };
  function rgStart(o) { o = o || {}; const C = B.cfg; if (RG.on) rgStop(); RG.starter = !(C.th && C.th.done); if (RG.starter) C.th = Object.assign(DEFC(), C.thD || {}, { done: true, starter: true, v2: 1, aw: 0.5 }); RG.was = C.throws; C.throws = true; Object.assign(RG, { on: true, y0: S.yaw, back: 0, S: [], base: rgSnap(), log: [], pick: false, cur: null }); C.thPrev = C.thPrev || (RG.starter ? undefined : Object.assign({}, C.th, { src: PH.src })); afClose(); rgTargets(); rgAim(o.target == null ? 0 : o.target); save(); return { starter: RG.starter, targets: RG.tg.map(q => q.name) }; }
  function rgStop() { if (!RG.on) return; RG.on = false; RG.pick = false; rgAim(-1); if (RG.dot) RG.dot.visible = false; const C = B.cfg; if (C.th && C.th.starter) { delete C.th; C.throws = false; } save(); rgTell({ state: 'end' }); }
  /* where to throw: five spots on the grass, from wherever you stand. Left and right are yours */
  function rgTargets() { const f = (n, a, d) => ({ name: n, a, d }); RG.tg = [f('Short, straight', 0, 10), f('15 yards, left', 24, 15), f('15 yards, right', -24, 15), f('25 yards, straight', 0, 25), f('Deep, 35 yards', 6, 35)]; }
  function rgAim(i) { RG.ti = i == null || !RG.tg[i] ? -1 : i; const T = RG.tg[RG.ti]; if (!RG.mk && T) { const g = RG.mk = new THREE.Group(), M = (geo, c, o) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); g.add(m); return m; }; [[1.15, 1.5], [0.35, 0.6]].forEach(([a, b]) => { const m = M(new THREE.RingGeometry(a, b, 36), 0xffd34d, 0.95); m.rotation.x = -Math.PI / 2; m.position.y = 0.06; }); M(new THREE.CylinderGeometry(0.09, 0.09, 5, 8), 0xffd34d, 0.5).position.y = 2.5; scene.add(g); }
    if (RG.mk) { RG.mk.visible = !!T; if (T) { T.x = +(qbP.x + Math.sin(T.a * D2R) * T.d).toFixed(1); T.z = +(qbP.z + Math.cos(T.a * D2R) * T.d).toFixed(1); T.x = cl(T.x, -25, 25); RG.mk.position.set(T.x, 0, T.z); } } return T ? { i: RG.ti, name: T.name, x: T.x, z: T.z } : null; }
  const rgT = () => { const T = RG.tg[RG.ti]; return T ? { i: RG.ti, name: T.name, x: T.x, z: T.z } : null; };
  /* from the throw's own spot: how long or short (+ = long) and how far to the side (+ = to your left) */
  const rgOff = (q, x, z, T) => { const tx = T.x - q[0], tz = T.z - q[1], l = Math.hypot(tx, tz) || 1, dx = x - q[0], dz = z - q[1]; return [(dx * tx + dz * tz) / l - l, (dx * tz - dz * tx) / l]; };
  function rgThrow(s, c) { const type = TH.info.type, why = TH.why; TH.why = ''; RG.pick = false; if (RG.dot) RG.dot.visible = false; RG.cur = { id: c.id, base: c.base, qb: c.q.qb, a: c.a, d: c.d, s: { aim: c.aim, spd: s.spd, tl: s.tl, loft: s.loft, peak: s.peak, hipV: s.hipV, rope: !!s.rope, air: !!s.air }, st: 'air', ev: { id: c.id, type, name: s.air ? 'Jump throw' : KN[type] || type, yd: Math.round(c.d), side: +(Math.sin(c.a * D2R) * c.d).toFixed(1), ang: +c.a.toFixed(1), mph: mph(s.peak), why: why || '', target: rgT() } }; AF.cur = null; rgTell(Object.assign({ state: 'air' }, RG.cur.ev)); }
  const ol0 = openLanding; openLanding = function () { const b = S.ball, at = b && [b.x, b.z, Math.hypot(b.x - b.sx, b.z - b.sz)]; const r = ol0.apply(this, arguments); const c = RG.on && RG.cur; if (c && c.st === 'air' && at) { c.st = 'land'; RG.back = performance.now(); const T = c.ev.target, o = T ? rgOff(c.qb, at[0], at[1], T) : null; Object.assign(c.ev, { land: [+at[0].toFixed(1), +at[1].toFixed(1)], yd: Math.round(at[2]), offYd: o ? +o[0].toFixed(1) : null, offSide: o ? +o[1].toFixed(1) : null }); rgTell(Object.assign({ state: 'landed' }, c.ev)); } return r; };
  /* all of today's answers against the map he came in with. Direction: a line (where the middle is, how far a turn goes). Distance: how hard is how far */
  function rgFit() { rgPut(RG.base); const C = B.cfg.th, N = RG.S, w0 = RG.starter ? 0.6 : 2.5; if (!N.length) return;
    { const k0 = C.yk, ma = RG.starter ? mean(N.map(n => n.a)) : 0, y0 = RG.starter ? mean(N.map(n => n.s.aim)) : C.y0, P = [[y0 - 12 / k0, ma - 12, w0], [y0, ma, RG.starter ? 0 : w0], [y0 + 12 / k0, ma + 12, w0]] /* typical numbers know how far a turn goes, not where his middle is */.concat(N.map(n => [n.s.aim, n.a, 1])); let W = 0, mx = 0, my = 0; P.forEach(([x, y, w]) => { W += w; mx += w * x; my += w * y; }); mx /= W; my /= W; let xx = 0, xy = 0; P.forEach(([x, y, w]) => { xx += w * (x - mx) ** 2; xy += w * (x - mx) * (y - my); }); const k = Math.sign(k0) * cl(xy / xx * Math.sign(k0), Math.abs(k0) * 0.5, Math.abs(k0) * 2); C.yk = +k.toFixed(3); C.y0 = +(mx - my / k).toFixed(2); }
    const G = N.filter(n => !n.s.air && n.d >= 4), sp = RG.starter; if (sp && N.length > 2) { const m = N.map(n => n.s.peak).sort((a, b) => a - b), md = m[m.length >> 1]; C.pk = +md.toFixed(2); C.cent = { normal: [C.pk, 0], bullet: [+(md * 1.35).toFixed(2), 0], touch: [+(md * 0.68).toFixed(2), 0] }; }
    let pr = [[0, 0, w0], [1, 1, w0]]; if (!C.dist && sp) { const o = G.slice().sort((a, b) => a.d - b.d), h2 = Math.floor(o.length / 2), sh = o.slice(0, h2), dp = o.slice(-h2 || o.length); const P = h2 < 2 || mean(dp.map(n => n.d)) - mean(sh.map(n => n.d)) < 7 ? null : distFit(sh.map(n => n.s), dp.map(n => n.s), []); if (P) { C.dist = P; pr = [[0, (mean(sh.map(n => n.d)) - 8) / 27, 1], [1, (mean(dp.map(n => n.d)) - 8) / 27, 1]]; } }
    if (!G.length) return; const T = d => d <= 35 ? (d - 8) / 27 : 1 + 0.4 * (d - 35) / 16, P = pr.concat(G.filter(n => n.d <= 51).map(n => [farFr(n.s, C), T(n.d), 1])); let W = 0, mx = 0, my = 0; P.forEach(([x, y, w]) => { W += w; mx += w * x; my += w * y; }); mx /= W; my /= W; let xx = 0, xy = 0; P.forEach(([x, y, w]) => { xx += w * (x - mx) ** 2; xy += w * (x - mx) * (y - my); }); const g = cl(xy / (xx || 1), 0.4, 2), h = my - g * mx;
    if (C.dist) { C.dist.gn = +((C.dist.gn || 1) * g).toFixed(3); C.dist.off = +((C.dist.off || 0) * g + h * 27).toFixed(2); } else if (C.far === 'tilt') { const q = (C.t1 - C.t0) || 25; C.t0 = (C.t0 || 0) - h * q / g; C.t1 = C.t0 + q / g; } else { const q = (C.l1 - C.l0) || 20; C.l0 -= h * q / g; C.l1 = C.l0 + q / g; } }
  /* how far off the map still reads his own answers, middle of the pack: [degrees, yards] */
  function rgErr() { const C = B.cfg.th, md = v => { v = v.slice().sort((a, b) => a - b); return v.length ? v[v.length >> 1] : 0; }; return [+md(RG.S.map(n => Math.abs((n.s.aim - C.y0) * C.yk - n.a))).toFixed(1), +md(RG.S.filter(n => !n.s.air).map(n => Math.abs(farYds(farFr(n.s, C), n.s.peak) - n.d))).toFixed(1)]; }
  function rgLearn(id, a, d, how) { const c = RG.cur; if (!RG.on || !c || c.id !== id || c.st !== 'land') return { said: 'Throw one first.', n: RG.S.length, left: Math.max(0, 5 - RG.S.length) }; c.st = 'done'; RG.pick = false; if (RG.dot) RG.dot.visible = false; const e0 = [c.a - a, c.d - d]; RG.S.push({ s: c.s, a, d }); if (RG.S.length > 40) RG.S.shift(); rgFit(); const C = B.cfg.th, n = RG.S.length; if (C.starter && n >= 5) { delete C.starter; RG.kept = true; } save();
    const bits = []; if (Math.abs(e0[0]) >= 2) bits.push(Math.round(Math.abs(e0[0])) + '\u00b0 too far ' + (e0[0] > 0 ? 'left' : 'right')); if (Math.abs(e0[1]) >= 2) bits.push(Math.round(Math.abs(e0[1])) + ' yards ' + (e0[1] > 0 ? 'long' : 'short')); const said = how === 'good' ? 'Good. That throw is saved.' : bits.length ? 'Got it. I read that ' + bits.join(' and ') + ', and I changed how I read you.' : 'I read it where you meant it. Saved.'; const r = { state: 'answered', id, said, n, left: Math.max(0, 5 - n), err: rgErr() }; rgTell(r); return r; }
  const rgAt = (x, z) => { const c = RG.cur; const dx = x - c.qb[0], dz = z - c.qb[1]; return [((Math.atan2(dx, dz) - c.base) / D2R % 360 + 540) % 360 - 180, Math.hypot(dx, dz)]; };
  /* a point on the screen to a spot on the grass */
  const rgRay = new THREE.Raycaster(); function rgPickAt(px, py) { const r = renderer.domElement.getBoundingClientRect(); rgRay.setFromCamera(new THREE.Vector2((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2), camera); const o = rgRay.ray.origin, d = rgRay.ray.direction; if (d.y > -0.004) return null; const k = -o.y / d.y, x = o.x + d.x * k, z = o.z + d.z * k; return Math.hypot(x - qbP.x, z - qbP.z) > 75 ? null : [+x.toFixed(1), +z.toFixed(1)]; }
  function rgDot(px, py) { const q = rgPickAt(px, py); if (!RG.dot) { RG.dot = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 32), new THREE.MeshBasicMaterial({ color: 0x8ff0b8, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); RG.dot.rotation.x = -Math.PI / 2; scene.add(RG.dot); } RG.dot.visible = !!q; if (q) RG.dot.position.set(q[0], 0.08, q[1]); return q; }
  /* while you point: the ring follows the mouse or your hand, and a click or a fist on the grass is the answer */
  let rgM = null; addEventListener('mousemove', e => { if (RG.pick) rgM = [e.clientX, e.clientY]; }, true);
  setInterval(() => { if (!RG.on) return; if (S.mode !== 'training' || S.drill !== 'open' || PB.open) { if (!RG.off) RG.off = performance.now(); else if (performance.now() - RG.off > 1500) { RG.off = 0; rgStop(); } return; } RG.off = 0; if (RG.back && performance.now() - RG.back > 900 && !RG.pick && S.phase === 'pre') { const d = RG.y0 - S.yaw; S.yaw = Math.abs(d) < 0.01 ? (RG.back = 0, RG.y0) : S.yaw + d * 0.2; } /* the view followed the ball: look back downfield */ if (RG.pick) { const q = HM.on && HM.pw && HM.x != null ? [HM.sx, HM.sy] : rgM; if (q) rgDot(q[0], q[1]); } }, 50);
  ['pointerdown', 'mousedown', 'mouseup', 'click'].forEach(t => addEventListener(t, e => { if (!RG.on || !RG.pick || e.target !== renderer.domElement && e.target !== document.body && !(e.target.closest && e.target.closest('#app') && !clickable(e.target))) return; e.preventDefault(); e.stopImmediatePropagation(); if (t !== 'click') return; const q = rgPickAt(e.clientX, e.clientY); if (q) B.range.meant(RG.cur.id, q[0], q[1]); }, true));
  B.range = { start: rgStart, stop: rgStop, on: cb => { RG.cb = cb; return () => { if (RG.cb === cb) RG.cb = null; }; }, targets: () => RG.tg.map((q, i) => ({ i, name: q.name, yd: q.d, on: i === RG.ti })), setTarget: rgAim, target: rgT, next: () => rgAim((RG.ti + 1) % (RG.tg.length || 1)), pickAt: rgPickAt,
    picking: v => { RG.pick = !!v && !!RG.cur && RG.cur.st === 'land'; if (RG.pick && document.pointerLockElement) document.exitPointerLock(); if (!RG.pick && RG.dot) RG.dot.visible = false; return RG.pick; },
    good: id => { const c = RG.cur; if (!c) return rgLearn(-1); return rgLearn(id == null ? c.id : id, c.a, c.d, 'good'); },
    meant: (id, x, z) => { const c = RG.cur, T = c && c.ev.target; if (!c || x == null && !T) return rgLearn(-1); const [a, d] = rgAt(x == null ? T.x : x, x == null ? T.z : z); return rgLearn(id == null ? c.id : id, a, d, 'meant'); },
    undo: () => { if (!RG.on || !RG.S.length) return { said: 'Nothing to undo.', n: 0 }; RG.S.pop(); rgFit(); if (RG.kept && RG.S.length < 5) { B.cfg.th.starter = true; RG.kept = false; } if (RG.cur && RG.cur.st === 'done') RG.cur.st = 'land'; save(); const r = { state: 'undone', said: 'Undone. Your last answer is taken back.', n: RG.S.length, left: Math.max(0, 5 - RG.S.length) }; rgTell(r); return r; },
    get active() { return RG.on; } };
  if (B.cfg.th && B.cfg.th.starter) { delete B.cfg.th; B.cfg.throws = false; } /* the page was closed on the practice field before it had learned enough */

  /* start the calibration over (Zach, Dec 22): everything it learned about his arm, his moves, his head and both cameras. His habits (know), words and switches stay */
  B.resetCal = () => { if (RG.on) rgStop(); const C = B.cfg; ['th', 'thD', 'thPrev', 'thS', 'max', 'aims', 'headR', 'tune', 'af', 'afT', 'afHold', 'preOff'].forEach(k => delete C[k]); C.gain = 2.5; C.throws = false; Object.values(C.spots || {}).forEach(p => { p.aim = p.aimPh = null; }); TH.cal = null; TH.st = 'idle'; TH.fr.length = 0; B.pt = {}; Object.assign(NB, { k: 0, legs: null, hips: null, sw: 0, st: null, up: [] }); M.foot0 = M.sh0 = null; AF.cur = null; AF.open = ''; save(); uiStatus(); uiStrip(); return true; };
  B.voice = () => { const t = performance.now(), q = VC.st === 'on' && VC.mic && VC.lvl >= 0 && VC.lvl < 0.02 && t - Math.max(VC.any || 0, VC.t0, VC.got) > 6000, st = !B.cfg.voice || B.couch ? 'off' : q ? 'nosound' : VC.st; return { state: st, level: +Math.max(0, VC.lvl).toFixed(2), heard: B.heard || '', did: B.heard ? /^Waiting/.test(B.vdid) ? B.did : B.vdid || '' : '', ago: B.heardT ? Math.round(t - B.heardT) : null,
    say: { off: B.cfg.voice && !B.couch ? 'Voice comes on with your camera.' : 'Voice is off.', asking: 'Chrome is asking for the microphone. Press Allow.', on: 'Listening.', nosound: 'Your microphone is silent. Check that it is not muted and that your Mac\u2019s Sound settings use the right one.' }[st] || VC.err }; };
  /* the TV behind him was giving commands (Zach, Dec 22). A word counts only when it is all that was said, and it has to be clearly louder than the room has been, or
     his own mouth was moving (from the same face points the head uses, when they are there). Words that change his throw map or start things over need all of it. */
  const VG = { db: [], lip: [], q: {}, last: '', lastT: 0 }; B.VG = VG;
  function vgLevel(db, t) { t = t || performance.now(); VG.db.push([t, db]); while (VG.db.length && t - VG.db[0][0] > 40000) VG.db.shift(); }
  function vgLips(L, vw, vh) { const t = performance.now(); if (!L || !L[152]) return; const d = (a, b) => Math.hypot((L[a].x - L[b].x) * vw, (L[a].y - L[b].y) * vh), h = d(10, 152); if (h < vh * 0.12) return; VG.lip.push([t, d(13, 14) / h]); while (VG.lip.length && t - VG.lip[0][0] > 4000) VG.lip.shift(); }
  /* true or false, or null when it can't be measured (a microphone that gives no level, or the first seconds) */
  function vgLoud() { const t = performance.now(), old = VG.db.filter(q => t - q[0] > 2600).map(q => q[1]).sort((a, b) => a - b), now = VG.db.filter(q => t - q[0] <= 2600); if (old.length < 30 || !now.length) return null; const room = Math.max(old[Math.floor(old.length * 0.8)], -62); return Math.max(...now.map(q => q[1])) >= room + 7; }
  function vgMouth() { const t = performance.now(), v = VG.lip.filter(q => t - q[0] <= 2600).map(q => q[1]); if (v.length < 6) return null; const r = Math.max(...v) - Math.min(...v); return r > 0.03 ? true : r < 0.012 ? false : null; }
  const STRICT = /^(good|meant|undo|start over|reset|delete)\b/, FILL = /^(um|uh|uhm|ok|okay|hey|please|alright)$/, CAD = /^(ready|set|down|blue|white|green|red|black|\d+)$/;
  /* the words are a command and nothing else: 'strict', 'yes' or '' */
  function solo(t, final) { let w = norm(t).trim().split(' ').filter(Boolean); while (w.length && FILL.test(w[0])) w.shift(); while (w.length && FILL.test(w[w.length - 1])) w.pop(); if (w.length > 1 && w[0] === 'i') w.shift(); if (!w.length || w.length > 8) return ''; const s = w.join(' ');
    if (window.SETUP && SETUP.has && SETUP.has(s) && !(w.length > 1 && SETUP.has(w.slice(1).join(' ')))) return STRICT.test(s) ? 'strict' : 'yes';
    let r = ' ' + s + ' ', ks = []; CMDS.map(([k]) => words(k).map(q => [k, q])).flat().sort((a, b) => b[1].length - a[1].length).forEach(([k, q]) => { while (r.indexOf(q) >= 0) { ks.push(k); r = r.replace(q, '  ').replace(/ +/g, ' '); if (!r.trim()) r = ' '; } });
    if (ks.length && !r.trim().split(' ').some(q => q && !CAD.test(q))) return 'yes';
    const first = CMDS.find(([k]) => /^(motion|hot|missed)$/.test(k) && words(k).some(q => (' ' + s + ' ').indexOf(q) === 0)); if (first) return 'yes';
    if (final) { const n = bestPlay(s); if (n && w.length <= norm(n.p.name).trim().split(' ').length + 1) return 'yes'; } return ''; }
  B.solo = solo;
  const FAST = /(^| )(hut|hike|go|pause|snap|bullet|touch|normal)$/;
  function gate(text, final, id) { const g = VG.q[id] || (VG.q[id] = { n: 0, s: '', tm: 0 }), all = norm(text).trim().split(' ').filter(Boolean), s = all.slice(g.n).join(' '); if (Object.keys(VG.q).length > 40) VG.q = { [id]: g }; if (!s || s === g.s && !final && g.tm) return; g.s = s; clearTimeout(g.tm); g.tm = 0;
    const act = () => { g.tm = 0; if (!listening) return; const t = performance.now(); let kind = solo(s, final), say = s; const loud = vgLoud(), mouth = vgMouth();
      if (!kind) { /* a command on the end of someone else's talk counts only if his own mouth just said it: a short loud bit, not a sentence of his */ const w = s.split(' '); if (loud && mouth === true && w.length > 2 && vgShort()) for (let k = 3; k > 0 && !kind; k--) { const q = w.slice(-k).join(' '); if (w.length > k && solo(q, false)) { kind = solo(q, false); say = q; } } if (!kind) { if (final && loud !== false && w.length < 4) { B.heard = say; B.heardT = t; B.vdid = 'Not a command'; B.did = 'No command or play matched'; uiStrip(); } return; } }
      const twice = VG.last === say && t - VG.lastT > 700 && t - VG.lastT < 7000, ok = kind === 'strict' ? loud !== false && mouth !== false : loud !== false || mouth === true || twice;
      if (!ok) { if (VG.last !== say || t - VG.lastT > 700) { VG.last = say; VG.lastT = t; } B.heard = say; B.heardT = t; B.vdid = 'That sounded like the room, so I skipped it'; uiStrip(); return; }
      VG.last = ''; const key = id + '#' + g.n; hear(say, final, key); if (fired[key] && fired[key].size) { g.n = all.length; g.s = ''; } };
    if (final) act(); else { const k = solo(s, false); g.tm = setTimeout(act, k === 'yes' && FAST.test(s) ? 250 : k === 'strict' ? 900 : 550); } }
  /* loud for about a second or less out of the last five: one or two words, not a conversation */
  function vgShort() { const t = performance.now(), old = VG.db.filter(q => t - q[0] > 5000).map(q => q[1]).sort((a, b) => a - b), now = VG.db.filter(q => t - q[0] <= 5000); if (old.length < 30) return false; const lim = Math.max(old[Math.floor(old.length * 0.8)], -62) + 5, n = now.filter(q => q[1] >= lim).length; return n > 0 && n <= 13; }

  B.voiceFix = () => { voiceStop(); B.cfg.voice = true; save(); return voiceStart(); };
  /* short words are the hardest to hear right. If none of the best guess is a command, the other guesses count too; and a word said alone may be one that sounds like it */
  const SOUNDS = { hut: 'hutt huts hunt hud hat hot hutch hub hood huh heart', hike: 'hi bike mike hiked hyke height', redo: 'we do|read do|re do|read it|reduce|redo it|radio', next: 'necks|nixed|text|nest|next one|next step', back: 'bach|bag|black|pack', go: 'goh|goal|gold|let s go', pause: 'paws|pass|paul s|cause|pores|pods', flip: 'clip|slip|philip|flipped', kill: 'keel|kills|killed|till', bullet: 'bullets|bully|pull it|bull it', touch: 'dutch|such|tush|touche', play: 'plate|plays|played|clay', recenter: 're center|recent her|center|resenter' };
  const soundOf = t => { t = norm(t).trim(); if (!t || t.split(' ').length > 3) return ''; const lead = (t.match(/^((?:ready|set|down|blue|white|\d+) )+/) || [''])[0], q = t.slice(lead.length); return Object.keys(SOUNDS).find(k => (k === 'hut' || k === 'hike' ? q : t) && SOUNDS[k].split(k === 'hut' || k === 'hike' ? ' ' : '|').includes(k === 'hut' || k === 'hike' ? q : t)) || ''; };
  const isCmd = t => { t = norm(t); return CMDS.some(([k]) => words(k).some(w => t.indexOf(w) >= 0)); };
  function bestAlt(alt, final) { const a = alt[0] || ''; if (isCmd(a) && !(norm(a).trim() === 'hot' && final)) return a; if (window.SETUP && SETUP.has && SETUP.has(a)) return a; const short = norm(a).trim().split(' ').length <= 3; if (!short) return a; const o = alt.slice(1).find(x => norm(x).trim().split(' ').length <= 3 && isCmd(x)); if (o) return o; if (!final) return a; for (const x of alt) { const k = soundOf(x); if (k && B.cfg.words[Object.keys(DEF.words).find(c => norm(DEF.words[c].split(',')[0]).trim() === k) || (k === 'hike' ? 'snap' : '')]) return k; } return a; }
  B.bestAlt = bestAlt;
  /* one phrase can carry several commands ("motion slot ... hut"): each fires once per result. Play names wait for the final words. */
  const fired = {};
  function hear(text, final, idx) {
    idx = idx == null ? 'x' + Math.random() : idx; const t = norm(text), f = fired[idx] || (fired[idx] = new Set()); if (!t.trim()) return;
    B.heard = text.trim(); B.heardT = performance.now(); let any = false; const did0 = B.did; if (!f.size) B.vdid = ''; B.vtell = d => { B.vdid = d; };
    /* a word printed on a button of the setup window presses that button, once: the same words come in again as Chrome makes up its mind */
    if (!B.couch && window.SETUP && SETUP.heard) { const all = t.trim().split(' '), n = f.ui || 0; if (n && all.length <= n) return; if (SETUP.heard(all.slice(n).join(' '))) { f.ui = all.length; f.add('play'); B.vdid = 'Done'; uiStrip(); return; } if (n) return; }
    const hits = [];
    CMDS.forEach(([k]) => words(k).forEach(w => { const p = t.indexOf(w); if (p >= 0) hits.push({ k, w, p }); }));
    /* "go" and "play" are in many play names: "go" only counts while paused or in the setup window, "play" and "start" only when that is all you said */
    { const held = B.hold || inPlay() && S.paused, W = document.getElementById('csWin'), win = W && !W.hidden; for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i], alone = t.trim() === h.w.trim(); if (h.k === 'go' && !held && !alone || h.k === 'play' && !(alone && final) || h.k === 'redo' && !alone && !win) hits.splice(i, 1); } if (B.hold) for (let i = hits.length - 1; i >= 0; i--) if (!/^(go|couch|back|menu)$/.test(hits[i].k)) hits.splice(i, 1); } /* while paused, only "go" and the way out are heard */
    hits.sort((a, b) => a.p - b.p || b.w.length - a.w.length);
    const taken = [], seen = {};
    if (B.couch) { const h = hits.find(h => h.k === 'bodymode'); if (h && !f.has('bm')) { f.add('bm'); setCouch(false); } uiStrip(); return; }
    hits.forEach(h => { if (h.k === 'back' && /(running|motion|the|tail|half|full)\s*$/.test(t.slice(0, h.p))) return; if (taken.some(([a, b]) => h.p < b && h.p + h.w.length > a)) return; taken.push([h.p, h.p + h.w.length]);
      const n = seen[h.k] = (seen[h.k] || 0) + 1; any = true; /* the n-th time this call is in the words: fire it once, even as the words grow */
      if (f.has(h.k + '#' + n)) return; if ((h.k === 'motion' || h.k === 'missed') && !final && !/\S/.test(t.slice(h.p + h.w.length))) return; if (h.k === 'hot' && !final) return; /* wait for "who" */
      f.add(h.k + '#' + n); doCmd(h.k, t.slice(h.p + h.w.length)); });
    if (final && !any && !f.has('play')) { f.add('play'); if (!playByName(text)) { B.did = 'No command or play matched'; const w = document.getElementById('csWin'); B.vdid = 'Not a command' + (w && !w.hidden ? ' on this screen' : ''); } }
    if (B.did !== did0) B.vdid = B.vdid || B.did; else if (any && !B.vdid) B.vdid = 'Done';
    uiStrip();
  }
  B.hear = (text, final) => hear(text, final !== false, null);
  const flash = (t, tone) => { try { flashPop(t, tone || 'gold'); } catch (e) {} };
  const toastB = m => { try { toast(m); } catch (e) {} B.did = m; uiStrip(); };
  const pre = () => S.state === 'presnap' && isPlayMode() && !drawerKind && !(PB.open && PB.ctx !== 'call');
  const key = k => { const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }); document.dispatchEvent(e); };
  const ROLEW = { x: 'X', z: 'Z', y: 'Y', h: 'H', slot: 'H', 'tight end': 'Y', te: 'Y', back: 'RB', 'running back': 'RB', rb: 'RB', wr1: 'X', wr2: 'Z', 'wr 1': 'X', 'wr 2': 'Z', 'receiver 1': 'X', 'receiver 2': 'Z' };
  function doCmd(k, rest) {
    if (k === 'recenter') { B.recenter(); return; }
    if (k === 'lookless' || k === 'lookmore') { const C = B.cfg; C.gain = +cl((C.gain || 2.5) * (k === 'lookless' ? 0.8 : 1.25), 1.25, 5).toFixed(2); save(); toastB('Head turning: ' + Math.round(C.gain / 2.5 * 100) + '%'); if (B.vtell) B.vtell(B.did); return; }
    if (k === 'couch') { setCouch(true); return; }
    if (k === 'bodymode') { setCouch(false); return; }
    if (k === 'wrong') { if (M.did && performance.now() - M.didT < 20000) { learn(M.did, 1); M.did = null; } else toastB('No body move to fix: say "wrong" soon after one fires.'); return; }
    if (k === 'missed') { const m = Object.keys(NAMES).find(n => rest.indexOf(n) >= 0) || (/(jump|whip)/.test(rest) ? 'spin' : /(crouch|squat)/.test(rest) ? 'slide' : null);
      if (m) learn(m, -1); else B.did = 'Say "missed" and the move: missed spin, missed juke...'; uiStrip(); return; }
    if (k === 'pause') { holdOn(); return; }
    if (k === 'go') { if (goOn() || sayClick('go') || sayClick('next')) return; const d = spaceNow(true); if (d) B.did = d; else if (S.state === 'presnap' && !PB.open && !winUp()) { B.did = 'You are in QB view. Say "' + String(B.cfg.words.snap || 'hut').split(',')[0].trim() + '" or clap to snap'; } if (B.vtell) B.vtell(d || (S.state === 'presnap' ? B.did : 'Nothing to move on to here')); return; }
    if (k === 'redo') { if (inPlay()) return; if (!sayClick('redo')) toastB('Nothing to redo here.'); else B.vtell && B.vtell('Pressed Redo'); return; }
    if (k === 'play') { if (inPlay() && !S.paused) return; if (!sayClick('play')) toastB('No play button on this screen.'); else B.vtell && B.vtell('Pressed Play'); return; }
    { const W = document.getElementById('csWin'); if (W && !W.hidden && (k === 'back' || k === 'next')) { if (sayClick(k)) { B.vtell && B.vtell('Pressed ' + (k === 'next' ? 'Next' : 'Back')); return; } if (k === 'next') { toastB('No Next on this step yet: do what it asks first.'); return; } } }
    if (k === 'back') { if (drawerKind) closeDrawer(); else key('Escape'); B.did = 'Back'; return; }
    if (k === 'menu') { if (S.state === 'live' || S.state === 'snapping') { toastB('Not during a play.'); return; } if (drawerKind) closeDrawer(); leaveToMenu(); B.did = 'Main menu'; return; }
    if (k === 'next') { if (S.state === 'result') { rcNext(); B.did = 'Next play'; } else if (inPlay() || !sayClick('next')) toastB('"Next" works on the result card after a play.'); return; }
    if (k === 'plays') { if (S.state === 'presnap' && !PB.open) { openCaller(); B.did = 'Play screen'; } return; }
    if (k === 'bullet' || k === 'touch' || k === 'normal') {
      const ok = (S.state === 'snapping' || (S.state === 'live' && S.phase === 'pre' && !S.releaseT));
      if (!ok) { toastB(S.state === 'presnap' ? 'Call the throw after the snap.' : 'Too late: the ball is gone.'); return; }
      B.call = k === 'normal' ? null : k; B.callBy = 'voice'; B.callAt = S.t; flash(k === 'normal' ? 'NORMAL' : k.toUpperCase(), k === 'bullet' ? 'orange' : k === 'touch' ? 'green' : 'gold'); B.did = (k === 'normal' ? 'Normal' : k[0].toUpperCase() + k.slice(1)) + ' called: your next throw'; return; }
    if (!pre() || (PB.open && k !== 'hot')) { if (k !== 'snap') toastB('That call works at the line, before the snap.'); return; }
    if (S.hotSeq) { const n = (doCmd.w || 0); if (n < 80) { if (!n) { B.did = 'Waiting for the players to set...'; uiStrip(); } doCmd.w = n + 1; setTimeout(() => doCmd(k, rest), 100); } else { doCmd.w = 0; toastB('Players are still moving: say it again.'); } return; } doCmd.w = 0; /* wait out a shift or motion */
    if (k === 'hot') { hotVoice(rest); return; }
    if (k === 'snap') { const go = () => { if (S.state !== 'presnap') return; if (S.camT) { const c = S.camT; S.camT = null; camera.position.copy(c.to); camera.quaternion.copy(c.toQ); if (c.done) c.done(); }
        B.vSnap = true; try { startSnap(); } finally { B.vSnap = false; } if (S.state === 'presnap') { B.did = 'The snap did not go'; uiStrip(); return; } B.vSnapLive = settings.aim === 'look' && !S.lockFailed && !document.pointerLockElement;
        if (B.vSnapLive) toastB('Snapped. Click once to take the mouse, then aim and click to throw.'); };
      if (S.presnapView === 'sky') { toEyeView(); setTimeout(go, 400); } else go(); B.did = 'Snap'; return; }
    if (k === 'hard') { if (typeof hardCount === 'function' && hardCount()) { updateHud(); B.did = 'Hard count'; } else B.did = 'No hard count now'; return; }
    if (k === 'flip') { const b = document.getElementById('bFlip'); if (b && !b.hidden && b.onclick) { b.onclick(); B.did = 'Flipped the play'; } else toastB('This play cannot flip.'); return; }
    if (k === 'kill') { AUD.list = audibleSlots(); const i = AUD.list.findIndex(x => x.kill); if (i >= 0) { doAudible(i); B.did = 'Kill: ' + AUD.list[i].p.name; } else toastB('No kill call on this play.'); return; }
    if (k === 'motion') {
      const r = deal(rest), rs = order(); let role = null;
      Object.keys(ROLEW).sort((a, b) => b.length - a.length).some(w => { if ((' ' + r + ' ').indexOf(' ' + w + ' ') >= 0) { role = ROLEW[w]; return true; } return false; });
      if (!role) { const n = +(r.match(/\b([1-5])\b/) || [])[1]; if (n && rs[n - 1]) role = rs[n - 1].role; }
      if (!role) rs.some(x => { const pn = String(posName(x) || '').toLowerCase(); if (pn && (' ' + r + ' ').indexOf(' ' + pn + ' ') >= 0) { role = x.role; return true; } return false; });
      if (role && rs.some(x => x.role === role)) { if (MO.open) toggleMotionBar(); startMotion(role); B.did = 'Motion: ' + (posName(rs.find(x => x.role === role)) || role); }
      else { if (!MO.open) toggleMotionBar(); B.did = 'Motion: say who (or press 1 to 5)'; }
      return; }
  }
  /* a play's name: fuzzy, so "why seam" finds Y-Seam. At the line it is an audible; in the play screen it calls the play. */
  function lev(a, b) { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
  function bestPlay(text) {
    const h = deal(text); if (!h) return null; const pool = PLAYS.filter(p => p && p.name && !p.hot && !p.variant && !p.custom);
    const sc = pool.map(p => { const n = deal(p.name); let s = 1 - lev(h, n) / Math.max(h.length, n.length); if ((' ' + h + ' ').indexOf(' ' + n + ' ') >= 0) s = Math.max(s, 0.97); return { p, s }; }).sort((a, b) => b.s - a.s);
    return sc[0] && sc[0].s >= 0.72 && (!sc[1] || sc[0].s - sc[1].s >= 0.06 || sc[0].s >= 0.97) ? sc[0] : null; }
  B.bestPlay = t => { const b = bestPlay(t); return b ? b.p.name : null; };
  function playByName(text) {
    const b = bestPlay(text); if (!b) return false; const p = b.p;
    if (PB.open && PB.ctx === 'call') { PB.sel = p.id; callSelected(); B.did = 'Called ' + p.name; return true; }
    if (!pre()) return false;
    if (S.hotSeq) { setTimeout(() => playByName(text), 150); B.did = 'Audible: ' + p.name; return true; }
    if (curPlay() === p) { B.did = p.name + ' is already the call'; return true; }
    S.killFrom = S.killTo = null; S.playIdx = PLAYS.indexOf(p); HE.pending = false; HE.routes = {}; HE.motion = null; S.alignOv = {}; S.flip = false;
    setupSnap(); renderCorners(); updateHud(); flash('AUDIBLE', 'gold'); toast('Audible: ' + p.name + ' (heard "' + B.heard + '")'); try { whipStart(); } catch (e) {}
    if (S.tm && S.tm.pc != null) S.tm.pc = Math.max(1, S.tm.pc - 3); B.did = 'Audible: ' + p.name; return true;
  }
  /* the call lasts from the snap to the release: a new snap clears it */
  let lastState = null;
  function watch() { if (S.state !== lastState) { if (S.state === 'snapping' || S.state === 'presnap') { B.call = null; TH.pend = false; } if (S.state === 'snapping' && isPlayMode() && (LV.cb || LV.ask)) { const cb = LV.cb; lvStop(); if (cb) lvTell(cb, { stopped: true }); } /* a play is starting: your body belongs to the game again */ if (S.state === 'presnap') B.vSnapLive = false; lastState = S.state; uiStrip(); } }
  B.callType = () => { const c = B.call; return c && (S.state === 'live' || S.state === 'snapping') ? c : null; };

  /* ---------------- the reminder strip and the Settings panel ---------------- */
  const css = document.createElement('style');
  css.textContent = '#bodyHand{position:fixed;z-index:99999;width:44px;height:44px;margin:-22px 0 0 -22px;box-sizing:border-box;border-radius:50%;border:4px solid #ffd34d;pointer-events:none;box-shadow:0 0 0 2px rgba(0,0,0,.7),inset 0 0 0 2px rgba(0,0,0,.5);color:#ffd34d;font:700 18px/36px sans-serif;text-align:center;transition:transform .08s}#bodyHand.bh-wait{opacity:.55}#bodyHand.bh-shut{transform:scale(.4);background:#ffd34d}.hand-hot{outline:3px solid #ffd34d!important;outline-offset:2px}.hand-hot.hand-press{filter:brightness(1.3)}#bodyHold{position:fixed;z-index:99998;left:50%;top:16%;transform:translateX(-50%);text-align:center;color:#ffd34d;pointer-events:none;text-shadow:0 3px 16px #000,0 0 4px #000}#bodyHold[hidden]{display:none}#bodyHold b{display:block;font:italic 800 clamp(70px,13vw,190px)/1 "Barlow Condensed",Inter,sans-serif}#bodyHold span{font:700 clamp(20px,2.6vw,38px)/1.2 Barlow,Inter,sans-serif;color:#fff}#bodyHold i{font-style:normal;color:#ffd34d}#bodyHand[hidden]{display:none}' + '#bodyCheck{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.6)}#bodyCheck[hidden]{display:none}#bodyCheck .bc-card{background:#0d1522;border:1px solid rgba(255,211,77,.35);border-radius:12px;padding:12px;color:#e6eefa;font:13px/1.45 Inter,system-ui,sans-serif;max-width:96vw;max-height:96vh;overflow:auto;box-sizing:border-box}#bodyCheck .bc-top{display:flex;gap:12px;align-items:center;margin-bottom:10px}#bodyCheck .bc-top>b{font-size:15px}#bodyCheck .bc-tabs{flex:1;display:flex;gap:6px;flex-wrap:wrap}#bodyCheck .bs-more{min-height:30px}#bodyCheck .bs-more.on{background:#ffd34d;border-color:#ffd34d;color:#111}#bodyCheck .bc-main{display:flex;gap:14px;align-items:flex-start}#bodyCheck .bc-view{position:relative;flex:none}#bodyCheck canvas{width:min(700px,60vw,calc((96vh - 225px)*4/3));height:auto;border-radius:8px;display:block;background:#05080e}#bcSide{width:320px;font-size:13px}#phQR{width:200px;margin:6px 0 8px;border-radius:8px;overflow:hidden}#phBox{background:#05080e;border-radius:8px;height:230px;display:flex;align-items:center;justify-content:center}#phPic{max-width:100%;max-height:230px;border-radius:8px}#camPill{position:absolute;left:50%;bottom:92px;transform:translateX(-50%);z-index:30;padding:5px 14px;border-radius:99px;font:700 13px/1.35 Inter,system-ui,sans-serif;pointer-events:none;white-space:nowrap}#camPill.ok{background:#123f28;color:#8ff0b8;border:1px solid #2f8f5b}#camPill.no{background:#7a1f1a;color:#fff;border:1px solid #ff5a4d;font-size:16px}#afBox{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:9990;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:center;max-width:min(94vw,860px);padding:10px 16px;border-radius:12px;background:#0d1522;border:1px solid rgba(255,211,77,.45);color:#e6eefa;font:14px/1.4 Inter,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.5)}#afBox[hidden],#camPill[hidden]{display:none}#afBox p{margin:0;flex-basis:100%;text-align:center}#afBox button{min-height:40px;padding:0 16px;border-radius:9px;border:1px solid rgba(255,255,255,.3);background:none;color:inherit;font:700 14px/1 Inter,system-ui,sans-serif;cursor:pointer}#afBox .yes{background:#1d6b3a;border-color:#4be08a;color:#fff}#afBox .no{background:#7a1f1a;border-color:#ff5a4d;color:#fff}#afBox kbd{font:inherit;opacity:.75;margin-left:6px;border:1px solid currentColor;border-radius:4px;padding:1px 6px}#afBox canvas{width:min(560px,86vw);height:auto;border-radius:8px;cursor:crosshair}#bcStat{display:flex;gap:10px 16px;align-items:center;flex-wrap:wrap;min-height:46px;margin-bottom:10px}#bcStat .cs-h{padding:6px 12px;border-radius:8px;display:flex;flex-direction:column;line-height:1.3;border-left:5px solid}#bcStat .cs-h b{font-size:15px}#bcStat .cs-h.no{background:#4a1518;border-color:#ff5a4d}#bcStat .cs-h.mid{background:#40350f;border-color:#ffd34d}#bcStat .cs-h.ok{background:#123f28;border-color:#4be08a}#bcStat .cs-p{display:flex;gap:6px;flex-wrap:wrap}.pchip{padding:4px 9px;border-radius:99px;font-weight:700;font-size:12px;white-space:nowrap;border:1px solid}.pchip.ok{color:#8ff0b8;border-color:#2f8f5b;background:rgba(75,224,138,.12)}.pchip.no{color:#ffb0a8;border-color:#c2453b;background:rgba(255,90,77,.14)}.pchip.na{color:#9fb0c6;border-color:rgba(255,255,255,.2)}#bcRead{line-height:1.75;margin-top:8px}#bcMsg{position:absolute;left:12px;right:12px;top:12px;padding:8px 12px;border-radius:8px;background:rgba(8,14,24,.9);text-align:center;font-weight:600}#bcMsg[hidden]{display:none}#mtFlash{margin-top:8px;text-align:center}#mtFlash:empty{display:none}#bcSide .row{gap:6px}#mtFlash b{display:block;font:800 34px/1.1 Inter,system-ui,sans-serif}#mtFlash span{font-size:14px}#mtFlash[class]:not([class=""]){padding:9px 14px;border-radius:10px;background:rgba(255,255,255,.06);min-height:58px}#mtFlash.mt-ok b{color:#8fe3a8}#mtFlash.mt-go b{color:#ffd34d}#mtFlash.mt-bad b{color:#ff9d8c}.mt-p{margin:8px 0}.mt-log{list-style:none;margin:0;padding:0}.mt-log li{padding:6px 2px;border-bottom:1px solid rgba(255,255,255,.1);display:flex;justify-content:space-between}.mt-log li:first-child b{color:#8fe3a8}.mt-log span{opacity:.75}.mt-t{width:100%;border-collapse:collapse}.mt-t th{text-align:left;font-weight:600;opacity:.7;padding:3px 4px}.mt-t td{padding:3px 4px;border-top:1px solid rgba(255,255,255,.08);font-variant-numeric:tabular-nums}.mt-t button{background:none;border:0;color:inherit;font:inherit;padding:3px 0;cursor:pointer;text-align:left}.mt-t button:hover{text-decoration:underline}.mt-t .cur td{background:rgba(255,211,77,.14)}.mt-t .good{color:#8fe3a8}.mt-t .mid{color:#ffd34d}.mt-t .bad{color:#ff9d8c}.mt-map{width:100%;background:#12351f;border-radius:8px;display:block}@media (max-width:820px){#bodyCheck .bc-main{flex-direction:column}#bodyCheck canvas{width:88vw}#bcSide{width:88vw}}' + '#bodyStrip{position:absolute;left:50%;bottom:58px;transform:translateX(-50%);z-index:30;max-width:min(92%,980px);padding:5px 12px;border-radius:8px;background:rgba(8,14,24,.72);color:#cfe0f5;font:600 12px/1.35 Inter,system-ui,sans-serif;pointer-events:none;text-align:center;backdrop-filter:blur(4px)}' +
    '#bodyStrip b{color:#ffd34d;font-weight:700}#bodyStrip .bs-h{color:#8fe3a8}#bodyStrip .bs-call{color:#ff9d5c}' +
    '#bodyRear{position:absolute;z-index:31;transform:translateY(-4px);font:700 11px Inter,system-ui,sans-serif;color:#fff;text-align:center;letter-spacing:.06em;text-transform:uppercase;pointer-events:none;text-shadow:0 1px 3px #000}' +
    '.body-set{position:relative;border:1px solid rgba(255,211,77,.35);border-radius:10px;padding:3px 8px;margin:0 8px;white-space:nowrap;background:rgba(255,211,77,.05);font-size:13px}#bodySet>.row{flex-wrap:nowrap;gap:6px}#bodySet .seg button{padding:3px 8px;font-size:12px;min-height:0}.bs-more{background:none;border:1px solid rgba(255,255,255,.25);color:inherit;border-radius:6px;padding:3px 8px;font-size:12px;cursor:pointer}#bsMorePane{white-space:normal;position:absolute;left:0;top:calc(100% + 6px);z-index:50;width:min(620px,90vw);max-height:calc(100vh - 190px);overflow-y:auto;overscroll-behavior:contain;padding:12px 14px;border-radius:10px;background:#0d1522;border:1px solid rgba(255,211,77,.35);box-shadow:0 10px 30px rgba(0,0,0,.5)}.body-set h3{margin:0 0 4px;font-size:15px}.body-set .help{opacity:.75;font-size:12px;margin:2px 0 8px}' +
    '.body-set .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0}.body-set .seg button.on{background:#ffd34d;color:#111}.body-set .st{font-size:12px;color:#8fe3a8}.body-set .st.err{color:#ff8a7a}' +
    '.body-set table{width:100%;border-collapse:collapse;font-size:12px}.body-set td{padding:3px 4px}.body-set td:first-child{white-space:nowrap;opacity:.85}.body-set input[type=text]{width:100%;box-sizing:border-box;padding:4px 6px;border-radius:6px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.25);color:inherit}';
  document.head.appendChild(css);
  function uiStrip() {
    let el = document.getElementById('bodyStrip'); const on = B.cfg.strip && (B.couch || B.cfg.voice || B.cfg.clap || B.cfg.hands || B.cfg.moves || (B.cfg.head !== 'off'));
    const show = on && ['presnap', 'snapping', 'live'].includes(S.state) && !PB.open && !drawerKind;
    if (!el) { if (!show) return; el = document.createElement('div'); el.id = 'bodyStrip'; document.getElementById('app').appendChild(el); }
    el.hidden = !show; if (!show) return;
    const w = k => (B.cfg.words[k] || '').split(',')[0].trim(), parts = [];
    if (B.couch) { el.innerHTML = '<span class="bs-h">couch mode</span> press <b>`</b>' + (B.cfg.voice ? ' or say <b>' + esc(w('bodymode')) + '</b>' : '') + ' for body mode'; return; }
    if (B.cfg.voice) { if (S.state === 'presnap') parts.push('<b>' + esc(w('snap')) + '</b> snap', '<b>' + esc(w('motion')) + ' + who</b>', '<b>' + esc(w('flip')) + '</b>', '<b>' + esc(w('kill')) + '</b>', '<b>' + esc(w('hard')) + '</b>', 'or a <b>play name</b>');
      else parts.push('<b>' + esc(w('bullet')) + '</b> bullet', '<b>' + esc(w('touch')) + '</b> touch', 'nothing = normal'); }
    if (S.state === 'presnap') { const c = B.cfg.clapc !== false && (B.cfg.moves || B.cfg.throws) && running, sky = S.presnapView === 'sky'; if (sky) { if (c || B.cfg.voice) parts.unshift('<b>' + [c ? 'clap' : '', B.cfg.voice ? 'say ' + esc(w('go')) : ''].filter(Boolean).join('</b> or <b>') + '</b> QB view'); } else if (c || B.cfg.clap) parts.unshift('<b>clap</b> snap'); }
    if (B.cfg.hands && running && mouseOK()) parts.push('<span class="bs-h">' + (HM.pw ? 'squeeze = click, twice = mouse off' : 'squeeze your ' + (freeHand() === 'L' ? 'left' : 'right') + ' hand twice = mouse') + '</span>');
    if (thOn() && S.state !== 'presnap' && !S.crossed) parts.push('<span class="bs-h">arm throws on</span>');
    if (B.cfg.voice && S.state === 'presnap') parts.push('<b>' + esc(w('hot')) + ' + who + route</b>');
    if (B.cfg.moves && runner()) parts.push('<span class="bs-h">body moves on</span>');
    if (B.cfg.head !== 'off') parts.push('<span class="bs-h">head ' + (B.yaw == null ? 'starting' : B.face ? (B.cfg.head === 'snap' ? ['left', 'middle', 'right'][B.zone + 1] : 'on') : 'no face') + '</span>');
    const call = B.callType(); el.innerHTML = parts.join(' · ') + (call ? ' · <span class="bs-call">' + call.toUpperCase() + ' called</span>' : '') + (B.cfg.voice && B.heard ? '<br><span style="opacity:.7">Heard "' + esc(B.heard.slice(-40)) + '"' + (B.did ? ': ' + esc(B.did) : '') + '</span>' : '');
  }
  function uiStatus() { const a = document.getElementById('bsHeadSt'), b = document.getElementById('bsVoiceSt');
    if (a) { a.textContent = B.err || (B.cfg.head === 'off' ? '' : B.yaw == null ? 'Starting...' : (B.face ? 'Head: tracking, ' + B.fps + ' fps' : 'No face found: face the camera, light in front of you')); a.classList.toggle('err', !!B.err); }
    if (b) { b.textContent = B.err2 || (B.cfg.voice ? (listening ? 'Listening' : 'Starting...') : ''); b.classList.toggle('err', !!B.err2); }
    uiStrip(); }
  function panelHTML() {
    const seg = (id, opts, v) => '<span class="seg" id="' + id + '">' + opts.map(([k, l]) => '<button type="button" data-v="' + k + '"' + (String(v) === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</span>';
    return '<div class="body-set" id="bodySet"><div class="row" style="margin:0"><b title="Camera and voice controls">Body</b><span style="opacity:.7;margin-left:6px">Head</span>' + seg('bsHead', [['off', 'Off'], ['smooth', 'Smooth'], ['snap', 'Snap']], B.cfg.head) +
      '<span style="opacity:.7">Hands</span>' + seg('bsHands', [['0', 'Off'], ['1', 'On']], B.cfg.hands ? '1' : '0') + '<span style="opacity:.7">Voice</span>' + seg('bsVoice', [['0', 'Off'], ['1', 'On']], B.cfg.voice ? '1' : '0') + '<button type="button" class="bs-more" id="bsMore">More</button><span class="st" id="bsHeadSt"></span><span class="st" id="bsVoiceSt"></span></div>' +
      '<div id="bsMorePane" hidden style="margin-top:8px"><div class="help">Your own copy of the game only. The camera picture stays on this computer: nothing is saved or sent. Smooth: a small head turn turns the view a lot. Snap: flick your head to jump to the left, middle or right read zone. Turn far to either side to glance behind you. The mouse still aims.</div>' +
      '<div class="help">Hands work on menus and before the snap: close your fist to grab and drag the list (hold it high to keep scrolling), open your hand to let go, swipe an open hand to move one play over, point and close your fist to pick (pick the picked play again to call it).</div>' +
      '<div class="row"><button type="button" class="bs-more' + (B.couch ? ' on' : '') + '" id="bsCouch">' + (B.couch ? 'Couch mode (on)' : 'Couch mode') + '</button><span class="help" style="margin:0">Everything above off, back to keys and mouse; your settings are kept. Any time, even mid-game: press ` or say "couch mode" / "body mode".</span></div>' +
      '<div class="row"><label><input type="checkbox" id="bsMoves"' + (B.cfg.moves ? ' checked' : '') + '> Body moves when you run with the ball: hop and whip around = spin, both arms out and head down = dive, quick hop sideways = juke</label></div>' +
      '<div class="row"><label><input type="checkbox" id="bsThrows"' + (B.cfg.throws ? ' checked' : '') + '> Throw with your arm: full extension throws, stopping short is a pump fake (the click still throws too)</label>' + seg('bsHandLR', [['R', 'Right hand'], ['L', 'Left hand']], B.cfg.hand || 'R') + '<button type="button" class="bs-more" id="bsCal">Practice round</button><span class="help" style="margin:0" id="bsThSt">' + esc(B.cfg.th && B.cfg.th.done ? thStats() : 'Needs the practice round first (about 2 minutes).') + '</span></div>' +
      '<div class="row"><label><input type="checkbox" id="bsClap"' + (B.cfg.clap ? ' checked' : '') + '> Clap to snap: one sharp clap at the line snaps the ball (uses the mic)</label></div>' +
      '<div class="row"><button type="button" class="bs-more" id="bsBody">Camera and move test</button><span class="help" style="margin:0">See what the camera reads, test every move, and map your throws before you play.</span></div>' +
      '<div class="row"><span>Turn amount</span><input type="range" id="bsGain" min="1.25" max="5" step="0.25" value="' + B.cfg.gain + '"><span id="bsGainV">' + B.cfg.gain + 'x</span><button type="button" class="btn" id="bsRe">Recenter (=)</button><label><input type="checkbox" id="bsStrip"' + (B.cfg.strip ? ' checked' : '') + '> Reminder strip</label></div>' +
      '<div class="help">Your words for each call (commas between choices). Say a play\'s name at the line for an audible. Bullet and touch count from the snap until you throw; the click still throws.</div>' +
      '<table style="max-width:560px">' + CMDS.map(([k, l]) => '<tr><td>' + esc(l) + '</td><td><input type="text" data-bw="' + k + '" value="' + esc(B.cfg.words[k] || '') + '"></td></tr>').join('') + '</table>' +
      '<div class="row"><button type="button" class="btn" id="bsReset">Back to the starting words</button></div></div></div>';
  }
  /* every switch goes through here: the old panel and the setup window. Resolves to { ok, err, need } */
  const mark = (id, v) => { const e = document.getElementById(id); if (e) e.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.v === v)); };
  async function opt(k, v) { const C = B.cfg, done = (ok, err, need) => { uiStatus(); uiStrip(); return { ok, err: ok ? '' : err || B.err || '', need: need || '' }; }; let ok = true;
    if (k === 'head') { C.head = v === true ? 'smooth' : v || 'off'; save(); if (C.head === 'off') { headStop(); B.err = ''; } else ok = await headStart(); return done(ok); }
    if (k === 'hands') { C.hands = C.hsolo = !!v; save(); if (v) ok = await trackerOn('hand'); else { handOff(); camMaybeStop(); } return done(ok); }
    if (k === 'moves') { C.moves = !!v; save(); if (v) ok = await trackerOn('pose'); else camMaybeStop(); return done(ok); }
    if (k === 'throws') { if (v && !(C.th && C.th.done)) return done(false, 'Do the practice throws first.', 'practice'); C.throws = !!v; save(); if (v) ok = await trackerOn('pose'); else camMaybeStop(); return done(ok); }
    if (k === 'voice') { C.voice = C.vsolo = !!v; save(); if (v) ok = voiceStart(); else { voiceStop(); B.err2 = ''; } return done(ok, B.err2); }
    if (k === 'clap') { C.clap = !!v; save(); if (v) { ok = await clapStart(); if (!ok) { C.clap = false; save(); } } else clapStop(); return done(ok, B.err3); }
    if (k === 'signs') { C.signs = !!v; save(); if (v) ok = await trackerOn('hand'); return done(ok); }
    if (k === 'hand') { C.hand = v === 'L' ? 'L' : 'R'; save(); return done(true); }
    if (k === 'couch') { setCouch(!!v); return done(true); }
    if (k === 'strip' || k === 'gain') { C[k] = k === 'gain' ? cl(+v || 2.5, 1.5, 7) : !!v; save(); return done(true); }
    if (k.slice(0, 4) === 'off:') { (C.off = C.off || {})[gameKey(k.slice(4))] = !!v; save(); return done(true); } /* off:bullet, true = the game ignores it */
    return done(false, 'No such switch: ' + k); }
  B.opt = opt;
  function panelBind() {
    const P = document.getElementById('bodySet'); if (!P) return;
    P.querySelectorAll('#bsHead button').forEach(b => b.onclick = () => { mark('bsHead', b.dataset.v); opt('head', b.dataset.v); });
    P.querySelectorAll('#bsVoice button').forEach(b => b.onclick = () => { mark('bsVoice', b.dataset.v); opt('voice', b.dataset.v === '1'); });
    P.querySelectorAll('#bsHands button').forEach(b => b.onclick = () => { mark('bsHands', b.dataset.v); opt('hands', b.dataset.v === '1'); });
    document.getElementById('bsMoves').onchange = e => { opt('moves', e.target.checked); };
    document.getElementById('bsThrows').onchange = async e => { if (e.target.checked && !(B.cfg.th && B.cfg.th.done)) { e.target.checked = false; closeDrawer(); calStart(); return; } opt('throws', e.target.checked); };
    P.querySelectorAll('#bsHandLR button').forEach(b => b.onclick = () => { B.cfg.hand = b.dataset.v; save(); P.querySelectorAll('#bsHandLR button').forEach(x => x.classList.toggle('on', x === b)); });
    document.getElementById('bsCal').onclick = () => { closeDrawer(); calStart(); };
    document.getElementById('bsClap').onchange = async e => { const r = await opt('clap', e.target.checked); if (!r.ok) { e.target.checked = false; toastB(r.err); } };
    document.getElementById('bsCouch').onclick = () => setCouch(!B.couch);
    document.getElementById('bsBody').onclick = () => { closeDrawer(); bodyOpen(); };
    document.getElementById('bsMore').onclick = () => { const m = document.getElementById('bsMorePane'); m.hidden = !m.hidden; document.getElementById('bsMore').textContent = m.hidden ? 'More' : 'Less'; };
    document.getElementById('bsRe').onclick = () => B.recenter();
    const g = document.getElementById('bsGain'); g.oninput = () => { B.cfg.gain = +g.value; document.getElementById('bsGainV').textContent = g.value + 'x'; save(); };
    document.getElementById('bsStrip').onchange = e => { B.cfg.strip = e.target.checked; save(); uiStrip(); };
    P.querySelectorAll('[data-bw]').forEach(i => { i.onchange = () => { B.cfg.words[i.dataset.bw] = i.value; save(); uiStrip(); }; i.addEventListener('keydown', e => e.stopPropagation()); });
    document.getElementById('bsReset').onclick = () => { B.cfg.words = Object.assign({}, DEF.words); save(); P.querySelectorAll('[data-bw]').forEach(i => { i.value = B.cfg.words[i.dataset.bw]; }); uiStrip(); };
    uiStatus();
  }
  B.panelBind = panelBind;

  /* ---------------- hooks into the game (wrappers: the game's own code is unchanged) ---------------- */
  const BODY_BASE = (document.currentScript && document.currentScript.src) || location.href;
  window.BODY_BASE = BODY_BASE;
  const uc0 = updateCamera; updateCamera = function (dt) { let cx = null;
    try { const cur = S.state === 'live' && (settings.aim === 'cursor' || S.lockFailed) && !S.paused; headStep(dt, cur); if (cur && B.H) { cx = S.cursor.x; S.cursor.x = cx - B.H / 0.95; } } catch (e) {}
    try { return uc0.apply(this, arguments); } finally { if (cx !== null) S.cursor.x = cx; } };
  /* a voice snap has no click, so the browser will not lock the mouse: skip the lock request then (no "mouse lock isn't available" switch), and let the
     first click of that play take the mouse instead of throwing */
  const rl0 = requestLock; requestLock = function () { if (B.vSnap || performance.now() - (B.handT || -1e4) < 500) return; return rl0.apply(this, arguments); };
  const sp0 = showPause; showPause = function () { if ((AF.open === 'pick' || RG.on) && drillOn() && !(RG.on && S.paused) || B.vSnap || (B.vSnapLive && !document.pointerLockElement && (S.state === 'snapping' || S.state === 'live'))) return; return sp0.apply(this, arguments); }; /* and no pause card for the missing lock: the play runs (your head, voice and arm need no mouse) */
  canvas.addEventListener('mousedown', e => { if (e.button !== 0 || !B.vSnapLive || S.state !== 'live' || settings.aim !== 'look' || S.lockFailed || document.pointerLockElement) return;
    e.stopImmediatePropagation(); e.preventDefault(); B.vSnapLive = false; rl0(); }, true);
  const pr0 = pipRender; pipRender = function () { const r = pr0.apply(this, arguments); try { rearDraw(); } catch (e) {} return r; };
  const rs0 = renderSettings; renderSettings = function () { const r = rs0.apply(this, arguments); try { const host = document.getElementById('drawerBody'), g = document.getElementById('sGuide'); if (host && !window.SETUP && !document.getElementById('bodySet')) { const sm = [...host.querySelectorAll('button')].find(x => x.textContent.trim() === 'Simple'), row = sm && sm.parentElement && sm.parentElement.parentElement; if (row && row !== host) row.insertAdjacentHTML('beforeend', panelHTML()); else host.insertAdjacentHTML('afterbegin', panelHTML()); panelBind(); } /* in the Simple / Full row, so Settings still fits without scrolling */ } catch (e) { console.error(e); } return r; };
  addEventListener('keydown', e => { if (e.key === '`' && !e.repeat && !(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) setCouch(!B.couch); });
  addEventListener('keydown', e => { if (e.key === '=' && !e.repeat && !(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) { B.recenter(); } });
  setInterval(watch, 100);
  /* turn back on what was on last time (the browser asks for the camera or microphone again if it needs to) */
  B.couch = !!B.cfg.couch;
  if (B.cfg.head !== 'off' && !B.couch) setTimeout(headStart, 1500);
  if (B.cfg.hands && B.cfg.hsolo && !B.couch) setTimeout(() => trackerOn('hand'), 1700);
  if ((B.cfg.moves || B.cfg.throws) && !B.couch) setTimeout(() => trackerOn('pose'), 1900);
  if (B.cfg.clap && !B.couch) setTimeout(clapStart, 2100);
  if (B.cfg.voice && B.cfg.vsolo) setTimeout(voiceStart, 1500); /* otherwise it comes on with the camera */
})();
