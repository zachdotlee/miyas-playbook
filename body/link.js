/* =====================================================================
   MIYA'S PLAYBOOK: THE PHONE LINK (self-hosted copy only). Used by the computer (body.js) and the phone page (camera.html).
   There is no server. The computer shows a code, the phone opens it and shows a code back, and the computer reads that with its own camera. After that the
   two talk straight to each other over the Wi-Fi they share. A code holds only what the other side needs to find it: a name, a password and a
   fingerprint made up for this one link, and the address on your own network.
   ===================================================================== */
(function () {
  const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const get = (sdp, k) => { const m = sdp.match(new RegExp('^a=' + k + ':(.*)$', 'm')); return m ? m[1].trim() : ''; };
  /* the addresses: 4 = an IPv4 address, 5 = a private name the browser made up (uuid.local) */
  function addrs(sdp) { const out = [], seen = {}; (sdp.match(/^a=candidate:.*$/gm) || []).forEach(l => { const p = l.trim().split(' '), ip = p[4], port = +p[5]; if (p[2].toLowerCase() !== 'udp' || p[7] !== 'host' || seen[ip + port] || !port) return; seen[ip + port] = 1;
      const v4 = ip.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/), id = ip.match(/^([0-9a-f-]{36})\.local$/i); if (v4 && !/^127\./.test(ip)) out.push([4, ...v4.slice(1).map(Number), port >> 8, port & 255]); else if (id) out.push([5, ...id[1].replace(/-/g, '').match(/../g).map(h => parseInt(h, 16)), port >> 8, port & 255]); });
    return out.sort((a, b) => a[0] - b[0]).slice(0, 3); }
  function pack(sdp, tag) { const fp = get(sdp, 'fingerprint').split(' ')[1].split(':').map(h => parseInt(h, 16)); return [tag || '', get(sdp, 'ice-ufrag'), get(sdp, 'ice-pwd'), b64(fp), b64(addrs(sdp).flat())].join('~'); }
  function unpack(s) { const p = String(s).split('~'); if (p.length !== 5 || !p[1] || p[2].length < 22) throw new Error('not a link code'); const fp = un64(p[3]), a = un64(p[4]), c = []; if (fp.length !== 32) throw new Error('not a link code');
    for (let i = 0; i < a.length;) { const n = a[i] === 4 ? 4 : 16, q = Array.from(a.slice(i + 1, i + 1 + n)), port = a[i + 1 + n] * 256 + a[i + 2 + n]; i += n + 3; const h = q.map(v => v.toString(16).padStart(2, '0')).join(''); c.push([n === 4 ? q.join('.') : h.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') + '.local', port]); }
    if (/[\r\n]/.test(p[1] + p[2])) throw new Error('not a link code'); return { tag: p[0], ufrag: p[1], pwd: p[2], fp: Array.from(fp).map(v => v.toString(16).padStart(2, '0').toUpperCase()).join(':'), c }; }
  const sdpOf = (u, setup) => ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', ...u.c.map(([ip, port], i) => 'a=candidate:' + (i + 1) + ' 1 udp ' + (2113937151 - i * 256) + ' ' + ip + ' ' + port + ' typ host'),
    'a=ice-ufrag:' + u.ufrag, 'a=ice-pwd:' + u.pwd, 'a=fingerprint:sha-256 ' + u.fp, 'a=setup:' + setup, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n');
  /* fast = body points, newest wins, never sent twice; sure = everything else */
  function make(on) { const pc = new RTCPeerConnection({ iceServers: [] }), fast = pc.createDataChannel('fast', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 }), sure = pc.createDataChannel('sure', { negotiated: true, id: 1 }); fast.binaryType = sure.binaryType = 'arraybuffer';
    const K = { pc, fast, sure, up: false, dead: false }; K.close = () => { K.dead = true; K.up = false; try { pc.close(); } catch (e) {} }; K.tell = o => { if (sure.readyState === 'open') sure.send(JSON.stringify(o)); };
    sure.onopen = () => { K.up = true; on.up && on.up(K); }; const down = () => { if (K.dead) return; const was = K.up; K.close(); if (was) on.down && on.down(K); }; sure.onclose = down; pc.onconnectionstatechange = () => { on.state && on.state(pc.connectionState); if (pc.connectionState === 'failed' && K.up) down(); };
    fast.onmessage = e => on.fast && on.fast(e.data); sure.onmessage = e => { if (typeof e.data !== 'string') { on.pic && on.pic(e.data); return; } let o = null; try { o = JSON.parse(e.data); } catch (x) { return; } on.msg && on.msg(o); }; return K; }
  const gathered = pc => new Promise(ok => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 2000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
  async function offer(on) { const K = make(on); await K.pc.setLocalDescription(await K.pc.createOffer()); await gathered(K.pc); K.code = pack(K.pc.localDescription.sdp); K.tag = get(K.pc.localDescription.sdp, 'ice-ufrag').slice(0, 3); return K; }
  async function answer(code, on) { const u = unpack(code), K = make(on); await K.pc.setRemoteDescription({ type: 'offer', sdp: sdpOf(u, 'actpass') }); await K.pc.setLocalDescription(await K.pc.createAnswer()); await gathered(K.pc); K.code = pack(K.pc.localDescription.sdp, u.ufrag.slice(0, 3)); return K; }
  async function accept(K, code) { const u = unpack(code); if (u.tag !== K.tag) throw new Error('old code'); await K.pc.setRemoteDescription({ type: 'answer', sdp: sdpOf(u, 'active') }); }
  function qr(text) { const q = window.qrcode(0, 'L'); q.addData(text, 'Byte'); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z'; return '<svg viewBox="0 0 ' + (n + 8) + ' ' + (n + 8) + '" shape-rendering="crispEdges" role="img" aria-label="Link code" style="display:block;width:100%;background:#fff"><path fill="#000" d="' + d + '"/></svg>'; }
  /* one picture's worth of body: 4 numbers, then 33 x (x, y, seen) in the picture and 33 x (x, y, z) in meters */
  const N = 4 + 33 * 6;
  function packPose(t, asp, yaw, L, W) { const f = new Float32Array(N); f[0] = L ? 1 : 0; f[1] = t; f[2] = asp; f[3] = yaw == null ? 999 : yaw; if (L) for (let k = 0; k < 33; k++) { const i = 4 + k * 3, j = 103 + k * 3; f[i] = L[k].x; f[i + 1] = L[k].y; f[i + 2] = L[k].visibility == null ? 1 : L[k].visibility; f[j] = W[k].x; f[j + 1] = W[k].y; f[j + 2] = W[k].z; } return f.buffer; }
  function unpackPose(b) { const f = new Float32Array(b); if (f.length !== N) return null; const o = { t: f[1], asp: f[2], yaw: f[3] === 999 ? null : f[3], L: null, W: null }; if (f[0]) { o.L = []; o.W = []; for (let k = 0; k < 33; k++) { const i = 4 + k * 3, j = 103 + k * 3; o.L.push({ x: f[i], y: f[i + 1], visibility: f[i + 2] }); o.W.push({ x: f[j], y: f[j + 1], z: f[j + 2] }); } } return o; }
  window.LINK = { pack, unpack, sdpOf, offer, answer, accept, qr, packPose, unpackPose, can: !!window.RTCPeerConnection };
})();
