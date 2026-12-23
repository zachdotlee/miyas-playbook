/* The head reader on its own thread, next to posew.js. Finding the face took a slice of the page's main thread about ten times in a second of play, and each one could hold up a picture.
   Pictures stay on this computer: they go from the page to this thread and nowhere else. */
let T = null;
onmessage = async e => {
  const m = e.data;
  if (m.k === 'start') {
    try {
      const V = await import(m.bundle), fs = await V.FilesetResolver.forVisionTasks(m.wasm);
      const opt = d => ({ baseOptions: { modelAssetPath: m.model, delegate: d }, runningMode: 'VIDEO', numFaces: 1, outputFacialTransformationMatrixes: true });
      try { T = await V.FaceLandmarker.createFromOptions(fs, opt('GPU')); } catch (x) { T = await V.FaceLandmarker.createFromOptions(fs, opt('CPU')); }
      postMessage({ k: 'ready' });
    } catch (x) { postMessage({ k: 'fail', why: String(x && x.message || x) }); }
    return;
  }
  if (m.k === 'pic') {
    const t0 = performance.now(); let F = null, M = null, bad = '';
    try { const r = T.detectForVideo(m.pic, m.ts), x = r.facialTransformationMatrixes && r.facialTransformationMatrixes[0]; F = r.faceLandmarks[0] || null; M = x ? Array.from(x.data || x) : null; } catch (x) { bad = String(x && x.message || x); }
    m.pic.close(); postMessage({ k: 'face', F, M, id: m.id, bad, ms: performance.now() - t0 });
  }
};
