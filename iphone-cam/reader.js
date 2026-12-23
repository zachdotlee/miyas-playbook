/* iPhone camera test: a copy of ../body/posew.js, so a change to the game cannot break the test. Each picture is read on this thread, thrown away and goes nowhere else. */
let T = null;
onmessage = async e => {
  const m = e.data;
  if (m.k === 'start') {
    try {
      const V = await import(m.bundle), fs = await V.FilesetResolver.forVisionTasks(m.wasm);
      const opt = d => ({ baseOptions: { modelAssetPath: m.model, delegate: d }, runningMode: 'VIDEO', numPoses: 1 });
      try { T = await V.PoseLandmarker.createFromOptions(fs, opt('GPU')); } catch (x) { T = await V.PoseLandmarker.createFromOptions(fs, opt('CPU')); }
      postMessage({ k: 'ready' });
    } catch (x) { postMessage({ k: 'fail', why: String(x && x.message || x) }); }
    return;
  }
  if (m.k === 'pic') {
    const t0 = performance.now(); let L = null, W = null, bad = '';
    try { const r = T.detectForVideo(m.pic, m.ts); L = r.landmarks[0] || null; W = r.worldLandmarks[0] || null; } catch (x) { bad = String(x && x.message || x); }
    m.pic.close(); postMessage({ k: 'pose', L, W, ft: m.ft, bad, ms: performance.now() - t0 });
  }
};
