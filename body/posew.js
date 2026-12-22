/* The body reader on its own thread. The game draws and thinks on the page's main thread; a slow picture there used to make the body wait, so a fast throw was seen in only a few
   pictures. Here it reads each camera picture as soon as it comes. Pictures stay on this computer: they go from the page to this thread and nowhere else. */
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
